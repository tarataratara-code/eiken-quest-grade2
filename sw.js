const CACHE_NAME = 'dog-cafe-grade2-v2';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './generated-grade2-official-data.js',
  './firebase-config.js',
  './cloud-sync.js',
  './icons/dog-cafe-icon.svg',
  './icons/dog-cafe-icon-180.png',
  './icons/dog-cafe-icon-192.png',
  './icons/dog-cafe-icon-512.png',
  './assets/sdgs/sdgs-quest-icon.svg',
  './assets/speaking/festival-volunteer-card.png',
  './assets/speaking/tool-library-card.png',
  './assets/speaking/smartphone-study-card.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.pathname.includes('/api/state')) return;

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        return response;
      }).catch(() => {
        if (request.mode === 'navigate') return caches.match('./index.html');
        return undefined;
      });
    })
  );
});
