/* service-worker.js */
const CACHE = 'aura-music-v1';

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './service-worker.js',
  './favicon.svg',
  './robots.txt',

  './styles/tokens.css',
  './styles/base.css',
  './styles/layout.css',
  './styles/components.css',
  './styles/animations.css',
  './styles/responsive.css',
  './styles/mini-player.css',
  './styles/search.css',
  './styles/koleksi.css',
  './styles/profile.css',
  './styles/setting.css',
  './styles/fullscreen-player.css',
  './styles/queue-drawer.css',
  './styles/popover.css',

  './html/sidebar.html',
  './html/bottom-nav.html',
  './html/mini-player.html',
  './html/bottom-player.html',
  './html/fullscreen-player.html',
  './html/queue-drawer.html',
  './html/popover.html',
  './html/modal.html',
  './html/view-home.html',
  './html/view-search.html',
  './html/view-koleksi.html',
  './html/view-profile.html',
  './html/view-setting.html',

  './provider/index.js',
  './provider/registry.js',
  './provider/http.js',
  './provider/cache.js',
  './provider/audius.js',
  './provider/archive.js',
  './provider/soundfreekly.js',
  './provider/curated.js',
  './provider/fallback.js',

  './js/main.js',
  './js/router.js',
  './js/state.js',
  './js/store.js',
  './js/data.js',
  './js/ui.js',
  './js/icons.js',
  './js/utils.js',
  './js/dom.js',
  './js/audio.js',
  './js/player.js',
  './js/queue.js',
  './js/mediasession.js',
  './js/keyboard.js',
  './js/pwa.js',
  './js/home.js',
  './js/search.js',
  './js/koleksi.js',
  './js/profile.js',
  './js/setting.js',
  './js/fullscreen.js',
  './js/toast.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => {
      return cache.addAll(PRECACHE).catch(() => {
        return Promise.allSettled(PRECACHE.map((url) => cache.add(url)));
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE)
          .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (!isSameOrigin) {
    event.respondWith(fetch(request));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});