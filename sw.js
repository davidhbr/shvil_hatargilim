// Service worker — offline cache. Bump VERSION on every release so players get the update.
const VERSION = 'shvil-1.3';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/questions.js', 'js/map.js', 'js/scene3d.js', 'js/game.js',
  'fonts/fonts.css', 'fonts/rubik-hebrew.woff2', 'fonts/rubik-latin.woff2',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache first (game is fully static), falling back to network; navigations fall back to index.html.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit ||
      fetch(e.request).catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
