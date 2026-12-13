import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import heicConvert from 'heic-convert';
import { env } from '../config/env.js';

const inFlight = new Map();

async function ensureCacheDir() {
  await fs.mkdir(env.cacheDir, { recursive: true });
}

async function readSourceBuffer(photo) {
  const rawBuffer = await fs.readFile(photo.fullPath);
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
    const buffer = await fs.readFile(photo.fullPath);
    return { buffer, contentType: 'image/gif', ext: '.gif' };
  }

  const input = photo.ext === '.heic'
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

  const task = (async () => {
    await ensureCacheDir();
    const result = await generateProcessedImage(photo, safeVariant);
    await fs.writeFile(cachePath, result.buffer);
    return { buffer: result.buffer, contentType: result.contentType };
  })();

  inFlight.set(cacheFilename, task);
  try {
    return await task;
  } finally {
    inFlight.delete(cacheFilename);
  }
}
