/* Offline cache for the web version: app files network-first, bundled photos and fonts cache-first. */
const V = 'sada-v11';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(media|fonts)\//.test(u.pathname) || /\.(png|woff2)$/.test(u.pathname)) {
    e.respondWith(caches.open(V).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  e.respondWith(fetch(e.request).then((res) => { if (res.ok) { const cl = res.clone(); caches.open(V).then((c) => c.put(e.request, cl)); } return res; }).catch(() => caches.match(e.request)));
});
