import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const storeFilePath = path.resolve(__dirname, '../../.cache/auth-store.json');

const sessions = new Map();
const otpChallenges = new Map();

let writeQueue = Promise.resolve();
let cleanupTimer = null;

function pruneExpired() {
  const now = Date.now();
  let changed = false;

  for (const [key, session] of sessions.entries()) {
    if (session.expiresAt.getTime() <= now) {
      sessions.delete(key);
      changed = true;
    }
  }

  for (const [key, challenge] of otpChallenges.entries()) {
    if (challenge.expiresAt.getTime() <= now || challenge.used) {
      otpChallenges.delete(key);
      changed = true;
    }
  }

  return changed;
}

function serializeState() {
  return JSON.stringify(
    {
      sessions: Array.from(sessions.values()).map((s) => ({
        sessionIdHash: s.sessionIdHash,
        email: s.email,
        createdAt: s.createdAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
      })),
      otpChallenges: Array.from(otpChallenges.values()).map((c) => ({
        challengeIdHash: c.challengeIdHash,
        email: c.email,
        otpHash: c.otpHash,
        attempts: c.attempts,
        used: c.used,
        lastSentAt: c.lastSentAt.toISOString(),
        expiresAt: c.expiresAt.toISOString(),
      })),
    },
    null,
    2
  );
}

function persistAsync() {
  const snapshot = serializeState();
  writeQueue = writeQueue
    .then(async () => {
      await fs.mkdir(path.dirname(storeFilePath), { recursive: true });
      const tmpPath = `${storeFilePath}.tmp`;
      await fs.writeFile(tmpPath, snapshot, 'utf8');
      await fs.rename(tmpPath, storeFilePath);
    })
    .catch((err) => {
      console.error('[AuthStore] Failed to persist auth state:', err.message);
    });
  return writeQueue;
}

export async function initAuthStore() {
  sessions.clear();
  otpChallenges.clear();

  try {
    const raw = await fs.readFile(storeFilePath, 'utf8');
    const parsed = JSON.parse(raw);
    const now = Date.now();

    if (Array.isArray(parsed.sessions)) {
      for (const s of parsed.sessions) {
        const expiresAt = new Date(s.expiresAt);
        if (s.sessionIdHash && expiresAt.getTime() > now) {
          sessions.set(s.sessionIdHash, {
            sessionIdHash: s.sessionIdHash,
            email: s.email,
            createdAt: new Date(s.createdAt || Date.now()),
            expiresAt,
          });
        }
      }
    }

    if (Array.isArray(parsed.otpChallenges)) {
      for (const c of parsed.otpChallenges) {
        const expiresAt = new Date(c.expiresAt);
        if (c.challengeIdHash && !c.used && expiresAt.getTime() > now) {
          otpChallenges.set(c.challengeIdHash, {
            challengeIdHash: c.challengeIdHash,
            email: c.email,
            otpHash: c.otpHash,
            attempts: Number(c.attempts) || 0,
            used: Boolean(c.used),
            lastSentAt: new Date(c.lastSentAt || Date.now()),
            expiresAt,
          });
        }
      }
    }
  } catch {
    // No existing store file yet; start fresh
  }

  if (!cleanupTimer) {
    cleanupTimer = setInterval(() => {
      if (pruneExpired()) {
        persistAsync();
      }
    }, 60_000);
    if (typeof cleanupTimer.unref === 'function') {
      cleanupTimer.unref();
    }
  }
}

export async function createSession({ sessionIdHash, email, expiresAt }) {
  const record = {
    sessionIdHash,
    email,
    createdAt: new Date(),
    expiresAt: new Date(expiresAt),
  };
  sessions.set(sessionIdHash, record);
  await persistAsync();
  return record;
}

export async function findSessionByHash(sessionIdHash) {
  return sessions.get(sessionIdHash) || null;
}

export async function deleteSessionByHash(sessionIdHash) {
  if (sessions.delete(sessionIdHash)) {
    await persistAsync();
  }
}

export async function createOtpChallenge({
  challengeIdHash,
  email,
  otpHash,
  attempts = 0,
  used = false,
  lastSentAt,
  expiresAt,
}) {
  const record = {
    challengeIdHash,
    email,
    otpHash,
    attempts,
    used,
    lastSentAt: new Date(lastSentAt),
    expiresAt: new Date(expiresAt),
  };
  otpChallenges.set(challengeIdHash, record);
  await persistAsync();
  return record;
}

export async function findOtpChallengeByHash(challengeIdHash) {
  return otpChallenges.get(challengeIdHash) || null;
}

export async function updateOtpChallenge(challengeIdHash, updates) {
  const existing = otpChallenges.get(challengeIdHash);
  if (!existing) return null;

  Object.assign(existing, {
    ...updates,
    ...(updates.lastSentAt ? { lastSentAt: new Date(updates.lastSentAt) } : {}),
    ...(updates.expiresAt ? { expiresAt: new Date(updates.expiresAt) } : {}),
  });
  await persistAsync();
  return existing;
}

export async function deleteUnusedOtpChallengesByEmail(email) {
  let removed = false;
  for (const [key, challenge] of otpChallenges.entries()) {
    if (challenge.email === email && !challenge.used) {
      otpChallenges.delete(key);
      removed = true;
    }
  }
  if (removed) {
    await persistAsync();
  }
}

export async function deleteOtpChallengeByHash(challengeIdHash) {
  if (otpChallenges.delete(challengeIdHash)) {
    await persistAsync();
  }
}
