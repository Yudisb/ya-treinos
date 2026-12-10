/* YA Treinos — service worker.
 * Estratégia: navegação = rede primeiro (para nunca travar numa versão
 * velha) com fallback para o cache quando offline; demais arquivos do
 * mesmo domínio = cache primeiro com fallback para a rede.
 * Ao publicar uma versão nova do index.html, mude CACHE_NAME para
 * forçar a limpeza do cache antigo e o aviso de atualização.
 */
const CACHE_NAME = 'ya-treinos-v3';
const PRECACHE_URLS = [
  '/ya-treinos/',
  '/ya-treinos/index.html',
  '/ya-treinos/manifest.json',
  '/ya-treinos/icon-192.png',
  '/ya-treinos/icon-512.png',
  '/ya-treinos/apple-touch-icon.png',
  '/ya-treinos/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // só o nosso domínio

  if (request.mode === 'navigate') {
    // Rede primeiro: pega a versão nova quando houver; offline, usa o cache.
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true })
          .then((cached) => cached || caches.match('/ya-treinos/index.html')))
    );
    return;
  }

  // Arquivos estáticos do app: cache primeiro, rede como fallback.
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});
