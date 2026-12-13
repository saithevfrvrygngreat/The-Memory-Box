import express from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import {
  createOtpChallenge,
  createSession,
  deleteOtpChallengeByHash,
  deleteSessionByHash,
  deleteUnusedOtpChallengesByEmail,
  findOtpChallengeByHash,
  findSessionByHash,
  updateOtpChallenge,
} from '../services/authStore.js';
import {
  loginRateLimiter,
  resendOtpRateLimiter,
  verifyOtpRateLimiter,
} from '../middleware/rateLimiters.js';
import { sendOtpEmail } from '../services/emailService.js';
import {
  CHALLENGE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  generateNumericOtp,
  generateOpaqueToken,
  getCookieOptions,
  hashOtp,
  hashToken,
  safeCompareHex,
} from '../utils/security.js';

const router = express.Router();

// Pre-computed dummy hash for constant-time rejection when email does not match
const DUMMY_BCRYPT_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEeO6Y9QJqN6sV9g7l9Z8v3y4u5w6x7y8z9';

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

router.get('/session', async (req, res, next) => {
  try {
    const rawSession = req.cookies?.[SESSION_COOKIE_NAME];
    if (rawSession && typeof rawSession === 'string') {
      const sessionIdHash = hashToken(rawSession);
      const session = await findSessionByHash(sessionIdHash);
      if (session && session.expiresAt.getTime() > Date.now()) {
        return res.json({
          authenticated: true,
          email: session.email,
          expiresAt: session.expiresAt.toISOString(),
        });
      }
      if (session) {
        await deleteSessionByHash(sessionIdHash);
      }
      res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
    }

    let pendingChallenge = null;
    const rawChallenge = req.cookies?.[CHALLENGE_COOKIE_NAME];
    if (rawChallenge && typeof rawChallenge === 'string') {
      const challenge = await findOtpChallengeByHash(hashToken(rawChallenge));
      if (
        challenge &&
        !challenge.used &&
        challenge.expiresAt.getTime() > Date.now()
      ) {
        const resendAvailableAt = new Date(
          challenge.lastSentAt.getTime() + env.otpResendCooldownSeconds * 1000
        );
        pendingChallenge = {
          email: challenge.email,
          otpExpiresAt: challenge.expiresAt.toISOString(),
          resendAvailableAt: resendAvailableAt.toISOString(),
          attemptsRemaining: Math.max(0, env.otpMaxAttempts - challenge.attempts),
        };
      } else {
        res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      }
    }

    return res.json({
      authenticated: false,
      pendingChallenge,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({
        message: 'Access denied. Please enter both email and password.',
      });
    }

    const emailMatches = email === env.adminEmail;
    const hashToCheck = emailMatches ? env.adminPasswordHash : DUMMY_BCRYPT_HASH;
    const passwordMatches = await bcrypt.compare(password, hashToCheck);

    if (!emailMatches || !passwordMatches) {
      return res.status(401).json({
        message: 'Access denied. Incorrect email or password.',
      });
    }

    await deleteUnusedOtpChallengesByEmail(env.adminEmail);

    const challengeId = generateOpaqueToken(24);
    const challengeIdHash = hashToken(challengeId);
    const otp = generateNumericOtp();
    const now = new Date();
    const otpTtlMs = env.otpTtlSeconds * 1000;
    const expiresAt = new Date(now.getTime() + otpTtlMs);
    const resendAvailableAt = new Date(
      now.getTime() + env.otpResendCooldownSeconds * 1000
    );

    await createOtpChallenge({
      challengeIdHash,
      email: env.adminEmail,
      otpHash: hashOtp(challengeId, otp),
      attempts: 0,
      used: false,
      lastSentAt: now,
      expiresAt,
    });

    try {
      await sendOtpEmail(env.adminEmail, otp);
    } catch (mailErr) {
      await deleteOtpChallengeByHash(challengeIdHash);
      res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      return res.status(502).json({
        message:
          mailErr.message ||
          'Failed to send OTP email. Please check Brevo SMTP settings.',
      });
    }

    res.cookie(CHALLENGE_COOKIE_NAME, challengeId, getCookieOptions(otpTtlMs));

    return res.json({
      message: 'Verification code sent to your email.',
      email: env.adminEmail,
      otpExpiresAt: expiresAt.toISOString(),
      resendAvailableAt: resendAvailableAt.toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/resend-otp', resendOtpRateLimiter, async (req, res, next) => {
  try {
    const challengeId = req.cookies?.[CHALLENGE_COOKIE_NAME];
    if (!challengeId || typeof challengeId !== 'string') {
      return res.status(401).json({
        message: 'Verification session not found. Please sign in again.',
      });
    }

    const challengeIdHash = hashToken(challengeId);
    const challenge = await findOtpChallengeByHash(challengeIdHash);

    if (!challenge || challenge.used) {
      res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      return res.status(401).json({
        message: 'Verification session expired. Please sign in again.',
      });
    }

    const nowMs = Date.now();
    if (challenge.expiresAt.getTime() <= nowMs) {
      await updateOtpChallenge(challengeIdHash, { used: true });
      res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      return res.status(401).json({
        message: 'Verification session expired. Please sign in again.',
      });
    }

    const cooldownMs = env.otpResendCooldownSeconds * 1000;
    const elapsedMs = nowMs - challenge.lastSentAt.getTime();
    if (elapsedMs < cooldownMs) {
      const retryAfterSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
      return res.status(429).json({
        message: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
        retryAfterSeconds,
      });
    }

    const newOtp = generateNumericOtp();
    await sendOtpEmail(challenge.email, newOtp);

    const now = new Date();
    const otpTtlMs = env.otpTtlSeconds * 1000;
    const expiresAt = new Date(now.getTime() + otpTtlMs);
    const resendAvailableAt = new Date(now.getTime() + cooldownMs);

    await updateOtpChallenge(challengeIdHash, {
      otpHash: hashOtp(challengeId, newOtp),
      attempts: 0,
      lastSentAt: now,
      expiresAt,
    });

    res.cookie(CHALLENGE_COOKIE_NAME, challengeId, getCookieOptions(otpTtlMs));

    return res.json({
      message: 'A fresh verification code was sent to your email.',
      otpExpiresAt: expiresAt.toISOString(),
      resendAvailableAt: resendAvailableAt.toISOString(),
    });
  } catch (err) {
    if (err.statusCode === 502) {
      return res.status(502).json({ message: err.message });
    }
    return next(err);
  }
});

router.post('/verify-otp', verifyOtpRateLimiter, async (req, res, next) => {
  try {
    const challengeId = req.cookies?.[CHALLENGE_COOKIE_NAME];
    const rawOtp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!challengeId || typeof challengeId !== 'string') {
      return res.status(401).json({
        message: 'Access denied. Verification session not found. Please sign in again.',
      });
    }

    if (!/^\d{6}$/.test(rawOtp)) {
      return res.status(400).json({
        message: 'Access denied. Please enter a valid 6-digit code.',
      });
    }

    const challengeIdHash = hashToken(challengeId);
    const challenge = await findOtpChallengeByHash(challengeIdHash);

    if (!challenge || challenge.used) {
      res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      return res.status(401).json({
        message: 'Access denied. This verification session is no longer valid.',
      });
    }

    if (challenge.expiresAt.getTime() <= Date.now()) {
      await updateOtpChallenge(challengeIdHash, { used: true });
      res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      return res.status(401).json({
        message: 'Access denied. That OTP has expired. Please sign in again.',
      });
    }

    if (challenge.attempts >= env.otpMaxAttempts) {
      await updateOtpChallenge(challengeIdHash, { used: true });
      res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      return res.status(401).json({
        message: 'Access denied. Maximum wrong attempts reached. Please sign in again.',
      });
    }

    const candidateHash = hashOtp(challengeId, rawOtp);
    const isMatch = safeCompareHex(candidateHash, challenge.otpHash);

    if (!isMatch) {
      const nextAttempts = challenge.attempts + 1;
      const attemptsRemaining = Math.max(0, env.otpMaxAttempts - nextAttempts);
      await updateOtpChallenge(challengeIdHash, {
        attempts: nextAttempts,
        ...(attemptsRemaining === 0 ? { used: true } : {}),
      });
      if (attemptsRemaining === 0) {
        res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());
      }

      return res.status(401).json({
        message:
          attemptsRemaining > 0
            ? `Access denied. Incorrect code (${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} left).`
            : 'Access denied. Too many wrong attempts. Please sign in again.',
        attemptsRemaining,
      });
    }

    // Single-use OTP: burn immediately
    await updateOtpChallenge(challengeIdHash, { used: true });
    res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());

    const sessionToken = generateOpaqueToken(32);
    const sessionTtlMs = env.sessionTtlMinutes * 60 * 1000;
    const expiresAt = new Date(Date.now() + sessionTtlMs);

    await createSession({
      sessionIdHash: hashToken(sessionToken),
      email: challenge.email,
      expiresAt,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionToken, getCookieOptions(sessionTtlMs));

    return res.json({
      message: 'Access granted',
      email: challenge.email,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawSession = req.cookies?.[SESSION_COOKIE_NAME];
    if (rawSession && typeof rawSession === 'string') {
      await deleteSessionByHash(hashToken(rawSession));
    }
    const rawChallenge = req.cookies?.[CHALLENGE_COOKIE_NAME];
    if (rawChallenge && typeof rawChallenge === 'string') {
      await deleteOtpChallengeByHash(hashToken(rawChallenge));
    }

    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
    res.clearCookie(CHALLENGE_COOKIE_NAME, getCookieOptions());

    return res.json({ message: 'Logged out safely.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
