// js/library.js
import { getState, setState } from './state.js';
import { set, get } from './storage.js';
import { showToast } from './toast.js';
import {
  qs,
  qsa,
  uid,
  formatTime,
  formatTotalDuration,
  escapeHTML,
  getFallbackArtwork,
  attachImageFallback,
  hydrateImageFallbacks
} from './utils.js';
import {
  DEFAULT_TRACKS,
  CANONICAL_PLAYLISTS,
  CANONICAL_STATS
} from './config.js';

export function isLiked(trackId) {
  const { likes } = getState();
  return likes.some((l) => l.id === trackId);
}

export function toggleLike(track) {
  if (!track) return false;
  const state = getState();
  const exists = state.likes.some((l) => l.id === track.id);
  let nextLikes;
  if (exists) {
    nextLikes = state.likes.filter((l) => l.id !== track.id);
    showToast('Dihapus dari Koleksi', { type: 'info' });
  } else {
    nextLikes = [track, ...state.likes];
    showToast('Ditambahkan ke Koleksi Kamu', { type: 'success' });
  }
  setState({ likes: nextLikes });
  set('likes', nextLikes);
  return !exists;
}

export function createPlaylist(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const state = getState();
  const pl = {
    id: uid('pl'),
    name: clean,
    tracks: [],
    isPublic: false,
    createdAt: Date.now()
  };
  const next = [pl, ...state.playlists];
  setState({ playlists: next });
  set('playlists', next);
  showToast(`Playlist "${clean}" dibuat`, { type: 'success' });
  return pl;
}

export function deletePlaylist(id) {
  const state = getState();
  const next = state.playlists.filter((p) => p.id !== id);
  setState({ playlists: next });
  set('playlists', next);
  showToast('Playlist dihapus', { type: 'info' });
}

export function addToPlaylist(plId, track) {
  if (!plId || !track) return;
  const state = getState();
  const next = state.playlists.map((p) => {
    if (p.id !== plId) return p;
    const exists = p.tracks.some((t) => (typeof t === 'string' ? t === track.id : t.id === track.id));
    if (exists) return p;
    return { ...p, tracks: [...p.tracks, track.id] };
  });
  setState({ playlists: next });
  set('playlists', next);
  showToast('Ditambahkan ke playlist', { type: 'success' });
}

export function removeFromPlaylist(plId, trackId) {
  const state = getState();
  const next = state.playlists.map((p) => {
    if (p.id !== plId) return p;
    return {
      ...p,
      tracks: p.tracks.filter((t) => (typeof t === 'string' ? t !== trackId : t.id !== trackId))
    };
  });
  setState({ playlists: next });
  set('playlists', next);
}

export function pushHistory(track) {
  if (!track) return;
  const state = getState();
  const filtered = state.history.filter((h) => h.id !== track.id);
  const next = [track, ...filtered].slice(0, 100);
  setState({ history: next });
  set('history', next);
}

export function getRecent(n = 20) {
  return getState().history.slice(0, n);
}

function resolvePlaylistTracks(pl) {
  const all = DEFAULT_TRACKS;
  return (pl.tracks || [])
    .map((entry) => {
      if (typeof entry === 'string') {
        return all.find((t) => t.id === entry);
      }
      return entry;
    })
    .filter(Boolean);
}

function getLikedTracksWithCanonicalFallback() {
  const { likes } = getState();
  if (Array.isArray(likes) && likes.length > 0) {
    return likes;
  }
  // Seed tampilan awal kanonik 5+ item agar sesuai gambar
  return [...DEFAULT_TRACKS, ...DEFAULT_TRACKS.slice(0, 2)].slice(0, 5);
}

function getCanonicalOrActualPlaylists() {
  const { playlists } = getState();
  if (Array.isArray(playlists) && playlists.length > 0) {
    return playlists;
  }
  return CANONICAL_PLAYLISTS;
}

