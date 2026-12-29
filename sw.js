/* Nomogram Finder Service Worker — Offline-First Relative Paths */
'use strict';

const CACHE_VERSION = 'nomogram-hub-v4';
const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg'
];
const DATA_ASSETS = [
  './data/nomograms.json',
  './data/meta.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // Bypass HTTP cache on install so a version bump fetches fresh shell assets
      await cache.addAll(SHELL_ASSETS.map((url) => new Request(url, { cache: 'reload' })));
      // Cache data assets individually so install never fails if data is absent
      await Promise.allSettled(
        DATA_ASSETS.map((url) =>
          fetch(url, { cache: 'no-cache' }).then((resp) => {
            if (resp.ok) return cache.put(url, resp);
            return null;
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isData = /\/data\/[^/]+\.json$/.test(url.pathname);
  const isNavigate = req.mode === 'navigate';

  if (isData || isNavigate) {
    // Network-first for data JSON and HTML navigation so updates arrive immediately, falling back to cache offline
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp.ok && (resp.type === 'basic' || resp.type === 'cors')) {
            const copy = resp.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          const cached = await cache.match(req);
          if (cached) return cached;
          if (isNavigate) {
            return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
          }
          return Response.error();
        })
    );
    return;
  }

  // Stale-while-revalidate for other same-origin shell GETs (.css, .js, .webmanifest, .svg, etc.)
  const cachePromise = caches.open(CACHE_VERSION);
  const networkPromise = fetch(req)
    .then((resp) => {
      if (resp.ok && (resp.type === 'basic' || resp.type === 'cors')) {
        const copy = resp.clone();
        return cachePromise
          .then((cache) => cache.put(req, copy).catch(() => {}))
          .then(() => resp);
      }
      return resp;
    })
    .catch(() => null);

  event.waitUntil(networkPromise);

  event.respondWith(
    cachePromise.then((cache) =>
      cache.match(req).then((cached) => {
        if (cached) return cached;
        return networkPromise.then((resp) => resp || Response.error());
      })
    )
  );
});
