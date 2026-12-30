// js/ui.js
import {
  qs,
  qsa,
  escapeHTML,
  getFallbackArtwork,
  hydrateImageFallbacks
} from './utils.js';
import { getState, setState } from './state.js';
import { DEFAULT_TRACKS, ROUTE_TITLES } from './config.js';

const partialCache = new Map();

export async function loadPartial(path) {
  if (partialCache.has(path)) {
    return partialCache.get(path);
  }
  try {
    const res = await fetch(`./${path}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    partialCache.set(path, html);
    return html;
  } catch (_err) {
    return '';
  }
}

function buildDesktopBottomPlayerHTML() {
  return `
    <div class="bottom-player">
      <div class="bp-left">
        <img class="bp-artwork" src="${getFallbackArtwork()}" alt="Artwork" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
        <div class="bp-meta">
          <div class="bp-title">Midnight Echoes</div>
          <div class="bp-artist">Aura &amp; The Architects</div>
          <span class="bp-badge">AUDIUS</span>
        </div>
        <button type="button" class="icon-btn bp-like-btn" data-bp="like" aria-label="Suka">
          <i data-lucide="heart"></i>
        </button>
      </div>

      <div class="bp-center">
        <div class="bp-controls">
          <button type="button" class="icon-btn bp-shuffle-btn" data-bp="shuffle" aria-label="Acak">
            <i data-lucide="shuffle"></i>
          </button>
          <button type="button" class="icon-btn bp-prev-btn" data-bp="prev" aria-label="Sebelumnya">
            <i data-lucide="skip-back"></i>
          </button>
          <button type="button" class="bp-play-btn" data-bp="play" aria-label="Putar">
            <i data-lucide="pause"></i>
          </button>
          <button type="button" class="icon-btn bp-next-btn" data-bp="next" aria-label="Berikutnya">
            <i data-lucide="skip-forward"></i>
          </button>
          <button type="button" class="icon-btn bp-repeat-btn" data-bp="repeat" aria-label="Ulangi">
            <i data-lucide="repeat"></i>
          </button>
        </div>
        <div class="bp-seek-row">
          <span class="bp-current">02:14</span>
          <div class="bp-seek-track">
            <div class="bp-seek-buffer"></div>
            <div class="bp-seek-fill"></div>
          </div>
          <span class="bp-total">05:42</span>
        </div>
      </div>

      <div class="bp-right">
        <button type="button" class="icon-btn" aria-label="Lirik">
          <i data-lucide="mic-vocal"></i>
        </button>
        <button type="button" class="icon-btn" aria-label="Antrean">
          <i data-lucide="list-music"></i>
        </button>
        <button type="button" class="icon-btn" aria-label="Volume">
          <i data-lucide="volume-2"></i>
        </button>
        <input type="range" class="bp-volume-slider" min="0" max="100" value="80" aria-label="Volume" />
        <button type="button" class="icon-btn bp-fullscreen-btn" data-bp="fullscreen" aria-label="Layar penuh">
          <i data-lucide="maximize-2"></i>
        </button>
      </div>
    </div>
  `;
}

const FALLBACK_PARTIALS = {
  'html/sidebar.html': `
    <aside class="sidebar">
      <div class="sidebar-brand">AURA</div>
      <nav class="sidebar-nav">
        <button class="nav-item" data-route="home"><i data-lucide="home"></i><span>Home</span></button>
        <button class="nav-item" data-route="search"><i data-lucide="search"></i><span>Cari</span></button>
        <button class="nav-item" data-route="koleksi"><i data-lucide="library"></i><span>Koleksi Kamu</span></button>
        <button class="nav-item" data-route="profile"><i data-lucide="user"></i><span>Profile</span></button>
        <button class="nav-item" data-route="setting"><i data-lucide="settings"></i><span>Pengaturan</span></button>
      </nav>
    </aside>
  `,
  'html/bottom-nav.html': `
    <nav class="bottom-nav">
      <button class="bnav-item" data-route="home"><i data-lucide="home"></i><span>Home</span></button>
      <button class="bnav-item" data-route="search"><i data-lucide="search"></i><span>Cari</span></button>
      <button class="bnav-item" data-route="koleksi"><i data-lucide="library"></i><span>Koleksi Kamu</span></button>
      <button class="bnav-item" data-route="profile"><i data-lucide="user"></i><span>Profile</span></button>
      <button class="bnav-item" data-route="setting"><i data-lucide="settings"></i><span>Pengaturan</span></button>
    </nav>
  `,
  'html/mini-player.html': `
    <div class="mini-player">
      <img id="mini-artwork" class="mini-artwork" src="${getFallbackArtwork()}" alt="Cover" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
      <div class="mini-meta">
        <div id="mini-title" class="mini-title">Midnight Echoes</div>
        <div id="mini-artist" class="mini-artist">Aura &amp; The Architects</div>
      </div>
      <button id="mini-like-btn" class="icon-btn" aria-label="Suka"><i data-lucide="heart"></i></button>
      <button id="mini-play-btn" class="icon-btn" aria-label="Putar"><i data-lucide="pause"></i></button>
      <div class="mini-progress"><div id="mini-progress-fill" class="mini-progress-fill"></div></div>
    </div>
  `,
  'html/fullscreen-player.html': `
    <div class="fs-player">
      <header class="fs-header">
        <div class="fs-header-left">
          <button id="fs-collapse" class="icon-btn" aria-label="Tutup"><i data-lucide="chevron-down"></i></button>
          <button id="fs-back" class="icon-btn" aria-label="Kembali"><i data-lucide="chevron-left"></i></button>
          <button id="fs-forward" class="icon-btn" aria-label="Maju"><i data-lucide="chevron-right"></i></button>
          <span id="fs-source-label" class="fs-source-label">NOW PLAYING</span>
        </div>
        <div class="fs-header-right">
          <button id="fs-queue-btn" class="icon-btn" aria-label="Antrean"><i data-lucide="list-music"></i></button>
          <button id="fs-share-btn" class="icon-btn" aria-label="Bagikan"><i data-lucide="share"></i></button>
          <button id="fs-device-btn" class="icon-btn" aria-label="Perangkat"><i data-lucide="speaker"></i></button>
          <button id="fs-sleep-btn" class="icon-btn" aria-label="Timer tidur"><i data-lucide="moon"></i></button>
          <button id="fs-more-btn" class="icon-btn" aria-label="Lainnya"><i data-lucide="more-vertical"></i></button>
        </div>
      </header>

      <div class="fs-body">
        <div class="fs-art-col">
          <img id="fs-artwork" class="fs-artwork" src="${getFallbackArtwork()}" alt="Cover" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
          <div class="fs-info">
            <div class="fs-title-row">
              <h2 id="fs-title" class="fs-title">Midnight Echoes</h2>
              <button id="fs-like-btn" class="icon-btn" aria-label="Suka"><i data-lucide="heart"></i></button>
            </div>
            <div class="fs-artist-row">
              <span id="fs-artist" class="fs-artist">Aura &amp; The Architects</span>
              <span class="badge-provider">AUDIUS</span>
            </div>
          </div>
        </div>
        <div id="fs-lyrics-col" class="fs-lyrics-col">
          <div id="fs-lyrics-list" class="lyrics-list"></div>
        </div>
      </div>

      <div class="fs-seek-area">
        <div class="fs-seek-track" id="fs-seek-track">
          <div id="fs-seek-buffer" class="fs-seek-buffer"></div>
          <div id="fs-seek-fill" class="fs-seek-fill"></div>
          <div id="fs-seek-thumb" class="fs-seek-thumb"></div>
          <div id="fs-seek-tooltip" class="fs-seek-tooltip">00:00</div>
        </div>
        <div class="fs-times">
          <span id="fs-current">00:00</span>
          <span id="fs-total">05:42</span>
        </div>
      </div>

      <div class="fs-controls">
        <div class="fs-controls-left">
          <button id="fs-shuffle-btn" class="icon-btn" aria-label="Acak"><i data-lucide="shuffle"></i></button>
          <button id="fs-prev-btn" class="icon-btn" aria-label="Sebelumnya"><i data-lucide="skip-back"></i></button>
          <button id="fs-play-btn" class="fs-play-btn" aria-label="Putar"><i data-lucide="pause"></i></button>
          <button id="fs-next-btn" class="icon-btn" aria-label="Berikutnya"><i data-lucide="skip-forward"></i></button>
          <button id="fs-repeat-btn" class="icon-btn" aria-label="Ulangi"><i data-lucide="repeat"></i><span class="repeat-one">1</span></button>
        </div>
        <div class="fs-controls-right">
          <button id="fs-lyrics-toggle" class="icon-btn" aria-label="Lirik"><i data-lucide="mic-vocal"></i></button>
          <button id="fs-volume-btn" class="icon-btn" aria-label="Volume"><i data-lucide="volume-2"></i></button>
          <input id="fs-volume-slider" type="range" min="0" max="100" value="80" aria-label="Volume" />
        </div>
      </div>

      <div id="queue-drawer" class="queue-drawer">
        <div class="queue-header">
          <span>Antrean</span>
          <label class="autoplay-toggle">
            <input type="checkbox" id="queue-autoplay-toggle" checked />
            <span>Autoplay Similar</span>
          </label>
        </div>
        <div id="queue-list" class="queue-list"></div>
      </div>
    </div>
  `
};

export async function hydrateShell() {
  const sidebarRoot = qs('#sidebar-root');
  if (sidebarRoot) {
    const html =
      (await loadPartial('html/sidebar.html')) || FALLBACK_PARTIALS['html/sidebar.html'];
    sidebarRoot.innerHTML = html;
  }

  const bottomNavRoot = qs('#bottom-nav-root');
  if (bottomNavRoot) {
    const html =
      (await loadPartial('html/bottom-nav.html')) ||
      FALLBACK_PARTIALS['html/bottom-nav.html'];
    bottomNavRoot.innerHTML = html;
  }

  const miniRoot = qs('#mini-player-root');
  if (miniRoot) {
    const html =
      (await loadPartial('html/mini-player.html')) ||
      FALLBACK_PARTIALS['html/mini-player.html'];
    miniRoot.innerHTML = html;
  }

  const fsRoot = qs('#fullscreen-player-root');
  if (fsRoot) {
    const html =
      (await loadPartial('html/fullscreen-player.html')) ||
      FALLBACK_PARTIALS['html/fullscreen-player.html'];
    fsRoot.innerHTML = html;
  }

  const bpRoot = qs('#bottom-player-root');
  if (bpRoot && bpRoot.childElementCount === 0) {
    bpRoot.innerHTML = buildDesktopBottomPlayerHTML();
  }

  hydrateImageFallbacks(document);

  if (typeof window !== 'undefined' && window.lucide?.createIcons) {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}

export function bindHome() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  hydrateImageFallbacks(viewRoot);

  const playByTrackId = async (id, context = 'NOW PLAYING') => {
    const track = DEFAULT_TRACKS.find((t) => t.id === id) || DEFAULT_TRACKS[0];
    const playerMod = await import('./player.js');
    playerMod.playTrack(track, { context });
  };

  viewRoot.addEventListener('click', (ev) => {
    const quick = ev.target.closest('[data-quick-track], .quick-card, .featured-play, .trending-card, [data-track-id]');
    if (!quick) return;

    if (quick.classList.contains('featured-play') || quick.id === 'featured-play') {
      playByTrackId(DEFAULT_TRACKS[0].id, 'FEATURED LONG-FORM');
      return;
    }

    const id =
      quick.getAttribute('data-quick-track') ||
      quick.getAttribute('data-track-id');
    if (id) {
      playByTrackId(id);
    }
  });

  // Sync filter pills visual
  const filterPills = qsa('.pill-tab, .filter-pill, [data-home-filter]', viewRoot);
  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      filterPills.forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
    });
  });
}

export function updateActiveNav(route) {
  qsa('[data-route]').forEach((el) => {
    const isActive = el.getAttribute('data-route') === route;
    el.classList.toggle('nav-item--active', isActive);
    el.classList.toggle('is-active', isActive);
    el.classList.toggle('bnav-item--active', isActive);
  });
}

export function updateTopbarTitle(route) {
  const titleEl = qs('#topbar-title');
  if (titleEl) {
    titleEl.textContent = ROUTE_TITLES[route] || 'Selamat Malam';
  }
}

export async function renderRoute(route) {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const valid = ['home', 'search', 'koleksi', 'profile', 'setting'];
  const safeRoute = valid.includes(route) ? route : 'home';

  let html = await loadPartial(`html/${safeRoute}.html`);
  if (!html) {
    if (safeRoute === 'search') {
      html = `
        <div class="search-view">
          <h1 class="view-heading">Cari</h1>
          <div class="search-box">
            <input id="search-input" type="search" placeholder="Cari lagu, artis, atau trek 5+ menit..." />
            <button type="button" id="search-clear" class="icon-btn">&times;</button>
          </div>
          <div class="search-provider-pills">
            <button type="button" class="pill-tab is-active" data-provider="all">Semua</button>
            <button type="button" class="pill-tab" data-provider="audius">Audius</button>
            <button type="button" class="pill-tab" data-provider="archive-5plus">Archive 5+ Min</button>
            <button type="button" class="pill-tab" data-provider="soundfreely">SoundFreely</button>
          </div>
          <div id="search-recent" class="search-recent"></div>
          <div id="search-categories" class="search-categories"></div>
          <div id="search-results" class="search-results"></div>
        </div>
      `;
    } else {
      html = `<div class="view-fallback"><h1>${escapeHTML(
        ROUTE_TITLES[safeRoute] || 'Aura Music'
      )}</h1></div>`;
    }
  }

  viewRoot.innerHTML = html;
  hydrateImageFallbacks(viewRoot);

  if (safeRoute === 'home') {
    bindHome();
  } else if (safeRoute === 'search') {
    const mod = await import('./search.js');
    mod.bindSearch?.();
  } else if (safeRoute === 'koleksi') {
    const mod = await import('./library.js');
    mod.renderKoleksi?.();
  } else if (safeRoute === 'profile') {
    const mod = await import('./profile.js');
    mod.renderProfile?.();
  } else if (safeRoute === 'setting') {
    const mod = await import('./settings.js');
    mod.bindSettings?.();
  }

  updateActiveNav(safeRoute);
  updateTopbarTitle(safeRoute);

  if (window.lucide?.createIcons) {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}

export function openDrawer(node) {
  const root = qs('#drawer-root');
  if (!root || !node) return;
  root.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  backdrop.addEventListener('click', closeDrawer);
  const panel = document.createElement('div');
  panel.className = 'drawer-panel is-open';
  panel.appendChild(node);
  root.appendChild(backdrop);
  root.appendChild(panel);
  root.classList.add('is-open');
}

export function closeDrawer() {
  const root = qs('#drawer-root');
  if (!root) return;
  root.classList.remove('is-open');
  root.innerHTML = '';
}

export function openPopover(node, anchorRect = null) {
  const root = qs('#popover-root');
  if (!root || !node) return;
  root.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'popover-anchor-wrap';
  wrap.appendChild(node);
  root.appendChild(wrap);
  if (anchorRect) {
    wrap.style.position = 'fixed';
    wrap.style.top = `${anchorRect.bottom + 8}px`;
    wrap.style.left = `${Math.max(12, anchorRect.left)}px`;
  }
}

export function closePopover() {
  const root = qs('#popover-root');
  if (!root) return;
  root.innerHTML = '';
}

export function openModal(node) {
  const root = qs('#modal-root');
  if (!root || !node) return;
  root.innerHTML = '';
  root.appendChild(node);
  root.classList.add('is-open');
}

export function closeModal() {
  const root = qs('#modal-root');
  if (!root) return;
  root.classList.remove('is-open');
  root.innerHTML = '';
}

export async function updateMiniPlayerUI() {
  const playerMod = await import('./player.js');
  playerMod.updateMiniPlayerUI();
}

export async function updateBottomPlayerUI() {
  const playerMod = await import('./player.js');
  playerMod.updateBottomPlayerUI();
}

export async function updateFullscreenUI() {
  const playerMod = await import('./player.js');
  playerMod.updateFullscreenUI();
}