const CACHE_VERSION = 'xtrike-v20261230';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const API_CACHE = `${CACHE_VERSION}-api`;

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/players.html',
  '/tournaments.html',
  '/leaderboard.html',
  '/sport.html',
  '/login.html',
  '/register.html',
  '/about.html',
  '/css/main.css',
  '/assets/logo-mark.svg',
  '/assets/img/hero.jpg',
  '/assets/img/cricket.jpg',
  '/assets/img/popout-cricket.webp?v=20261229',
  '/assets/img/popout-football.webp?v=20261229',
  '/assets/img/popout-esports.webp?v=20261229',
  '/assets/img/popout-others.webp?v=20261229',
  '/vendor/lucide.js',
  '/vendor/inter/files/inter-latin-wght-normal.woff2',
  '/vendor/barlow/files/barlow-condensed-latin-600-normal.woff2',
  '/vendor/barlow/files/barlow-condensed-latin-700-normal.woff2',
  '/vendor/barlow/files/barlow-condensed-latin-800-normal.woff2',
  '/js/lib/config.js',
  '/js/lib/api.js',
  '/js/lib/ui.js',
  '/js/lib/layout.js',
  '/js/pages/home.js',
];

const PUBLIC_API_PREFIXES = [
  '/api/stats',
  '/api/sports',
  '/api/players',
  '/api/tournaments',
  '/api/leaderboard',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => Promise.allSettled(APP_SHELL.map((u) => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith('xtrike-') && !k.startsWith(CACHE_VERSION))
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isPublicApiGet(url, req) {
  if (req.method !== 'GET') return false;
  return PUBLIC_API_PREFIXES.some((p) => url.pathname.startsWith(p));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Public API GET (same-origin or Render backend): network-first with cache fallback
  if (isPublicApiGet(url, request)) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(API_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Only handle same-origin shell/assets beyond this point
  if (url.origin !== self.location.origin) return;

  // HTML navigations: network-first, fall back to cached page or home shell
  if (request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/')) || (await caches.match('/index.html')))
    );
    return;
  }

  // Static CSS / JS / Images / Fonts: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const fresh = fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || fresh;
    })
  );
});
