// js/profile.js
import { getState, setState } from './state.js';
import { set } from './storage.js';
import { showToast } from './toast.js';
import {
  qs,
  qsa,
  escapeHTML,
  formatTime,
  getFallbackArtwork,
  hydrateImageFallbacks
} from './utils.js';
import {
  DEFAULT_TRACKS,
  CANONICAL_STATS,
  CANONICAL_PLAYLISTS,
  DEFAULT_PROFILE
} from './config.js';

export function renderProfile() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const state = getState();
  const profile = state.profile || DEFAULT_PROFILE;

  const likesCount =
    state.likes.length > 0 ? state.likes.length : CANONICAL_STATS.likes;
  const playlistsCount =
    state.playlists.length > 0
      ? state.playlists.length
      : CANONICAL_STATS.playlists;
  const totalMinutes = (() => {
    if (state.history.length > 0) {
      const secs = state.history.reduce(
        (acc, t) => acc + (Number(t.duration) || 0),
        0
      );
      const mins = Math.round(secs / 60);
      return Math.max(mins, CANONICAL_STATS.minutes);
    }
    return CANONICAL_STATS.minutes;
  })();

  const topTracks = (() => {
    if (state.history.length >= 2) {
      return state.history.slice(0, 4).map((t, idx) => ({
        ...t,
        plays: [48, 36, 30, 22][idx] || 12
      }));
    }
    return DEFAULT_TRACKS.slice(0, 4).map((t, idx) => ({
      ...t,
      plays: [48, 36, 30, 22][idx]
    }));
  })();

  const publicPlaylists = (() => {
    const src =
      state.playlists.length > 0 ? state.playlists : CANONICAL_PLAYLISTS;
    return src.slice(0, 3);
  })();

  viewRoot.innerHTML = `
    <div class="profile-view">
      <div class="profile-topbar">
        <h1 class="view-heading">Profile</h1>
        <button type="button" class="btn-pill btn-pill--outline" id="btn-edit-profile">
          <i data-lucide="user-pen"></i>
          <span>Edit Profil</span>
        </button>
      </div>

      <div class="profile-hero-card">
        <div class="ph-left">
          <div class="ph-avatar-wrap">
            <img class="ph-avatar" src="${getFallbackArtwork()}" alt="${escapeHTML(profile.name)}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
          </div>
          <div class="ph-info">
            <span class="badge-hires">&#8226; HIGH-RES LISTENER</span>
            <div class="ph-name">${escapeHTML(profile.name)}</div>
            <p class="ph-bio">${escapeHTML(profile.bio)}</p>
          </div>
        </div>
        <div class="ph-stats">
          <div class="ph-stat">
            <strong>${likesCount}</strong>
            <span>Lagu Disukai</span>
          </div>
          <div class="ph-stat">
            <strong>${playlistsCount}</strong>
            <span>Playlist</span>
          </div>
          <div class="ph-stat">
            <strong>${totalMinutes.toLocaleString('id-ID')}</strong>
            <span>Menit</span>
          </div>
        </div>
      </div>

      <div class="profile-section">
        <div class="section-row">
          <h2>Top Tracks Minggu Ini</h2>
        </div>
        <div class="top-tracks-grid">
          ${topTracks
            .map(
              (t) => `
            <div class="top-track-card" data-track-id="${escapeHTML(t.id)}">
              <img class="tt-art" src="${t.artwork || getFallbackArtwork()}" alt="${escapeHTML(t.title)}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
              <div class="tt-title">${escapeHTML(t.title)}</div>
              <div class="tt-artist">${escapeHTML(t.artist)}</div>
              <span class="tt-plays">&#9654; ${t.plays}x diputar</span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="profile-section">
        <div class="section-row">
          <h2>Playlist Publik</h2>
        </div>
        <div class="public-playlist-list">
          ${publicPlaylists
            .map(
              (pl) => `
            <div class="pub-pl-row" data-playlist-id="${escapeHTML(pl.id)}">
              <img class="pub-pl-art" src="${getFallbackArtwork()}" alt="${escapeHTML(pl.name)}">
              <div class="pub-pl-meta">
                <div class="pub-pl-title">${escapeHTML(pl.name)}</div>
                <div class="pub-pl-sub">${(pl.tracks || []).length || 12} lagu &bull; ${pl.isPublic === false ? 'Pribadi' : 'Publik'}</div>
              </div>
              <button type="button" class="icon-btn">
                <i data-lucide="play"></i>
              </button>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;

  hydrateImageFallbacks(viewRoot);

  qs('#btn-edit-profile', viewRoot)?.addEventListener('click', () => {
    const modalRoot = qs('#modal-root');
    if (!modalRoot) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h3>Edit Profil</h3>
            <button type="button" class="modal-close" data-close-modal>&times;</button>
          </div>
          <div class="modal-body">
            <label class="modal-label">Nama</label>
            <input type="text" id="edit-profile-name" class="modal-input" value="${escapeHTML(profile.name)}" maxlength="40" />
            <label class="modal-label">Bio</label>
            <textarea id="edit-profile-bio" class="modal-input" rows="3" maxlength="160">${escapeHTML(profile.bio)}</textarea>
            <div class="modal-actions">
              <button type="button" class="btn-ghost" data-close-modal>Batal</button>
              <button type="button" class="btn-primary" id="save-profile-btn">Simpan</button>
            </div>
          </div>
        </div>
      </div>
    `;
    modalRoot.classList.add('is-open');

    const close = () => {
      modalRoot.classList.remove('is-open');
      modalRoot.innerHTML = '';
    };
    qsa('[data-close-modal]', modalRoot).forEach((b) => b.addEventListener('click', close));
    qs('#save-profile-btn', modalRoot)?.addEventListener('click', () => {
      const name = qs('#edit-profile-name', modalRoot)?.value.trim() || profile.name;
      const bio = qs('#edit-profile-bio', modalRoot)?.value.trim() || profile.bio;
      const next = { name, bio };
      setState({ profile: next });
      set('profile', next);
      showToast('Profil diperbarui', { type: 'success' });
      close();
      renderProfile();
    });
  });

  viewRoot.addEventListener('click', async (ev) => {
    const card = ev.target.closest('.top-track-card');
    if (card) {
      const id = card.getAttribute('data-track-id');
      const track = topTracks.find((t) => t.id === id) || topTracks[0];
      if (track) {
        const playerMod = await import('./player.js');
        playerMod.playTrack(track, { context: 'PROFILE TOP TRACK' });
      }
    }
  });

  if (window.lucide?.createIcons) {
    window.lucide.createIcons();
  }
}

export function initProfile() {
  // Placeholder init hook; render dipanggil oleh router
}