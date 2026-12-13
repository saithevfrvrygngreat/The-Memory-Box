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

export const env = {
  port: parsePositiveInt(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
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

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables in server/.env: ${missing.join(', ')}. ` +
      'Run "npm run generate-secrets" and fill in server/.env.'
    );
  }
}
