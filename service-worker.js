/* service-worker.js */
const CACHE_VERSION = 'v2'; // Naikkan angka ini setiap kali deploy untuk membersihkan cache lama
const CACHE_NAME = `aura-music-${CACHE_VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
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

// INSTALL: precache dengan toleransi error per-file
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Gunakan Promise.allSettled agar satu file 404 tidak menggagalkan seluruh proses
      return Promise.allSettled(
        PRECACHE.map((url) =>
          cache.add(url).catch((err) => {
            console.warn(`[SW] Gagal precache: ${url}`, err);
            return null;
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ACTIVATE: hapus cache lama selain versi saat ini
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// FETCH
self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;

  // 1. Navigasi (HTML): Network-First
  //    Selalu coba jaringan dulu untuk mendapatkan index.html terbaru.
  //    Jika offline/gagal, baru pakai cache.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Hanya simpan response yang benar-benar HTML dan status 200
          if (response && response.ok && response.headers.get('content-type')?.includes('text/html')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 2. Request ke origin lain: langsung jaringan (jangan di-cache)
  if (!isSameOrigin) {
    event.respondWith(fetch(request));
    return;
  }

  // 3. Aset statis same-origin: Cache-First dengan update di background
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          // Hanya simpan response sukses dan bukan HTML untuk request aset non-navigasi
          if (response && response.ok && !response.headers.get('content-type')?.includes('text/html')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
