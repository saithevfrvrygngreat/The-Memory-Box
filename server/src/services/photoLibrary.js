import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';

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

async function buildFolderTree(
  dirPath,
  folderName,
  parentId,
  parentBreadcrumbs,
  isTopLevel,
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
      const ext = path.extname(entry.name).toLowerCase();
      const isImage = IMAGE_EXTENSIONS.has(ext);
      const isAudio = Object.prototype.hasOwnProperty.call(AUDIO_MIME_TYPES, ext);
      const isVideo = Object.prototype.hasOwnProperty.call(VIDEO_MIME_TYPES, ext);
      if (!isImage && !isAudio && !isVideo) continue;

      const fullPath = path.join(dirPath, entry.name);
      const stats = await fs.stat(fullPath);
      const relPath = path.relative(env.photosDir, fullPath);
      const kind = isAudio ? 'audio' : isVideo ? 'video' : 'photo';
      const prefix = isAudio ? 'au' : isVideo ? 'vd' : 'ph';
      const mediaId = makeOpaqueId(prefix, relPath);
      const mimeType = isAudio
        ? AUDIO_MIME_TYPES[ext]
        : isVideo
        ? VIDEO_MIME_TYPES[ext]
        : null;

      directFiles.push({
        id: mediaId,
        kind,
        mimeType,
        folderId,
        folderName,
        name: entry.name,
        ext,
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
    const childNode = await buildFolderTree(
      childPath,
      childEntry.name,
      folderId,
      breadcrumbs,
      false,
      folderById,
      folderDirectItems,
      mediaById
    );
    if (childNode) {
      childNodes.push(childNode);
    }
  }

  // Keep folders that have direct media OR non-empty sub-folders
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

export async function indexPhotoLibrary() {
  const rootDir = env.photosDir;
  const topEntries = await fs.readdir(rootDir, { withFileTypes: true });

  const rootFolders = [];
  const folderById = new Map();
  const folderDirectItems = new Map();
  const mediaById = new Map();

  const candidateDirs = topEntries
    .filter((entry) => entry.isDirectory() && !shouldSkipDir(entry.name, true))
    .sort((a, b) => naturalCompare(a.name, b.name));

  for (const dirEntry of candidateDirs) {
    const folderFullPath = path.join(rootDir, dirEntry.name);
    const node = await buildFolderTree(
      folderFullPath,
      dirEntry.name,
      null,
      [],
      true,
      folderById,
      folderDirectItems,
      mediaById
    );
    if (node) {
      rootFolders.push(summarizeFolderNode(node));
    }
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
