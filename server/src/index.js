import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env, validateEnv } from './config/env.js';
import { initAuthStore } from './services/authStore.js';
import { indexPhotoLibrary } from './services/photoLibrary.js';
import authRoutes from './routes/auth.js';
import photoRoutes from './routes/photos.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  validateEnv();
  await initAuthStore();

  const stats = await indexPhotoLibrary();
  console.log(
    `[PhotoLibrary] Indexed ${stats.photoCount} photos, ${stats.videoCount} videos, and ${stats.audioCount} audios across ${stats.mainFolderCount} main folders (${stats.folderCount} total folders/sub-folders) from ${stats.location}`
  );

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: {
        policy: env.crossSiteCookies ? 'cross-origin' : 'same-site',
      },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.clientOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      mediaSource: stats.source,
      mainFolders: stats.mainFolderCount,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', photoRoutes);

  // Serve built React client in production if present
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (env.isProduction && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  } else {
    app.get('/', (req, res) => {
      res.json({ ok: true, service: 'The Memory Box API' });
    });
  }

  app.use((err, req, res, _next) => {
    console.error('[Server Error]', err);
    const status = err.statusCode || 500;
    res.status(status).json({
      message: status >= 500 ? 'Something went wrong on the server.' : err.message,
    });
  });

  const server = app.listen(env.port, () => {
    console.log(`[Server] Running on http://localhost:${env.port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Startup Error] Port ${env.port} is already in use. Stop the other running server instance (e.g. another "npm run dev" window) and try again.`
      );
      process.exit(1);
    }
    throw err;
  });
}

startServer().catch((err) => {
  console.error('[Startup Error]', err.message);
  process.exit(1);
});
