const CACHE_NAME = 'finanzas-pro-static-v2.4';

// Solo archivos estáticos de la interfaz (nunca datos financieros)
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/theme.css',
  './js/app.js',
  './icon-192.png',
  './icon-512.png'
];

// CDNs de estilos y gráficas permitidos en caché
const ALLOWED_CDNS = [
  'cdn.tailwindcss.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // REGLA DE SEGURIDAD: Nunca cachear POST ni respuestas de Google Apps Script / Sheets
  if (
    req.method !== 'GET' ||
    url.hostname.includes('google.com') ||
    url.hostname.includes('googleusercontent.com') ||
    url.search.includes('action=') ||
    url.search.includes('token=')
  ) {
    return;
  }

  const isOwnOrigin = url.origin === self.location.origin;
  const isAllowedCdn = ALLOWED_CDNS.includes(url.hostname);
  if (!isOwnOrigin && !isAllowedCdn) return;

  // Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
