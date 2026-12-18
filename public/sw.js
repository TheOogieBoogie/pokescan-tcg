/* PokéScan TCG Service Worker — auto-stamped at build time */
const BUILD_VERSION = '__BUILD_VERSION__';
const SHELL_CACHE = 'pokescan-shell-' + BUILD_VERSION;
const IMAGE_CACHE = 'pokescan-card-images-v1';

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon.svg',
  '/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .catch(() => undefined)
  );
  // If this is the very first install (no active controller), activate right away.
  // For updates over an existing version, wait cleanly for SKIP_WAITING so we never interrupt an active pack rip.
  if (!self.registration.active) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('pokescan-shell-') && key !== SHELL_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache update manifests, service worker script, or TCG API calls
  if (
    url.pathname === '/version.json' ||
    url.pathname === '/sw.js' ||
    url.hostname === 'api.tcgdex.net' ||
    url.hostname === 'api.pokemontcg.io'
  ) {
    return;
  }

  // Cache-first for Pokémon card artwork so the binder loads fast and works offline
  if (url.hostname === 'assets.tcgdex.net' || url.hostname === 'images.pokemontcg.io') {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok || response.type === 'opaque') {
            cache.put(request, response.clone()).catch(() => undefined);
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Only handle same-origin requests from here on
  if (url.origin !== self.location.origin) return;

  // Network-first for navigation / HTML so users always get fresh index.html
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          return cached || Response.error();
        })
    );
    return;
  }

  // Cache-first for hashed Vite assets & icons
  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })
  );
});
