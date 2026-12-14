import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';
import { isDriveFolderMime, listDriveFolderChildren } from './googleDrive.js';

const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.heic',
]);

const AUDIO_MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.webm': 'audio/webm',
};

const VIDEO_MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
};

const MIME_TO_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heic',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'audio/webm': '.webm',
  'video/mp4': '.mp4',
  'video/x-m4v': '.m4v',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'video/x-matroska': '.mkv',
};

const APP_DIR_NAME = path.basename(path.resolve(env.cacheDir, '../../..')).toLowerCase();
const SKIPPED_TOP_LEVEL_DIRS = new Set(['website', 'brosis', 'node_modules', APP_DIR_NAME]);

let libraryState = {
  rootFolders: [],
  folderById: new Map(),
  folderDirectItems: new Map(),
  mediaById: new Map(),
  lastIndexedAt: 0,
};

function makeOpaqueId(prefix, input) {
  const secret = env.sessionSecret || 'photo-index-salt';
  return `${prefix}_${crypto
    .createHmac('sha256', secret)
    .update(input)
    .digest('hex')
    .slice(0, 18)}`;
}

function shouldSkipDir(name, isTopLevel = false) {
  if (!name || name.startsWith('.')) return true;
  if (name === 'node_modules') return true;
  if (isTopLevel && SKIPPED_TOP_LEVEL_DIRS.has(name.toLowerCase())) return true;
  return false;
}

function naturalCompare(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function resolveMediaDescriptor(name, fileExtensionHint, rawMimeType) {
  const normalizedMime = (rawMimeType || '').toLowerCase();
  if (normalizedMime.startsWith('application/vnd.google-apps.')) {
    return null;
  }

  let ext = path.extname(name || '').toLowerCase();
  if (!ext && fileExtensionHint) {
    ext = `.${fileExtensionHint.replace(/^\./, '').toLowerCase()}`;
  }
  if (!ext && MIME_TO_EXTENSION[normalizedMime]) {
    ext = MIME_TO_EXTENSION[normalizedMime];
  }

  const isImage = IMAGE_EXTENSIONS.has(ext);
  const isAudio = Object.prototype.hasOwnProperty.call(AUDIO_MIME_TYPES, ext);
  const isVideo = Object.prototype.hasOwnProperty.call(VIDEO_MIME_TYPES, ext);
  if (!isImage && !isAudio && !isVideo) return null;

  const kind = isAudio ? 'audio' : isVideo ? 'video' : 'photo';
  const prefix = isAudio ? 'au' : isVideo ? 'vd' : 'ph';
  const mimeType = isAudio
    ? AUDIO_MIME_TYPES[ext]
    : isVideo
    ? VIDEO_MIME_TYPES[ext]
    : null;

  return { ext, kind, prefix, mimeType };
}

function summarizeFolderNode(node) {
  return {
    id: node.id,
    name: node.name,
    parentId: node.parentId,
    count: node.count,
    photoCount: node.photoCount,
    videoCount: node.videoCount,
    audioCount: node.audioCount,
    totalCount: node.totalCount,
    totalPhotoCount: node.totalPhotoCount,
    totalVideoCount: node.totalVideoCount,
    totalAudioCount: node.totalAudioCount,
    subfolderCount: node.children.length,
    hasChildren: node.children.length > 0,
  };
}

function registerFolderNode(
  folderId,
  folderName,
  parentId,
  breadcrumbs,
  directFiles,
  childNodes,
  folderById,
  folderDirectItems,
  mediaById
) {
  if (directFiles.length === 0 && childNodes.length === 0) {
    return null;
  }

  const photoCount = directFiles.filter((m) => m.kind === 'photo').length;
  const videoCount = directFiles.filter((m) => m.kind === 'video').length;
  const audioCount = directFiles.filter((m) => m.kind === 'audio').length;

  let totalPhotoCount = photoCount;
  let totalVideoCount = videoCount;
  let totalAudioCount = audioCount;
  for (const c of childNodes) {
    totalPhotoCount += c.totalPhotoCount;
    totalVideoCount += c.totalVideoCount;
    totalAudioCount += c.totalAudioCount;
  }
  const totalCount = totalPhotoCount + totalVideoCount + totalAudioCount;

  const node = {
    id: folderId,
    name: folderName,
    parentId,
    breadcrumbs,
    count: directFiles.length,
    photoCount,
    videoCount,
    audioCount,
    totalCount,
    totalPhotoCount,
    totalVideoCount,
    totalAudioCount,
    children: childNodes.map(summarizeFolderNode),
    hasChildren: childNodes.length > 0,
    subfolderCount: childNodes.length,
  };

  folderById.set(folderId, node);
  folderDirectItems.set(
    folderId,
    directFiles.map((item) => ({
      id: item.id,
      name: item.name,
      ext: item.ext,
      kind: item.kind,
    }))
  );

  for (const item of directFiles) {
    mediaById.set(item.id, item);
  }

  return node;
}

async function buildLocalFolderTree(
  dirPath,
  folderName,
  parentId,
  parentBreadcrumbs,
  folderById,
  folderDirectItems,
  mediaById
) {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const relDirPath = path.relative(env.photosDir, dirPath);
  const folderId = makeOpaqueId('fld', relDirPath);
  const breadcrumbs = [...parentBreadcrumbs, { id: folderId, name: folderName }];

  const directFiles = [];
  const childDirEntries = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (shouldSkipDir(entry.name, false)) continue;
      childDirEntries.push(entry);
    } else if (entry.isFile()) {
      const descriptor = resolveMediaDescriptor(entry.name, null, null);
      if (!descriptor) continue;

      const fullPath = path.join(dirPath, entry.name);
      const stats = await fs.stat(fullPath);
      const relPath = path.relative(env.photosDir, fullPath);
      const mediaId = makeOpaqueId(descriptor.prefix, relPath);

      directFiles.push({
        id: mediaId,
        source: 'local',
        kind: descriptor.kind,
        mimeType: descriptor.mimeType,
        folderId,
        folderName,
        name: entry.name,
        ext: descriptor.ext,
        relPath,
        fullPath,
        mtimeMs: stats.mtimeMs,
        size: stats.size,
      });
    }
  }

  directFiles.sort((a, b) => naturalCompare(a.name, b.name));
  childDirEntries.sort((a, b) => naturalCompare(a.name, b.name));

  const childNodes = [];
  for (const childEntry of childDirEntries) {
    const childPath = path.join(dirPath, childEntry.name);
    const childNode = await buildLocalFolderTree(
      childPath,
      childEntry.name,
      folderId,
      breadcrumbs,
      folderById,
      folderDirectItems,
      mediaById
    );
    if (childNode) {
      childNodes.push(childNode);
    }
  }

  return registerFolderNode(
    folderId,
    folderName,
    parentId,
    breadcrumbs,
    directFiles,
    childNodes,
    folderById,
    folderDirectItems,
    mediaById
  );
}

