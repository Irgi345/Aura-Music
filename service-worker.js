/* service-worker.js — Aura Music PWA Service Worker (v5) */

const SW_VERSION = '5.0.0';
const CACHE_PREFIX = 'aura-music-';
const CACHE_NAME = `${CACHE_PREFIX}v5`;

/**
 * Daftar precache.
 * Jika ada file yang tidak ada di server (404), hanya diabaikan (tidak menggagalkan install).
 */
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/robots.txt',

  // Styles
  '/styles/tokens.css',
  '/styles/base.css',
  '/styles/layout.css',
  '/styles/components.css',
  '/styles/animations.css',
  '/styles/responsive.css',
  '/styles/mini-player.css',
  '/styles/search.css',
  '/styles/koleksi.css',
  '/styles/profile.css',
  '/styles/setting.css',
  '/styles/fullscreen-player.css',
  '/styles/queue-drawer.css',
  '/styles/popover.css',

  // HTML partials
  '/html/sidebar.html',
  '/html/bottom-nav.html',
  '/html/mini-player.html',
  '/html/bottom-player.html',
  '/html/fullscreen-player.html',
  '/html/queue-drawer.html',
  '/html/popover.html',
  '/html/modal.html',
  '/html/view-home.html',
  '/html/view-search.html',
  '/html/view-koleksi.html',
  '/html/view-profile.html',
  '/html/view-setting.html',

  // Providers
  '/provider/index.js',
  '/provider/registry.js',
  '/provider/http.js',
  '/provider/cache.js',
  '/provider/audius.js',
  '/provider/archive.js',
  '/provider/soundfreekly.js',
  '/provider/curated.js',
  '/provider/fallback.js',

  // JS core + fitur (termasuk alias setting/settings & keyboard/shortcuts)
  '/js/main.js',
  '/js/app.js',
  '/js/config.js',
  '/js/storage.js',
  '/js/router.js',
  '/js/state.js',
  '/js/store.js',
  '/js/data.js',
  '/js/ui.js',
  '/js/icons.js',
  '/js/utils.js',
  '/js/dom.js',
  '/js/audio.js',
  '/js/player.js',
  '/js/queue.js',
  '/js/mediasession.js',
  '/js/keyboard.js',
  '/js/shortcuts.js',
  '/js/pwa.js',
  '/js/home.js',
  '/js/search.js',
  '/js/koleksi.js',
  '/js/profile.js',
  '/js/setting.js',
  '/js/settings.js',
  '/js/fullscreen.js',
  '/js/toast.js',
  '/js/lyrics.js'
];

/* -------------------------------------------------------------------------- */
/* Helper                                                                     */
/* -------------------------------------------------------------------------- */

function isCacheableResponse(response) {
  return Boolean(
    response &&
      response.status === 200 &&
      response.type === 'basic' &&
      !response.redirected
  );
}

/**
 * Cegah response HTML tersimpan untuk request aset non-HTML
 * (mis. rewrite Vercel yang keliru mengembalikan index.html untuk .js).
 */
function hasValidContentType(request, response) {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const url = new URL(request.url);
  const path = url.pathname.toLowerCase();

  const expectsHtml =
    request.mode === 'navigate' ||
    path.endsWith('.html') ||
    path === '/' ||
    path === '/index.html';

  if (expectsHtml) {
    return contentType.includes('text/html');
  }

  if (path.endsWith('.js') || request.destination === 'script') {
    return (
      contentType.includes('javascript') ||
      contentType.includes('ecmascript') ||
      contentType.includes('text/plain')
    );
  }

  if (path.endsWith('.css') || request.destination === 'style') {
    return contentType.includes('text/css');
  }

  if (path.endsWith('.json') || request.destination === 'manifest') {
    return (
      contentType.includes('application/json') ||
      contentType.includes('application/manifest+json')
    );
  }

  if (path.endsWith('.svg') || request.destination === 'image') {
    return (
      contentType.startsWith('image/') ||
      contentType.includes('svg') ||
      contentType.includes('icon')
    );
  }

  return true;
}

async function safeCachePut(cache, requestOrUrl, response) {
  try {
    if (!isCacheableResponse(response)) return;
    if (!hasValidContentType(
      typeof requestOrUrl === 'string'
        ? new Request(requestOrUrl)
        : requestOrUrl,
      response
    )) {
      console.warn('[SW] Tolak cache (content-type tidak cocok):', requestOrUrl);
      return;
    }
    await cache.put(requestOrUrl, response.clone());
  } catch (err) {
    console.warn('[SW] Gagal cache:', requestOrUrl, err?.message || err);
  }
}

async function precacheAll() {
  const cache = await caches.open(CACHE_NAME);

  await Promise.allSettled(
    PRECACHE_URLS.map(async (url) => {
      try {
        const req = new Request(url, { cache: 'reload' });
        const res = await fetch(req);
        if (!isCacheableResponse(res)) {
          console.warn(`[SW] Skip precache (status ${res?.status}): ${url}`);
          return;
        }
        if (!hasValidContentType(req, res)) {
          console.warn(`[SW] Skip precache (content-type): ${url}`);
          return;
        }
        await cache.put(url, res.clone());
      } catch (err) {
        console.warn(`[SW] Gagal precache: ${url}`, err?.message || err);
      }
    })
  );

  // Pastikan /index.html selalu ada sebagai fallback navigasi bila root berhasil
  try {
    const rootCached = await cache.match('/index.html');
    if (!rootCached) {
      const rootRes = await cache.match('/');
      if (rootRes) {
        await cache.put('/index.html', rootRes.clone());
      }
    }
  } catch (_err) {
    // ignore
  }
}

