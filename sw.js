// Paulina's Study Buddy service worker: makes the app work offline and pick up new versions.
const CACHE = 'study-buddy-1.9.0-2026-12-16';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/(health|demo)\//.test(new URL(req.url).pathname)) return;   // the Health Monitor has its own service worker; the preview has none
  const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname) || req.url.endsWith('version.json');
  if (isPage) {   // network first (fresh content when online), cache when offline
    e.respondWith(Promise.race([fetch(req, {cache: 'no-store'}).then(r => { if (r.ok && !req.url.includes('version.json')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './' : req, cp)); } return r; }),
      new Promise((_, rej) => setTimeout(rej, 4000))]).catch(() => caches.match(req).then(r => r || caches.match('./'))));
  } else e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