async function buildDriveFolderTree(
  driveFolderId,
  folderName,
  parentId,
  parentBreadcrumbs,
  folderById,
  folderDirectItems,
  mediaById
) {
  const entries = await listDriveFolderChildren(driveFolderId);
  const folderId = makeOpaqueId('fld', driveFolderId);
  const breadcrumbs = [...parentBreadcrumbs, { id: folderId, name: folderName }];

  const directFiles = [];
  const childFolderEntries = [];

  for (const entry of entries) {
    if (isDriveFolderMime(entry.mimeType)) {
      if (shouldSkipDir(entry.name, false)) continue;
      childFolderEntries.push(entry);
    } else {
      const descriptor = resolveMediaDescriptor(
        entry.name,
        entry.fileExtension,
        entry.mimeType
      );
      if (!descriptor) continue;

      const mediaId = makeOpaqueId(descriptor.prefix, entry.id);
      const parsedMtime = entry.modifiedTime ? Date.parse(entry.modifiedTime) : 0;

      directFiles.push({
        id: mediaId,
        source: 'gdrive',
        driveFileId: entry.id,
        kind: descriptor.kind,
        mimeType: descriptor.mimeType || entry.mimeType,
        folderId,
        folderName,
        name: entry.name,
        ext: descriptor.ext,
        mtimeMs: Number.isFinite(parsedMtime) && parsedMtime > 0 ? parsedMtime : Date.now(),
        size: Number.parseInt(entry.size, 10) || 0,
      });
    }
  }

  directFiles.sort((a, b) => naturalCompare(a.name, b.name));
  childFolderEntries.sort((a, b) => naturalCompare(a.name, b.name));

  const childNodes = [];
  for (const childEntry of childFolderEntries) {
    const childNode = await buildDriveFolderTree(
      childEntry.id,
      childEntry.name,
      folderId,
      breadcrumbs,
      folderById,
      folderDirectItems,
      mediaById
    );
    if (childNode) {
      childNodes.push(childNode);
    }
  }

  return registerFolderNode(
    folderId,
    folderName,
    parentId,
    breadcrumbs,
    directFiles,
    childNodes,
    folderById,
    folderDirectItems,
    mediaById
  );
}

