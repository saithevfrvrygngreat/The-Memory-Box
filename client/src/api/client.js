const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

function buildApiUrl(path) {
  return `${API_BASE}${path}`;
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

async function request(path, options = {}) {
  const response = await fetch(buildApiUrl(path), {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (response.status === 401 && !path.startsWith('/api/auth/')) {
    if (unauthorizedHandler) {
      unauthorizedHandler();
    }
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  getSession: () => request('/api/auth/session', { method: 'GET' }),
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  verifyOtp: (otp) =>
    request('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    }),
  resendOtp: () =>
    request('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  logout: () =>
    request('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  getFolders: () => request('/api/folders', { method: 'GET' }),
  getFolderPhotos: (folderId, offset = 0, limit = 40) =>
    request(
      `/api/folders/${encodeURIComponent(folderId)}/photos?offset=${offset}&limit=${limit}`,
      { method: 'GET' }
    ),
  getThumbUrl: (photoId) => buildApiUrl(`/api/photos/${encodeURIComponent(photoId)}/thumb`),
  getViewUrl: (photoId) => buildApiUrl(`/api/photos/${encodeURIComponent(photoId)}/view`),
  getVideoStreamUrl: (videoId) => buildApiUrl(`/api/videos/${encodeURIComponent(videoId)}/stream`),
  getAudioStreamUrl: (audioId) => buildApiUrl(`/api/audio/${encodeURIComponent(audioId)}/stream`),
};
