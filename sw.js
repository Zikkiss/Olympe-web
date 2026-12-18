// Olympe-web hors ligne : chaque fichier du site est gardé en cache à la première visite ; ensuite,
// le cache répond tout de suite et une version plus récente est récupérée en fond pour la fois
// suivante. VERSION change à chaque publication (scripts/construire_web.py).
'use strict';
const VERSION = 'olympe-web-1.33.0';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const garde = await cache.match(e.request);
    const frais = fetch(e.request).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => garde);
    return garde || frais;
  }));
});
