/**
 * Configurable backend base URL for split Vercel (frontend) + Render (backend) deploys.
 * Set `window.XTRIKE_API_BASE = 'https://your-service.onrender.com'` or
 * `<meta name="xtrike-api-base" content="https://your-service.onrender.com">`.
 * Defaults to '' (same-origin local development).
 */
const metaBase = typeof document !== 'undefined'
  ? (document.querySelector('meta[name="xtrike-api-base"]')?.getAttribute('content') || '')
  : '';
export const API_BASE = String((typeof window !== 'undefined' && window.XTRIKE_API_BASE) || metaBase || '')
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
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) throw new ApiError((data && data.message) || `Request failed (${res.status})`, res.status, data && data.details);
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
