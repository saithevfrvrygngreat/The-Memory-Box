import {
  deleteSessionByHash,
  findSessionByHash,
} from '../services/authStore.js';
import {
  SESSION_COOKIE_NAME,
  getCookieOptions,
  hashToken,
} from '../utils/security.js';

export async function requireAuth(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      return res.status(401).json({ message: 'Access denied. Please log in.' });
    }

    const sessionIdHash = hashToken(rawToken);
    const session = await findSessionByHash(sessionIdHash);

    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) {
        await deleteSessionByHash(sessionIdHash);
      }
      res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }

    req.authSession = session;
    return next();
  } catch (err) {
    return next(err);
  }
}
