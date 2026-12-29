import { DEFAULT_PROD_API_BASE } from './config.js';

/**
 * Configurable backend base URL for split Vercel (frontend) + Render (backend) deploys.
 * Priority: window.XTRIKE_API_BASE -> <meta name="xtrike-api-base"> -> DEFAULT_PROD_API_BASE.
 * On localhost / 127.0.0.1 defaults to '' (same-origin local development).
 */
const metaBase = typeof document !== 'undefined'
  ? (document.querySelector('meta[name="xtrike-api-base"]')?.getAttribute('content') || '')
  : '';
const isLocal = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
export const API_BASE = String(
  (typeof window !== 'undefined' && window.XTRIKE_API_BASE) || metaBase || (isLocal ? '' : DEFAULT_PROD_API_BASE)
)
  .trim()
  .replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(method, path, { body, params, form } = {}) {
  if (method !== 'GET' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You are offline. Connect to the internet to complete this action.', 0);
  }
  let url = `${API_BASE}/api${path}`;
  if (params) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') q.set(k, v); });
    const s = q.toString();
    if (s) url += `?${s}`;
  }
  const opts = { method, credentials: 'include', headers: {} };
  if (form) {
    opts.body = form; // browser sets multipart boundary
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, opts);
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    try { data = await res.json(); } catch { data = null; }
  }
  if (!res.ok) throw new ApiError((data && data.message) || `Request failed (${res.status})`, res.status, data && data.details);
  if (data === null) {
    throw new ApiError('Unexpected non-JSON response from API. Check API base URL configuration.', res.status);
  }
  return data;
}

export const api = {
  get: (p, params) => request('GET', p, { params }),
  post: (p, body) => request('POST', p, { body: body || {} }),
  patch: (p, body) => request('PATCH', p, { body: body || {} }),
  del: (p) => request('DELETE', p),
  upload: (p, form, method = 'POST') => request(method, p, { form }),
};

let cachedUser;
/** Current session user or null. Cached for the page lifetime. */
export async function getUser(force = false) {
  if (cachedUser !== undefined && !force) return cachedUser;
  try {
    cachedUser = (await api.get('/auth/me')).user;
  } catch {
    cachedUser = null;
  }
  return cachedUser;
}
export const clearUser = () => { cachedUser = undefined; };

let metaCache;
export async function getMeta() {
  if (!metaCache) metaCache = api.get('/sports/meta');
  return metaCache;
}
let sportsCache;
export async function getSports(force = false) {
  if (!sportsCache || force) sportsCache = api.get('/sports').then((r) => r.sports);
  return sportsCache;
}
