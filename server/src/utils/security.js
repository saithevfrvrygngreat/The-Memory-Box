import crypto from 'crypto';
import { env } from '../config/env.js';

export const SESSION_COOKIE_NAME = 'fms_session';
export const CHALLENGE_COOKIE_NAME = 'fms_otp_challenge';

export function hashToken(token) {
  return crypto.createHmac('sha256', env.sessionSecret).update(token).digest('hex');
}

export function hashOtp(challengeId, otp) {
  return crypto
    .createHmac('sha256', env.sessionSecret)
    .update(`${challengeId}:${otp}`)
    .digest('hex');
}

export function safeCompareHex(hexA, hexB) {
  if (typeof hexA !== 'string' || typeof hexB !== 'string' || hexA.length !== hexB.length) {
    return false;
  }
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateNumericOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function getCookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: env.crossSiteCookies ? 'none' : 'strict',
    secure: env.isProduction || env.crossSiteCookies,
    path: '/',
    ...(typeof maxAgeMs === 'number' ? { maxAge: maxAgeMs } : {}),
  };
}
