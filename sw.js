// Service worker — offline support.
// Strategy: NETWORK FIRST (always the latest version when online), cache as offline fallback.
// Bump VERSION on every release (cleans old caches).
const VERSION = 'shvil-1.8';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/questions.js', 'js/steps.js', 'js/eqsteps.js', 'js/column.js', 'js/map.js', 'js/scene3d.js', 'js/game.js',
  'fonts/fonts.css', 'fonts/rubik-hebrew.woff2', 'fonts/rubik-latin.woff2',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
const NET_TIMEOUT = 4000; // slow network → fall back to the cached copy

self.addEventListener('install', e => {
  // cache: 'reload' bypasses the browser HTTP cache (GitHub Pages sends max-age=600)
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const net = await Promise.race([
        fetch(req, { cache: 'no-cache' }), // revalidate with the server every time
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), NET_TIMEOUT)),
      ]);
      if (net && net.ok) cache.put(req, net.clone());
      return net;
    } catch {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
