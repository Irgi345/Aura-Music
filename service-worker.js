/* service-worker.js — Aura Music PWA Service Worker (v6) */

const SW_VERSION = '6.0.0';
const CACHE_PREFIX = 'aura-music-';
const CACHE_NAME = `${CACHE_PREFIX}v6`;

/**
 * Precache daftar aset.
 * File yang 404 / content-type salah akan dilewati (tidak menggagalkan install).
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

  // JS core + fitur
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
  '/js/audio-engine.js',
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
  '/js/fullscreen.js',
  '/js/toast.js',
  '/js/lyrics.js'
];

/* -------------------------------------------------------------------------- */
/* Helper                                                                     */
/* -------------------------------------------------------------------------- */

function toUrl(input) {
  try {
    if (input instanceof Request) return new URL(input.url);
    return new URL(String(input), self.location.origin);
  } catch (_err) {
    return null;
  }
}

function toRequest(input) {
  if (input instanceof Request) return input;
  const url = toUrl(input);
  if (!url) return null;
  return new Request(url.href, {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'reload'
  });
}

function expectedKind(request) {
  if (!request) return 'other';
  const url = toUrl(request);
  const path = (url?.pathname || '').toLowerCase();
  const dest = request.destination || '';

  if (
    request.mode === 'navigate' ||
    path === '/' ||
    path === '/index.html' ||
    path.endsWith('.html') ||
    dest === 'document'
  ) {
    return 'html';
  }
  if (dest === 'script' || path.endsWith('.js') || path.endsWith('.mjs')) {
    return 'js';
  }
  if (dest === 'style' || path.endsWith('.css')) {
    return 'css';
  }
  if (
    dest === 'manifest' ||
    path.endsWith('.json') ||
    path.endsWith('.webmanifest')
  ) {
    return 'json';
  }
  if (
    dest === 'image' ||
    /\.(svg|png|jpe?g|webp|gif|ico|bmp|avif)$/.test(path)
  ) {
    return 'image';
  }
  if (
    dest === 'font' ||
    /\.(woff2?|ttf|otf|eot)$/.test(path)
  ) {
    return 'font';
  }
  if (path.endsWith('.txt') || path.endsWith('.xml')) {
    return 'text';
  }
  return 'other';
}

function validateContentType(request, response) {
  if (!response) return false;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  const kind = expectedKind(request);

  switch (kind) {
    case 'html':
      return ct.includes('text/html');
    case 'js':
      return (
        ct.includes('javascript') ||
        ct.includes('ecmascript') ||
        ct.includes('text/plain')
      );
    case 'css':
      return ct.includes('text/css');
    case 'json':
      return ct.includes('json') || ct.includes('manifest+json');
    case 'image':
      return (
        ct.startsWith('image/') ||
        ct.includes('svg') ||
        ct.includes('icon')
      );
    case 'font':
      return (
        ct.startsWith('font/') ||
        ct.includes('woff') ||
        ct.includes('opentype') ||
        ct.includes('truetype')
      );
    case 'text':
      return ct.includes('text/plain') || ct.includes('xml');
    default:
      // Jangan pernah menganggap HTML sebagai aset non-HTML
      return !ct.includes('text/html');
  }
}

function isCacheableResponse(response, request) {
  return Boolean(
    response &&
      response.status === 200 &&
      (response.type === 'basic' || response.type === 'default') &&
      !response.redirected &&
      validateContentType(request, response)
  );
}

