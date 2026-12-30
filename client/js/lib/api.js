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

const FALLBACK_SPORTS = [
  // Sports
  { _id: 'cricket', slug: 'cricket', name: 'Cricket', category: 'Cricket', group: 'Sports', positions: ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper'], fields: [] },
  { _id: 'football', slug: 'football', name: 'Football', category: 'Football', group: 'Sports', positions: ['Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Striker'], fields: [] },
  { _id: 'badminton', slug: 'badminton', name: 'Badminton', category: 'Others', group: 'Sports', positions: ['Singles', 'Doubles', 'Mixed Doubles'], fields: [] },
  { _id: 'basketball', slug: 'basketball', name: 'Basketball', category: 'Others', group: 'Sports', positions: ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'], fields: [] },
  { _id: 'volleyball', slug: 'volleyball', name: 'Volleyball', category: 'Others', group: 'Sports', positions: ['Setter', 'Spiker', 'Libero', 'Blocker'], fields: [] },
  { _id: 'tennis', slug: 'tennis', name: 'Tennis', category: 'Others', group: 'Sports', positions: ['Singles', 'Doubles'], fields: [] },
  { _id: 'hockey', slug: 'hockey', name: 'Hockey', category: 'Others', group: 'Sports', positions: ['Forward', 'Midfielder', 'Defender', 'Goalkeeper'], fields: [] },
  { _id: 'kabaddi', slug: 'kabaddi', name: 'Kabaddi', category: 'Others', group: 'Sports', positions: ['Raider', 'Defender', 'All-rounder'], fields: [] },
  { _id: 'athletics', slug: 'athletics', name: 'Athletics', category: 'Others', group: 'Sports', positions: ['Sprinter', 'Distance Runner', 'Jumper', 'Thrower'], fields: [] },
  { _id: 'futsal', slug: 'futsal', name: 'Futsal', category: 'Others', group: 'Sports', positions: ['Goalkeeper', 'Fixo', 'Ala', 'Pivot'], fields: [] },
  { _id: 'tape-tennis', slug: 'tape-tennis', name: 'Tape Tennis', category: 'Others', group: 'Sports', positions: ['Batter', 'Bowler', 'All-rounder'], fields: [] },
  // Indoor
  { _id: 'table-tennis', slug: 'table-tennis', name: 'Table Tennis', category: 'Others', group: 'Indoor', positions: ['Singles', 'Doubles'], fields: [] },
  { _id: 'chess', slug: 'chess', name: 'Chess', category: 'Others', group: 'Indoor', positions: ['Classical', 'Rapid', 'Blitz'], fields: [] },
  { _id: 'carrom', slug: 'carrom', name: 'Carrom', category: 'Others', group: 'Indoor', positions: ['Singles', 'Doubles'], fields: [] },
  { _id: 'pool-snooker', slug: 'pool-snooker', name: 'Pool / Snooker', category: 'Others', group: 'Indoor', positions: ['8-Ball', '9-Ball', 'Snooker'], fields: [] },
  { _id: 'bowling', slug: 'bowling', name: 'Bowling', category: 'Others', group: 'Indoor', positions: ['Solo', 'Team'], fields: [] },
  // Esports
  { _id: 'pubg-mobile', slug: 'pubg-mobile', name: 'PUBG Mobile', category: 'Esports', group: 'Esports', positions: ['IGL', 'Assaulter', 'Support', 'Sniper', 'Scout'], fields: [] },
  { _id: 'free-fire', slug: 'free-fire', name: 'Free Fire', category: 'Esports', group: 'Esports', positions: ['Rusher', 'Support', 'Sniper', 'IGL'], fields: [] },
  { _id: 'valorant', slug: 'valorant', name: 'Valorant', category: 'Esports', group: 'Esports', positions: ['Duelist', 'Initiator', 'Controller', 'Sentinel', 'IGL'], fields: [] },
  { _id: 'cs2', slug: 'cs2', name: 'CS2', category: 'Esports', group: 'Esports', positions: ['Entry Fragger', 'AWPer', 'IGL', 'Support', 'Lurker'], fields: [] },
  { _id: 'efootball-pes', slug: 'efootball-pes', name: 'eFootball / PES', category: 'Esports', group: 'Esports', positions: ['Solo Player', 'Co-op'], fields: [] },
  { _id: 'ea-fc-fifa', slug: 'ea-fc-fifa', name: 'EA FC (FIFA)', category: 'Esports', group: 'Esports', positions: ['1v1', 'Pro Clubs'], fields: [] },
  { _id: 'mobile-legends-mlbb', slug: 'mobile-legends-mlbb', name: 'Mobile Legends (MLBB)', category: 'Esports', group: 'Esports', positions: ['Gold Laner', 'EXP Laner', 'Mid Laner', 'Jungler', 'Roamer'], fields: [] },
  { _id: 'call-of-duty-mobile', slug: 'call-of-duty-mobile', name: 'Call of Duty Mobile', category: 'Esports', group: 'Esports', positions: ['Slayer', 'Anchor', 'Objective', 'Sniper', 'IGL'], fields: [] },
  { _id: 'dota-2', slug: 'dota-2', name: 'Dota 2', category: 'Esports', group: 'Esports', positions: ['Carry', 'Midlaner', 'Offlaner', 'Soft Support', 'Hard Support'], fields: [] },
  { _id: 'league-of-legends', slug: 'league-of-legends', name: 'League of Legends', category: 'Esports', group: 'Esports', positions: ['Top', 'Jungle', 'Mid', 'ADC', 'Support'], fields: [] },
];

let metaCache;
export async function getMeta() {
  if (!metaCache) metaCache = api.get('/sports/meta');
  return metaCache;
}
let sportsCache;
export async function getSports(force = false) {
  if (!sportsCache || force) {
    sportsCache = api.get('/sports')
      .then((r) => (Array.isArray(r?.sports) && r.sports.length ? r.sports : FALLBACK_SPORTS))
      .catch(() => FALLBACK_SPORTS);
  }
  return sportsCache;
}
