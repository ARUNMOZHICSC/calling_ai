const API_URL_KEY = 'jarvis_api_url';
let authToken = localStorage.getItem('jarvis_token') || '';

export function getApiBaseUrl() {
  const fallback = import.meta.env.DEV ? '/api' : '';
  const value = localStorage.getItem(API_URL_KEY) || import.meta.env.VITE_API_URL || fallback;
  return value.replace(/\/+$/, '');
}

export function setApiBaseUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    localStorage.removeItem(API_URL_KEY);
    return '';
  }
  const url = new URL(trimmed, window.location.origin);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Enter a valid HTTP or HTTPS API URL.');
  const normalized = url.toString().replace(/\/+$/, '');
  localStorage.setItem(API_URL_KEY, normalized);
  return normalized;
}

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
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error('API URL is not configured. Complete API Setup first.');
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
