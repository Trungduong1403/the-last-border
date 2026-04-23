// Service Worker cho The Last Border PWA
// Chiến lược: cache-first cho static assets, network-first cho manifest/HTML
// Đổi CACHE_VERSION mỗi khi muốn invalidate cache cũ (khi update game).

const CACHE_VERSION = 'tlb-v1';
const CACHE_NAME = `the-last-border-${CACHE_VERSION}`;

// Các asset cần pre-cache để chơi offline
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192x192.png',
  './icon-512x512.png'
];

// --- INSTALL: pre-cache các asset cốt lõi ---
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

// --- ACTIVATE: xóa cache cũ từ version trước ---
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('the-last-border-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// --- FETCH ---
// - HTML (navigation): network-first, fallback cache (để user thấy bản mới khi online)
// - Asset khác: cache-first, fallback network (nhanh + chạy offline)
self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Chỉ xử lý GET
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Chỉ xử lý same-origin (không cache 3rd-party CDN/ads)
  if (url.origin !== self.location.origin) return;

  const isNavigation = request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  if (isNavigation) {
    // Network-first cho HTML (update nhanh khi user online)
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first cho asset còn lại
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        // Chỉ cache response OK
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

// Cho phép page gọi skipWaiting để update ngay (optional)
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
