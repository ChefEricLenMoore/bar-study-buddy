// Health Monitor service worker (health/ folder only): makes it work offline and pick up new versions.
const CACHE = 'health-monitor-1.21.0-2026-12-23';
const FILES = ['./', 'index.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('health-monitor-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/visit-signin\.html$/.test(new URL(req.url).pathname)) return;   // the small sign-in page (tools/visit_link) is never the app's page
  // an older version a device went back to (v/1.2.3.html) is a page too, kept under its own name (Eric 2026-12-21, Go back)
  const path = new URL(req.url).pathname, old = /\/v\/[\w.-]+\.html$/.test(path), list = /\/(version|versions)\.json$/.test(path);
  const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(path) || old || list;
  if (isPage) {   // network first (fresh content when online), cache when offline
    e.respondWith(Promise.race([fetch(req, {cache: 'no-store'}).then(r => { if (r.ok && !list) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(old ? path : req.mode === 'navigate' ? './' : req, cp)); } return r; }),
      new Promise((_, rej) => setTimeout(rej, 4000))]).catch(() => caches.match(old ? path : req, {ignoreSearch: true}).then(r => r || caches.match('./'))));
  } else e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
