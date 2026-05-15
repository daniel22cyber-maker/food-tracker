const CACHE = 'nutrition-v4';
const STATIC = ['/icon-192.png', '/icon-512.png', '/manifest.json'];

// Install: cache only static assets (not index.html)
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(STATIC))
      .then(() => self.skipWaiting())
  );
});

// Activate: delete old caches, take control immediately
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Fetch strategy:
// - HTML navigation requests → network first, no cache (always latest)
// - Static assets (icons, manifest) → cache first
self.addEventListener('fetch', e => {
  const { request } = e;
  const url = new URL(request.url);

  // Always fetch index.html fresh from network
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    e.respondWith(
      fetch(request).catch(() => caches.match('/index.html') || caches.match('/'))
    );
    return;
  }

  // Static assets: cache first
  e.respondWith(
    caches.match(request).then(cached => cached || fetch(request))
  );
});
