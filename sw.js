/* Service worker. APP_ID en APP_VERSION moeten gelijk zijn aan die in index.html. */
const APP_ID = 'klokslag';
const APP_VERSION = '0.10.1';
const CACHE = APP_ID + '-' + APP_VERSION;
const ASSETS = [
  './',
  './index.html',
  './songs.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => { /* een ontbrekend bestand mag de installatie niet blokkeren */ }));
});

/* De app vraagt dit als hij op Vernieuwen tikt. */
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* Alleen de eigen oude caches wissen: al zijn apps delen hetzelfde domein. */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(APP_ID + '-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Pagina's en de songlijst eerst van het netwerk, zodat er nooit een oude versie blijft hangen.
   Andere bestanden eerst uit de cache, zodat de app offline werkt. YouTube gaat altijd rechtstreeks. */
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/songs.js')) {
    const key = req.mode === 'navigate' ? './index.html' : './songs.js';
    event.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); return res; })
        .catch(() => caches.match(key))
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
