/* Tag Outlet – service worker (offline) */
const VERSION = 'tag-outlet-v1';
const SHELL = [
  './', './index.html', './manifest.json', './icon-192.png', './icon-512.png',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
];
const TILES = 'tag-outlet-tiles';
const MAX_TILES = 400;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== TILES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // API (POST) langsung ke jaringan
  const url = new URL(req.url);
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;

  // Ubin peta: jaringan dulu, simpan; offline → pakai yang tersimpan
  if (url.hostname.endsWith('tile.openstreetmap.org')) {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(TILES).then((c) => c.put(req, copy).then(() => trim(c)));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // Halaman & aset: pakai cache, perbarui di latar belakang
  e.respondWith(
    caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
      return hit || net;
    })
  );
});

function trim(cache) {
  return cache.keys().then((keys) => {
    if (keys.length > MAX_TILES) return Promise.all(keys.slice(0, keys.length - MAX_TILES).map((k) => cache.delete(k)));
  });
}