async function fetchWithTimeout(input, init = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function safeCachePut(cache, input, response) {
  try {
    const req = toRequest(input);
    if (!req) return false;
    if (!isCacheableResponse(response, req)) {
      console.warn(
        '[SW] Tolak cache:',
        req.url,
        'status=',
        response?.status,
        'ct=',
        response?.headers?.get?.('content-type')
      );
      return false;
    }
    await cache.put(req, response.clone());
    return true;
  } catch (err) {
    console.warn('[SW] safeCachePut gagal:', err?.message || err);
    return false;
  }
}

async function matchCache(cache, request) {
  try {
    const exact = await cache.match(request);
    if (exact) return exact;
    const ignoreSearch = await cache.match(request, { ignoreSearch: true });
    if (ignoreSearch) return ignoreSearch;
  } catch (_err) {
    // ignore
  }
  return undefined;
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

function errorResponseFor(request, status = 503) {
  const kind = expectedKind(request);
  if (kind === 'js') {
    return new Response('/* Aura SW: asset JS tidak tersedia */', {
      status,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  }
  if (kind === 'css') {
    return new Response('/* Aura SW: asset CSS tidak tersedia */', {
      status,
      headers: {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  }
  if (kind === 'json') {
    return new Response('{}', {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  }
  if (kind === 'html') {
    return offlineFallbackResponse();
  }
  return new Response('Offline', {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Precache                                                                   */
/* -------------------------------------------------------------------------- */

async function precacheAll() {
  const cache = await caches.open(CACHE_NAME);
  const uniqueUrls = Array.from(new Set(PRECACHE_URLS));

  await Promise.allSettled(
    uniqueUrls.map(async (path) => {
      const url = toUrl(path);
      if (!url) return;

      const req = new Request(url.href, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'reload'
      });

      try {
        const res = await fetchWithTimeout(
          req,
          { cache: 'reload', credentials: 'same-origin' },
          10000
        );

        if (!isCacheableResponse(res, req)) {
          console.warn(
            `[SW] Skip precache ${path} (status=${res?.status}, ct=${res?.headers.get('content-type')})`
          );
          return;
        }

        await cache.put(req, res.clone());
      } catch (err) {
        console.warn(`[SW] Gagal precache ${path}:`, err?.message || err);
      }
    })
  );

  // Pastikan /index.html selalu ada sebagai fallback navigasi
  try {
    const hasIndex = await cache.match('/index.html');
    if (!hasIndex) {
      const idxUrl = toUrl('/index.html');
      if (idxUrl) {
        const req = new Request(idxUrl.href, {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'reload'
        });
        const res = await fetchWithTimeout(
          req,
          { cache: 'reload', credentials: 'same-origin' },
          10000
        );
        if (isCacheableResponse(res, req)) {
          await cache.put(req, res.clone());
        }
      }
    }
  } catch (_err) {
    // ignore
  }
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
      // Hapus SEMUA cache lama (v1–v5 dan lainnya)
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

      // Beri tahu client yang terbuka agar bisa reload/update UI
      try {
        const clients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true
        });
        for (const client of clients) {
          client.postMessage({
            type: 'SW_ACTIVATED',
            version: SW_VERSION,
            cache: CACHE_NAME
          });
        }
      } catch (_err) {
        // ignore
      }
    })()
  );
});

/* -------------------------------------------------------------------------- */
/* Fetch                                                                      */
/* -------------------------------------------------------------------------- */

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (!request || request.method !== 'GET') return;

  const url = toUrl(request);
  if (!url) return;

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Jangan intersep service worker itu sendiri
  if (url.pathname === '/service-worker.js') return;

  // Jangan intersep audio/video streaming & Range request
  if (request.headers.has('range')) return;
  if (request.destination === 'audio' || request.destination === 'video') return;

  // Jangan intersep API dinamis
  if (url.pathname.startsWith('/api/')) return;

  const sameOrigin = url.origin === self.location.origin;

  // Cross-origin (Google Fonts, Lucide CDN, provider audio): biarkan browser
  if (!sameOrigin) return;

  /* ----------------------- Navigasi HTML ----------------------- */
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const networkRes = await fetchWithTimeout(
            request,
            { cache: 'no-store', credentials: 'same-origin' },
            12000
          );

          if (
            networkRes &&
            networkRes.ok &&
            validateContentType(request, networkRes)
          ) {
            await safeCachePut(cache, '/index.html', networkRes);
            return networkRes;
          }

          const cached =
            (await cache.match('/index.html')) ||
            (await cache.match('/'));
          if (cached) return cached;

          if (networkRes && !networkRes.ok) return networkRes;
          return offlineFallbackResponse();
        } catch (_err) {
          const cached =
            (await cache.match('/index.html')) ||
            (await cache.match('/'));
          return cached || offlineFallbackResponse();
        }
      })()
    );
    return;
  }

  /* ----------------------- Aset kode & shell ----------------------- */
  const path = url.pathname.toLowerCase();
  const kind = expectedKind(request);

  const isCodeOrShell =
    kind === 'js' ||
    kind === 'css' ||
    kind === 'html' ||
    path.startsWith('/js/') ||
    path.startsWith('/styles/') ||
    path.startsWith('/html/') ||
    path.startsWith('/provider/') ||
    request.destination === 'script' ||
    request.destination === 'style';

  if (isCodeOrShell) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const networkRes = await fetchWithTimeout(
            request,
            { cache: 'no-store', credentials: 'same-origin' },
            12000
          );

          // 1) Network valid & content-type cocok -> cache & return
          if (isCacheableResponse(networkRes, request)) {
            await safeCachePut(cache, request, networkRes);
            return networkRes;
          }

          // 2) Network tidak valid -> coba cache valid
          const cached = await matchCache(cache, request);
          if (cached) return cached;

          // 3) 404/410 asli: kembalikan apa adanya agar error terlihat
          if (
            networkRes &&
            (networkRes.status === 404 || networkRes.status === 410)
          ) {
            return networkRes;
          }

          // 4) 200 OK tetapi content-type salah (mis. HTML untuk .js)
          if (networkRes && networkRes.ok) {
            console.warn(
              '[SW] Tolak response MIME mismatch untuk',
              url.pathname,
              networkRes.headers.get('content-type')
            );
            return errorResponseFor(request, 404);
          }

          // 5) Status lain (5xx dll)
          return errorResponseFor(request, networkRes?.status || 503);
        } catch (_err) {
          const cached = await matchCache(cache, request);
          if (cached) return cached;
          return errorResponseFor(request, 503);
        }
      })()
    );
    return;
  }

  /* ----------------------- Aset gambar/font/manifest ----------------------- */
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await matchCache(cache, request);

      const networkPromise = fetchWithTimeout(
        request,
        { cache: 'no-cache', credentials: 'same-origin' },
        12000
      )
        .then(async (networkRes) => {
          if (isCacheableResponse(networkRes, request)) {
            await safeCachePut(cache, request, networkRes);
          }
          return networkRes;
        })
        .catch(() => null);

      if (cached) return cached;

      const networkRes = await networkPromise;
      if (
        networkRes &&
        networkRes.ok &&
        validateContentType(request, networkRes)
      ) {
        return networkRes;
      }

      return errorResponseFor(request, networkRes?.status || 503);
    })()
  );
});

/* -------------------------------------------------------------------------- */
/* Message API                                                                */
/* -------------------------------------------------------------------------- */

self.addEventListener('message', (event) => {
  const data = event.data || {};

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'GET_VERSION') {
    event.source?.postMessage?.({
      type: 'SW_VERSION',
      version: SW_VERSION,
      cache: CACHE_NAME
    });
    return;
  }

  if (data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => {
          event.source?.postMessage?.({ type: 'CACHES_CLEARED' });
        })
    );
    return;
  }

  if (data.type === 'UNREGISTER') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.registration.unregister())
        .then(() => {
          event.source?.postMessage?.({ type: 'UNREGISTERED' });
        })
    );
  }
});