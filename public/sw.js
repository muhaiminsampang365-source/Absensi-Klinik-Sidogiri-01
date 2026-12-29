const CACHE_PREFIX = 'ks-absensi-v';
const CACHE_NAME = `${CACHE_PREFIX}3`;
const OFFLINE_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/assets/aistudio/WhatsApp_Image_2026-11-06_at_21.11.32_2486a405.jpeg',
  '/assets/aistudio/WhatsApp_Audio_2026-12-29_at_16.10.40_996603dd.mpeg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(OFFLINE_SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function shouldBypass(url) {
  const host = url.hostname;
  return (
    host.includes('googleapis.com') ||
    host.includes('firebaseio.com') ||
    host.includes('gstatic.com') ||
    host.includes('google-analytics.com') ||
    url.pathname.startsWith('/api/')
  );
}

function canCacheResponse(response) {
  return Boolean(response && response.ok && response.status === 200 && response.type === 'basic');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (shouldBypass(url) || url.origin !== self.location.origin) return;

  // Always bypass cache for version check so updates are detected in real time
  if (url.pathname === '/version.json') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(
        () =>
          new Response(JSON.stringify({ version: 'offline' }), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          })
      )
    );
    return;
  }

  // Network-first for HTML navigations so refreshing always loads the newest deployed app
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (canCacheResponse(response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match('/index.html'))
            .then(
              (fallback) =>
                fallback ||
                new Response(
                  '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline - Absensi Klinik Sidogiri</title></head><body style="font-family:sans-serif;text-align:center;padding:40px;background:#7f1d1d;color:#fff"><h2>Koneksi Terputus</h2><p>Periksa internet lalu muat ulang halaman.</p><button onclick="location.reload()" style="padding:12px 24px;border:0;border-radius:10px;background:#fff;color:#7f1d1d;font-weight:bold;cursor:pointer">Muat Ulang</button></body></html>',
                  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                )
            )
        )
    );
    return;
  }

  // Network-first with cache fallback for JS/CSS/assets so APK WebViews stay up to date
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (canCacheResponse(response)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || Response.error())
      )
  );
});
