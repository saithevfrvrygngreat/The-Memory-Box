import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');
const workspaceRoot = path.resolve(serverRoot, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const clientOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const hasRemoteHttpsOrigin = clientOrigins.some(
  (origin) => origin.startsWith('https://') && !origin.includes('localhost')
);

const explicitCrossSite = (process.env.CROSS_SITE_COOKIES || '').trim().toLowerCase();
const crossSiteCookies =
  explicitCrossSite === 'true'
    ? true
    : explicitCrossSite === 'false'
      ? false
      : isProduction && hasRemoteHttpsOrigin;

function normalizePrivateKey(rawKey) {
  if (!rawKey) return '';
  let key = rawKey.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n').trim();
}

function parseGoogleDriveConfig() {
  const folderId = (process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim();
  let serviceAccountEmail = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  let privateKey = normalizePrivateKey(process.env.GOOGLE_PRIVATE_KEY || '');

  const rawJson = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson && (!serviceAccountEmail || !privateKey)) {
    try {
      const parsed = JSON.parse(rawJson);
      if (!serviceAccountEmail && typeof parsed.client_email === 'string') {
        serviceAccountEmail = parsed.client_email.trim();
      }
      if (!privateKey && typeof parsed.private_key === 'string') {
        privateKey = normalizePrivateKey(parsed.private_key);
      }
    } catch {
      // Handled below by validateEnv if credentials remain incomplete
    }
  }

  return {
    enabled: Boolean(folderId),
    folderId,
    serviceAccountEmail,
    privateKey,
  };
}

const googleDrive = parseGoogleDriveConfig();

export const env = {
  port: parsePositiveInt(process.env.PORT, 5000),
  nodeEnv,
  isProduction,
  crossSiteCookies,
  clientOrigins: clientOrigins.length > 0 ? clientOrigins : ['http://localhost:5173'],
  clientOrigin: clientOrigins[0] || 'http://localhost:5173',
  smtp: {
    host: (process.env.SMTP_HOST || 'smtp-relay.brevo.com').trim(),
    port: parsePositiveInt(process.env.SMTP_PORT, 587),
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    mailFrom: (process.env.MAIL_FROM || '').trim(),
  },
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPasswordHash: (process.env.ADMIN_PASSWORD_HASH || '').trim(),
  sessionSecret: (process.env.SESSION_SECRET || '').trim(),
  photosDir: process.env.PHOTOS_DIR && process.env.PHOTOS_DIR.trim()
    ? path.resolve(serverRoot, process.env.PHOTOS_DIR.trim())
    : workspaceRoot,
  googleDrive,
  sessionTtlMinutes: parsePositiveInt(process.env.SESSION_TTL_MINUTES, 20),
  otpTtlMinutes: parsePositiveInt(process.env.OTP_TTL_MINUTES, 5),
  otpTtlSeconds: process.env.OTP_TTL_SECONDS
    ? parsePositiveInt(process.env.OTP_TTL_SECONDS, 300)
    : parsePositiveInt(process.env.OTP_TTL_MINUTES, 5) * 60,
  otpResendCooldownSeconds: parsePositiveInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 60),
  otpMaxAttempts: parsePositiveInt(process.env.OTP_MAX_ATTEMPTS, 5),
  cacheDir: path.join(serverRoot, '.cache', 'images'),
};

export function validateEnv() {
  const missing = [];
  if (!env.adminEmail) missing.push('ADMIN_EMAIL');
  if (!env.adminPasswordHash) missing.push('ADMIN_PASSWORD_HASH');
  if (!env.sessionSecret) missing.push('SESSION_SECRET');

  if (env.googleDrive.enabled) {
    if (!env.googleDrive.serviceAccountEmail) missing.push('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    if (!env.googleDrive.privateKey) missing.push('GOOGLE_PRIVATE_KEY');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables in server/.env: ${missing.join(', ')}. ` +
      'Run "npm run generate-secrets" and fill in server/.env.'
    );
  }
}
