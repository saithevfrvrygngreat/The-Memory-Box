import express from 'express';
import fs from 'fs';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  getAudioById,
  getFolderById,
  getFolderPhotosPaginated,
  getFolders,
  getPhotoById,
  getVideoById,
} from '../services/photoLibrary.js';
import { getDriveMediaStream } from '../services/googleDrive.js';
import { getProcessedPhoto } from '../services/imageProcessor.js';

const router = express.Router();

router.use(requireAuth);

router.get('/folders', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.json({ folders: getFolders() });
});

router.get('/folders/:folderId/photos', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const folder = getFolderById(req.params.folderId);
  if (!folder) {
    return res.status(404).json({ message: 'Memory folder not found.' });
  }

  const offset = Number.parseInt(req.query.offset, 10) || 0;
  const limit = Number.parseInt(req.query.limit, 10) || 40;
  const page = getFolderPhotosPaginated(folder.id, offset, limit);

  return res.json({
    folder,
    ...page,
  });
});

async function handlePhotoStream(req, res, next, variant) {
  try {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });

    const photo = getPhotoById(req.params.photoId);
    if (!photo) {
      return res.status(404).json({ message: 'Photo not found.' });
    }

    const { buffer, contentType } = await getProcessedPhoto(photo, variant);
    res.type(contentType);
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
}

router.get('/photos/:photoId/thumb', (req, res, next) =>
  handlePhotoStream(req, res, next, 'thumb')
);

router.get('/photos/:photoId/view', (req, res, next) =>
  handlePhotoStream(req, res, next, 'view')
);

async function openMediaStream(mediaItem, range) {
  if (mediaItem.source === 'gdrive') {
    return getDriveMediaStream(mediaItem.driveFileId, range);
  }
  return fs.createReadStream(mediaItem.fullPath, range);
}

async function streamMediaWithRange(req, res, next, mediaItem, notFoundMessage) {
  try {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
    });

    if (!mediaItem) {
      return res.status(404).json({ message: notFoundMessage });
    }

    const fileSize =
      mediaItem.source === 'gdrive'
        ? mediaItem.size
        : (await fs.promises.stat(mediaItem.fullPath)).size;
    const rangeHeader = req.headers.range;

    if (rangeHeader && fileSize > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
      }
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2]
        ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
        : fileSize - 1;

      if (start < 0 || start >= fileSize || end < start) {
        return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
      }

      res.status(206).set({
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Content-Length': String(end - start + 1),
        'Content-Type': mediaItem.mimeType,
      });

      const stream = await openMediaStream(mediaItem, { start, end });
      stream.on('error', (streamErr) => {
        if (!res.headersSent) return next(streamErr);
        return res.destroy(streamErr);
      });
      res.on('close', () => {
        if (!res.writableEnded) stream.destroy();
      });
      return stream.pipe(res);
    }

    const headers = {
      'Content-Type': mediaItem.mimeType,
    };
    if (fileSize > 0) {
      headers['Content-Length'] = String(fileSize);
    }
    res.status(200).set(headers);

    const stream = await openMediaStream(mediaItem);
    stream.on('error', (streamErr) => {
      if (!res.headersSent) return next(streamErr);
      return res.destroy(streamErr);
    });
    res.on('close', () => {
      if (!res.writableEnded) stream.destroy();
    });
    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

router.get('/audio/:audioId/stream', (req, res, next) =>
  streamMediaWithRange(req, res, next, getAudioById(req.params.audioId), 'Audio track not found.')
);

router.get('/videos/:videoId/stream', (req, res, next) =>
  streamMediaWithRange(req, res, next, getVideoById(req.params.videoId), 'Video not found.')
);

export default router;
