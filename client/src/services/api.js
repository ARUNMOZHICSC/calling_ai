const baseUrl = import.meta.env.VITE_API_URL || '/api';
let authToken = localStorage.getItem('jarvis_token') || '';

export function setAuthToken(token) {
  authToken = token || '';
  if (token) localStorage.setItem('jarvis_token', token);
  else localStorage.removeItem('jarvis_token');
}

export function getAuthToken() {
  return authToken;
}

export async function api(path, options = {}) {
  const { method = 'GET', body, query } = options;
  const url = new URL(`${baseUrl}${path}`, window.location.origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
    }
  }
  const response = await fetch(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status}).`);
    error.status = response.status;
    error.details = payload.details;
    throw error;
  }
  return payload;
}

export function isoFromLocal(value) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
