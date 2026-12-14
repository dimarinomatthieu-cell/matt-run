/* Service worker: app shell in cache, così l'app si apre anche offline. */
const CACHE = 'matt-run-v6';
const SHELL = [
  './', './index.html', './app.js', './style.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './fonts/barlow-400.woff2', './fonts/barlow-600.woff2',
  './fonts/barlowc-600.woff2', './fonts/barlowc-700.woff2', './fonts/barlowc-800.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Strava e altro: sempre dalla rete

  // Navigazione (anche con ?code=... di ritorno da Strava): servi index.html
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        if (!res.ok) return caches.match('./index.html').then(hit => hit || res); // sito giù: usa la copia salvata
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Stale-while-revalidate: risponde subito dalla cache e aggiorna in background
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