function offlineFallbackResponse() {
  const html = `<!DOCTYPE html>
<html lang="id" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Aura Music — Offline</title>
  <style>
    html,body{margin:0;height:100%;background:#09090B;color:#FAFAFA;
      font-family:Inter,system-ui,sans-serif;display:grid;place-items:center}
    .box{max-width:340px;padding:24px;text-align:center}
    h1{font-size:18px;margin:0 0 8px}
    p{font-size:14px;color:#A1A1AA;line-height:1.5;margin:0 0 16px}
    button{background:#FAFAFA;color:#09090B;border:0;border-radius:10px;
      padding:10px 16px;font-weight:600;cursor:pointer}
  </style>
</head>
<body>
  <div class="box">
    <h1>Aura Music sedang offline</h1>
    <p>Koneksi internet tidak tersedia dan halaman belum tersimpan di cache. Periksa jaringan lalu coba lagi.</p>
    <button onclick="location.reload()">Coba Lagi</button>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 503,
    statusText: 'Offline',
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Lifecycle                                                                  */
/* -------------------------------------------------------------------------- */

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheAll()
      .catch((err) => console.warn('[SW] precacheAll error:', err))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => {
            console.log('[SW] Hapus cache lama:', key);
            return caches.delete(key);
          })
      );
      await self.clients.claim();
    })()
  );
});

/* -------------------------------------------------------------------------- */
/* Fetch                                                                      */
/* -------------------------------------------------------------------------- */

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Hanya GET
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (_err) {
    return;
  }

  // Hanya http/https
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Jangan intersep service worker itu sendiri
  if (url.pathname === '/service-worker.js') return;

  // Jangan cache audio streaming / Range request
  if (request.headers.has('range')) return;

  // Jangan intersep API eksternal/internal yang dinamis
  if (url.pathname.startsWith('/api/')) return;

  const sameOrigin = url.origin === self.location.origin;

  // Cross-origin (Google Fonts, Lucide CDN, audio API, dll): biarkan browser handle
  if (!sameOrigin) return;

  /* ----------------------- Navigasi (HTML halaman) ---------------------- */
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request, { cache: 'no-cache' });

          if (isCacheableResponse(networkRes) && hasValidContentType(request, networkRes)) {
            const cache = await caches.open(CACHE_NAME);
            await safeCachePut(cache, '/index.html', networkRes);
          }
          return networkRes;
        } catch (_err) {
          const cache = await caches.open(CACHE_NAME);
          const cached =
            (await cache.match('/index.html')) ||
            (await cache.match('/'));
          return cached || offlineFallbackResponse();
        }
      })()
    );
    return;
  }

  /* ------------------- Aset statis same-origin -------------------------- */
  const path = url.pathname.toLowerCase();
  const isCodeOrShell =
    path.startsWith('/js/') ||
    path.startsWith('/styles/') ||
    path.startsWith('/html/') ||
    path.startsWith('/provider/') ||
    path.endsWith('.js') ||
    path.endsWith('.css') ||
    path.endsWith('.html') ||
    request.destination === 'script' ||
    request.destination === 'style';

  // Kode & shell: Network-First (hindari mismatch modul / stale cache)
  if (isCodeOrShell) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const networkRes = await fetch(request, { cache: 'no-cache' });

          if (isCacheableResponse(networkRes) && hasValidContentType(request, networkRes)) {
            await safeCachePut(cache, request, networkRes);
          }
          // Jika network merespons 404/non-ok, kembalikan apa adanya agar error terlihat,
          // tetapi jika ada cache valid dan network error jaringan, fallback dilakukan di catch.
          if (networkRes && networkRes.ok) {
            return networkRes;
          }

          const cachedFallback = await cache.match(request);
          return cachedFallback || networkRes;
        } catch (_err) {
          const cached = await cache.match(request);
          if (cached) return cached;

          if (request.destination === 'script') {
            return new Response('/* offline: script tidak tersedia */', {
              status: 503,
              headers: { 'Content-Type': 'application/javascript; charset=utf-8' }
            });
          }
          if (request.destination === 'style') {
            return new Response('/* offline: style tidak tersedia */', {
              status: 503,
              headers: { 'Content-Type': 'text/css; charset=utf-8' }
            });
          }
          return new Response('Offline', { status: 503 });
        }
      })()
    );
    return;
  }

  // Aset gambar/ikon/manifest/robots: Cache-First + revalidate background
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      const networkPromise = fetch(request)
        .then(async (networkRes) => {
          if (isCacheableResponse(networkRes) && hasValidContentType(request, networkRes)) {
            await safeCachePut(cache, request, networkRes);
          }
          return networkRes;
        })
        .catch(() => null);

      return cached || (await networkPromise) || new Response('Offline', { status: 503 });
    })()
  );
});

/* -------------------------------------------------------------------------- */
/* Message API (untuk debug / update manual dari halaman)                     */
/* -------------------------------------------------------------------------- */

self.addEventListener('message', (event) => {
  const data = event.data || {};

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'GET_VERSION') {
    event.source?.postMessage?.({ type: 'SW_VERSION', version: SW_VERSION });
    return;
  }

  if (data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => {
          event.source?.postMessage?.({ type: 'CACHES_CLEARED' });
        })
    );
  }
});