import { google } from 'googleapis';
import { env } from '../config/env.js';

const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';

let cachedDriveClient = null;

function getDriveClient() {
  if (cachedDriveClient) return cachedDriveClient;

  if (!env.googleDrive.serviceAccountEmail || !env.googleDrive.privateKey) {
    throw new Error(
      'Google Drive credentials are incomplete. Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY.'
    );
  }

  const auth = new google.auth.JWT({
    email: env.googleDrive.serviceAccountEmail,
    key: env.googleDrive.privateKey,
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
  });

  cachedDriveClient = google.drive({ version: 'v3', auth });
  return cachedDriveClient;
}

function escapeDriveQueryValue(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * List direct non-trashed children inside a Google Drive folder, resolving folder shortcuts.
 */
export async function listDriveFolderChildren(folderId) {
  const drive = getDriveClient();
  const escapedId = escapeDriveQueryValue(folderId);
  const items = [];
  let pageToken;

  do {
    const response = await drive.files.list({
      q: `'${escapedId}' in parents and trashed = false`,
      fields:
        'nextPageToken, files(id, name, mimeType, size, modifiedTime, fileExtension, shortcutDetails(targetId, targetMimeType))',
      pageSize: 1000,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    const files = response.data?.files || [];
    for (const file of files) {
      if (file.mimeType === DRIVE_SHORTCUT_MIME && file.shortcutDetails?.targetId) {
        items.push({
          ...file,
          id: file.shortcutDetails.targetId,
          mimeType: file.shortcutDetails.targetMimeType || file.mimeType,
        });
      } else {
        items.push(file);
      }
    }

    pageToken = response.data?.nextPageToken || undefined;
  } while (pageToken);

  return items;
}

export function isDriveFolderMime(mimeType) {
  return mimeType === DRIVE_FOLDER_MIME;
}

/**
 * Download an entire Google Drive file as a Node Buffer.
 */
export async function downloadDriveFileBuffer(fileId) {
  const drive = getDriveClient();
  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'arraybuffer' }
  );
  return Buffer.from(response.data);
}

/**
 * Open a readable stream for a Google Drive file, optionally bounded by a byte range.
 */
export async function getDriveMediaStream(fileId, range) {
  const drive = getDriveClient();
  const headers = {};
  if (range && typeof range.start === 'number' && typeof range.end === 'number') {
    headers.Range = `bytes=${range.start}-${range.end}`;
  }

  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream', headers }
  );
  return response.data;
}