export function renderKoleksi() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const likedTracks = getLikedTracksWithCanonicalFallback();
  const totalSec =
    likedTracks.reduce((acc, t) => acc + (Number(t.duration) || 0), 0) ||
    CANONICAL_STATS.totalLikedDuration;

  const likeCount =
    getState().likes.length > 0
      ? getState().likes.length
      : CANONICAL_STATS.likes;

  viewRoot.innerHTML = `
    <div class="koleksi-view">
      <div class="koleksi-header">
        <div class="koleksi-title-row">
          <h1 class="view-heading">Koleksi Kamu</h1>
          <div class="koleksi-actions">
            <button type="button" class="icon-btn" aria-label="Cari koleksi">
              <i data-lucide="search"></i>
            </button>
            <button type="button" class="btn-pill btn-pill--outline" id="btn-create-playlist">
              <i data-lucide="plus"></i>
              <span>Buat</span>
            </button>
          </div>
        </div>

        <div class="pill-tabs" id="koleksi-tabs">
          <button type="button" class="pill-tab is-active" data-tab="liked">
            <span class="pill-dot"></span>Lagu Disukai
          </button>
          <button type="button" class="pill-tab" data-tab="playlists">Playlist Saya</button>
          <button type="button" class="pill-tab" data-tab="recent">Baru Diputar</button>
        </div>
      </div>

      <div class="koleksi-feature-card">
        <div class="kf-left">
          <div class="kf-icon-box">
            <i data-lucide="heart"></i>
          </div>
          <div>
            <div class="kf-title">Lagu Disukai</div>
            <div class="kf-sub">${likeCount} lagu &bull; Total ${formatTotalDuration(totalSec)}</div>
          </div>
        </div>
        <button type="button" class="kf-play-btn" id="koleksi-play-all" aria-label="Putar semua">
          <i data-lucide="play"></i>
        </button>
      </div>

      <div class="koleksi-list-header">
        <span>Daftar Lagu Tersimpan</span>
        <span class="koleksi-sort">
          <i data-lucide="arrow-down-wide-narrow"></i> Terbaru
        </span>
      </div>

      <div class="koleksi-table desktop-only" id="koleksi-desktop-list">
        <div class="kt-head">
          <span>#</span>
          <span>JUDUL &amp; ARTIS</span>
          <span>ALBUM</span>
          <span>SUMBER</span>
          <span>DURASI</span>
        </div>
        ${likedTracks
          .map((t, idx) => {
            const liked = true;
            return `
            <div class="kt-row" data-track-id="${escapeHTML(t.id)}" data-index="${idx}">
              <span class="kt-num">${String(idx + 1).padStart(2, '0')}</span>
              <div class="kt-main">
                <img class="kt-art" src="${t.artwork || getFallbackArtwork()}" alt="${escapeHTML(t.title)}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
                <div class="kt-meta">
                  <div class="kt-title">${escapeHTML(t.title)}</div>
                  <div class="kt-artist">${escapeHTML(t.artist)}</div>
                </div>
              </div>
              <span class="kt-album">${escapeHTML(t.album || '-')}</span>
              <span class="kt-source-badge">${escapeHTML(t.sourceLabel || 'AUDIUS')}</span>
              <div class="kt-right">
                <span>${formatTime(t.duration)}</span>
                <button type="button" class="icon-btn like-btn${liked ? ' is-liked' : ''}" data-like-id="${escapeHTML(t.id)}">
                  <i data-lucide="heart"></i>
                </button>
                <button type="button" class="icon-btn">
                  <i data-lucide="more-horizontal"></i>
                </button>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>

      <div class="koleksi-mobile-list mobile-only" id="koleksi-mobile-list">
        ${likedTracks
          .map(
            (t, idx) => `
          <div class="km-row" data-track-id="${escapeHTML(t.id)}" data-index="${idx}">
            <span class="km-num">${String(idx + 1).padStart(2, '0')}</span>
            <img class="km-art" src="${t.artwork || getFallbackArtwork()}" alt="${escapeHTML(t.title)}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
            <div class="km-meta">
              <div class="km-title">${escapeHTML(t.title)}</div>
              <div class="km-artist">${escapeHTML(t.artist)}</div>
              <span class="km-tag">${escapeHTML(t.sourceLabel || 'AUDIUS')}</span>
            </div>
            <span class="km-dur">${formatTime(t.duration)}</span>
            <button type="button" class="icon-btn like-btn is-liked" data-like-id="${escapeHTML(t.id)}">
              <i data-lucide="heart"></i>
            </button>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  hydrateImageFallbacks(viewRoot);

  const playFirst = async () => {
    const playerMod = await import('./player.js');
    if (likedTracks[0]) {
      playerMod.playTrack(likedTracks[0], {
        context: 'PLAYING FROM PLAYLIST',
        index: 0
      });
    }
  };

  qs('#koleksi-play-all', viewRoot)?.addEventListener('click', playFirst);

  qs('#btn-create-playlist', viewRoot)?.addEventListener('click', () => {
    const modalRoot = qs('#modal-root');
    if (!modalRoot) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h3>Buat Playlist Baru</h3>
            <button type="button" class="modal-close" data-close-modal>&times;</button>
          </div>
          <div class="modal-body">
            <input type="text" id="new-playlist-name" class="modal-input" placeholder="Nama playlist..." maxlength="60" />
            <div class="modal-actions">
              <button type="button" class="btn-ghost" data-close-modal>Batal</button>
              <button type="button" class="btn-primary" id="confirm-create-playlist">Buat</button>
            </div>
          </div>
        </div>
      </div>
    `;
    modalRoot.classList.add('is-open');
    qs('#new-playlist-name', modalRoot)?.focus();

    const close = () => {
      modalRoot.classList.remove('is-open');
      modalRoot.innerHTML = '';
    };
    qsa('[data-close-modal]', modalRoot).forEach((b) => b.addEventListener('click', close));
    qs('#confirm-create-playlist', modalRoot)?.addEventListener('click', () => {
      const val = qs('#new-playlist-name', modalRoot)?.value || '';
      if (val.trim()) {
        createPlaylist(val);
        close();
        renderKoleksi();
      }
    });
  });

  // Delegasi klik baris lagu
  const bindRowClicks = (container) => {
    if (!container) return;
    container.addEventListener('click', async (ev) => {
      const likeBtn = ev.target.closest('[data-like-id]');
      if (likeBtn) {
        ev.stopPropagation();
        const id = likeBtn.getAttribute('data-like-id');
        const t = DEFAULT_TRACKS.find((x) => x.id === id) || likedTracks[0];
        if (t) {
          toggleLike(t);
          const playerMod = await import('./player.js');
          playerMod.syncUI();
        }
        return;
      }
      const row = ev.target.closest('[data-index]');
      if (!row) return;
      const idx = Number(row.getAttribute('data-index'));
      const track = likedTracks[idx];
      if (track) {
        const playerMod = await import('./player.js');
        playerMod.playTrack(track, {
          context: 'PLAYING FROM PLAYLIST',
          index: idx
        });
      }
    });
  };

  bindRowClicks(qs('#koleksi-desktop-list', viewRoot));
  bindRowClicks(qs('#koleksi-mobile-list', viewRoot));

  // Tabs pill
  qs('#koleksi-tabs', viewRoot)?.addEventListener('click', (ev) => {
    const pill = ev.target.closest('.pill-tab');
    if (!pill) return;
    qsa('.pill-tab', viewRoot).forEach((p) => p.classList.remove('is-active'));
    pill.classList.add('is-active');
    const tab = pill.getAttribute('data-tab');
    if (tab === 'playlists') {
      const pls = getCanonicalOrActualPlaylists();
      const listEl = qs('#koleksi-mobile-list', viewRoot);
      if (listEl) {
        listEl.innerHTML = pls
          .map(
            (p) => `
          <div class="km-row playlist-row" data-playlist-id="${escapeHTML(p.id)}">
            <img class="km-art" src="${getFallbackArtwork()}" alt="${escapeHTML(p.name)}">
            <div class="km-meta">
              <div class="km-title">${escapeHTML(p.name)}</div>
              <div class="km-artist">${(p.tracks || []).length || 12} lagu &bull; ${p.isPublic ? 'Publik' : 'Pribadi'}</div>
            </div>
            <i data-lucide="play"></i>
          </div>
        `
          )
          .join('');
      }
    }
  });

  if (window.lucide?.createIcons) {
    window.lucide.createIcons();
  }
}