import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import heicConvert from 'heic-convert';
import { env } from '../config/env.js';
import { downloadDriveFileBuffer } from './googleDrive.js';

const MAX_CONCURRENT_JOBS = 4;
const inFlight = new Map();
const pendingQueue = [];
let activeJobs = 0;

function withImageSlot(fn) {
  return new Promise((resolve, reject) => {
    const run = async () => {
      activeJobs += 1;
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      } finally {
        activeJobs -= 1;
        const nextJob = pendingQueue.shift();
        if (nextJob) nextJob();
      }
    };

    if (activeJobs < MAX_CONCURRENT_JOBS) {
      run();
    } else {
      pendingQueue.push(run);
    }
  });
}

async function ensureCacheDir() {
  await fs.mkdir(env.cacheDir, { recursive: true });
}

async function readRawBytes(photo) {
  if (photo.source === 'gdrive') {
    return downloadDriveFileBuffer(photo.driveFileId);
  }
  return fs.readFile(photo.fullPath);
}

async function readSourceBuffer(photo) {
  const rawBuffer = await readRawBytes(photo);
  if (photo.ext === '.heic') {
    const converted = await heicConvert({
      buffer: rawBuffer,
      format: 'JPEG',
      quality: 0.92,
    });
    return Buffer.from(converted);
  }
  return rawBuffer;
}

async function generateProcessedImage(photo, variant) {
  const isThumb = variant === 'thumb';

  if (!isThumb && photo.ext === '.gif') {
    const buffer = await readRawBytes(photo);
    return { buffer, contentType: 'image/gif', ext: '.gif' };
  }

  const needsBufferInput = photo.source === 'gdrive' || photo.ext === '.heic';
  const input = needsBufferInput
    ? await readSourceBuffer(photo)
    : photo.fullPath;

  const maxDim = isThumb ? 720 : 1920;
  const quality = isThumb ? 82 : 88;

  const buffer = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({
      width: maxDim,
      height: maxDim,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality })
    .toBuffer();

  return { buffer, contentType: 'image/webp', ext: '.webp' };
}

export async function getProcessedPhoto(photo, variant = 'thumb') {
  const safeVariant = variant === 'view' ? 'view' : 'thumb';
  const mtimeTag = Math.floor(photo.mtimeMs);
  const outExt = !photo.ext || safeVariant === 'thumb' || photo.ext !== '.gif' ? '.webp' : '.gif';
  const contentType = outExt === '.gif' ? 'image/gif' : 'image/webp';
  const variantTag = safeVariant === 'thumb' ? 'thumb720' : 'view';
  const cacheFilename = `${photo.id}_${variantTag}_${mtimeTag}${outExt}`;
  const cachePath = path.join(env.cacheDir, cacheFilename);

  try {
    const cachedBuffer = await fs.readFile(cachePath);
    return { buffer: cachedBuffer, contentType };
  } catch {
    // Cache miss; generate below
  }

  if (inFlight.has(cacheFilename)) {
    return inFlight.get(cacheFilename);
  }

  const task = withImageSlot(async () => {
    await ensureCacheDir();
    const result = await generateProcessedImage(photo, safeVariant);
    await fs.writeFile(cachePath, result.buffer);
    return { buffer: result.buffer, contentType: result.contentType };
  });

  inFlight.set(cacheFilename, task);
  try {
    return await task;
  } finally {
    inFlight.delete(cacheFilename);
  }
}
