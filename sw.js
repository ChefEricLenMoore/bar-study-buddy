// Paulina's Study Buddy service worker: makes the app work offline and pick up new versions.
const CACHE = 'study-buddy-1.21.0-2026-12-22';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'weather/', 'weather/manifest.webmanifest', 'weather/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
// The word maker for lecture sound (asr/, about 15 MB) is kept in its own cache the first time it is used, so it works
// without the internet afterwards and isn't downloaded again with every app update. Its name changes only when its files do.
const ASR_CACHE = 'study-buddy-asr-transformers-4.3.2';
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== ASR_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/(health|demo)\//.test(new URL(req.url).pathname)) return;   // the Health Monitor has its own service worker; the preview has none
  if (/\/asr\//.test(new URL(req.url).pathname)) {   // worker.js is the app's own code: fresh when online; the rest never changes under this cache name
    const fresh = /\/worker\.js$/.test(new URL(req.url).pathname);
    e.respondWith(caches.open(ASR_CACHE).then(c => { const net = () => fetch(req, fresh ? {cache: 'no-store'} : {}).then(n => { if (n.ok) c.put(req, n.clone()).catch(() => {}); return n; });
      return fresh ? Promise.race([net(), new Promise((_, rej) => setTimeout(rej, 4000))]).catch(() => c.match(req).then(r => r || net())) : c.match(req).then(r => r || net()); })); return; }
  // an older version a device went back to (v/1.2.3.html) is a page too, kept under its own name (Eric 2026-12-21, Go back)
  const path = new URL(req.url).pathname, old = /\/v\/[\w.-]+\.html$/.test(path), list = /\/(version|versions)\.json$/.test(path);
  const weather = /\/weather\//.test(path);   // the weather screen is a page of its own, kept under its own name (Eric 2026-12-22)
  const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(path) || old || list;
  if (isPage) {   // network first (fresh content when online), cache when offline
    e.respondWith(Promise.race([fetch(req, {cache: 'no-store'}).then(r => { if (r.ok && !list) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(old ? path : weather ? 'weather/' : req.mode === 'navigate' ? './' : req, cp)); } return r; }),
      new Promise((_, rej) => setTimeout(rej, 4000))]).catch(() => caches.match(old ? path : weather ? 'weather/' : req, {ignoreSearch: old}).then(r => r || caches.match('./'))));
  } else e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
