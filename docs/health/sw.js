// Old address of the family Health Monitor (2026-12-17): the app moved to https://paulinas-study-buddy.web.app/.
// This replaces the old offline helper: it clears the old app's offline copy and removes itself, so this address
// always shows the mover page (which brings this device's things to the new address). Saved things are not touched.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => /^health-monitor-/.test(k)).map(k => caches.delete(k))))
  .then(() => self.registration.unregister()).catch(() => {})));