async function indexFromLocalDisk(rootFolders, folderById, folderDirectItems, mediaById) {
  const rootDir = env.photosDir;
  const topEntries = await fs.readdir(rootDir, { withFileTypes: true });

  const candidateDirs = topEntries
    .filter((entry) => entry.isDirectory() && !shouldSkipDir(entry.name, true))
    .sort((a, b) => naturalCompare(a.name, b.name));

  for (const dirEntry of candidateDirs) {
    const folderFullPath = path.join(rootDir, dirEntry.name);
    const node = await buildLocalFolderTree(
      folderFullPath,
      dirEntry.name,
      null,
      [],
      folderById,
      folderDirectItems,
      mediaById
    );
    if (node) {
      rootFolders.push(summarizeFolderNode(node));
    }
  }
}

async function indexFromGoogleDrive(rootFolders, folderById, folderDirectItems, mediaById) {
  const topEntries = await listDriveFolderChildren(env.googleDrive.folderId);

  const candidateDirs = topEntries
    .filter((entry) => isDriveFolderMime(entry.mimeType) && !shouldSkipDir(entry.name, true))
    .sort((a, b) => naturalCompare(a.name, b.name));

  for (const dirEntry of candidateDirs) {
    const node = await buildDriveFolderTree(
      dirEntry.id,
      dirEntry.name,
      null,
      [],
      folderById,
      folderDirectItems,
      mediaById
    );
    if (node) {
      rootFolders.push(summarizeFolderNode(node));
    }
  }
}

export async function indexPhotoLibrary() {
  const rootFolders = [];
  const folderById = new Map();
  const folderDirectItems = new Map();
  const mediaById = new Map();

  if (env.googleDrive.enabled) {
    await indexFromGoogleDrive(rootFolders, folderById, folderDirectItems, mediaById);
  } else {
    await indexFromLocalDisk(rootFolders, folderById, folderDirectItems, mediaById);
  }

  libraryState = {
    rootFolders,
    folderById,
    folderDirectItems,
    mediaById,
    lastIndexedAt: Date.now(),
  };

  const allMedia = Array.from(mediaById.values());
  return {
    source: env.googleDrive.enabled ? 'google-drive' : 'local',
    location: env.googleDrive.enabled ? `Drive:${env.googleDrive.folderId}` : env.photosDir,
    folderCount: folderById.size,
    mainFolderCount: rootFolders.length,
    photoCount: allMedia.filter((m) => m.kind === 'photo').length,
    videoCount: allMedia.filter((m) => m.kind === 'video').length,
    audioCount: allMedia.filter((m) => m.kind === 'audio').length,
  };
}

export function getFolders() {
  return libraryState.rootFolders;
}

export function getFolderById(folderId) {
  return libraryState.folderById.get(folderId) || null;
}

export function getFolderPhotosPaginated(folderId, offset = 0, limit = 40) {
  const directItems = libraryState.folderDirectItems.get(folderId);
  if (!directItems) return null;

  const safeOffset = Math.max(0, offset);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const items = directItems.slice(safeOffset, safeOffset + safeLimit);
  const nextOffset = safeOffset + items.length;

  return {
    items,
    total: directItems.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: nextOffset < directItems.length,
    nextOffset: nextOffset < directItems.length ? nextOffset : null,
  };
}

export function getPhotoById(photoId) {
  const item = libraryState.mediaById.get(photoId);
  return item && item.kind === 'photo' ? item : null;
}

export function getAudioById(audioId) {
  const item = libraryState.mediaById.get(audioId);
  return item && item.kind === 'audio' ? item : null;
}

export function getVideoById(videoId) {
  const item = libraryState.mediaById.get(videoId);
  return item && item.kind === 'video' ? item : null;
}
