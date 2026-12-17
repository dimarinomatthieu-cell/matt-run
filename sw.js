/* Service worker: l'app si apre anche offline, ma quando c'è rete prende sempre la versione più nuova. */
const CACHE = 'matt-run-v57';
const SHELL = [
  './', './index.html', './app.js', './style.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './fonts/barlow-400.woff2', './fonts/barlow-600.woff2',
  './fonts/barlowc-600.woff2', './fonts/barlowc-700.woff2', './fonts/barlowc-800.woff2'
];

self.addEventListener('install', e => {
  // cache: 'reload' = scarica davvero dal sito, non dalla cache del browser
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

// cancella solo le proprie cache (matt-run-…): sullo stesso sito c'è anche «I miei turni»
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('matt-run-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Intervals.icu e altro: sempre dalla rete

  // Prima la rete (controllando se il file è cambiato), poi la copia salvata se sei offline o il sito non risponde
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(
    fetch(req, {cache: 'no-cache'}).then(res => {
      if (!res.ok) return caches.match(key).then(hit => hit || res);
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(key, copy));
      return res;
    }).catch(() => caches.match(key).then(hit => hit || caches.match(req, {ignoreSearch: true})))
  );
});
