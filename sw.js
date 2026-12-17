// Service Worker - Caja Omaguas San Francisco
// Estrategia: cache-first para funcionar 100% sin internet.
// Cuando hay conexión, revisa en segundo plano si hay una versión nueva
// del archivo y la guarda para la próxima vez que se abra la app.

const CACHE_NAME = 'caja-osf-v34';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './logo.png',
  './logo-caja.png',
  './reglamento.pdf'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => Promise.all(ASSETS.map((a) => cache.add(a).catch(() => null))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Los datos publicados para socios siempre se piden a internet (el navegador no los toma del caché de la app).
  if (new URL(event.request.url).pathname.endsWith('datos-socios.json')) return;

  const req = event.request;
  const esPagina = req.mode === 'navigate' || new URL(req.url).pathname.endsWith('/') || new URL(req.url).pathname.endsWith('index.html');
  if (esPagina) {
    // Página principal: primero internet (así siempre se ve la última versión); sin internet, usa la copia guardada.
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((resp) => {
          if (resp && resp.status === 200) { const clone = resp.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, clone)); }
          return resp;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => cached);
      // Si ya está en caché, responde rápido y actualiza en segundo plano.
      return cached || fetchPromise;
    })
  );
});
