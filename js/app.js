// js/app.js
import {
  DEFAULT_TRACKS,
  DEFAULT_SETTINGS,
  DEFAULT_PROFILE,
  CANONICAL_PLAYLISTS,
  CANONICAL_STATS
} from './config.js';
import { get as storageGet, set as storageSet } from './storage.js';
import { getState, setState } from './state.js';
import * as ui from './ui.js';
import * as player from './player.js';
import * as router from './router.js';
import * as mediasession from './mediasession.js';

/**
 * Memuat modul opsional dari daftar kandidat nama file.
 * Mencegah layar hitam jika salah satu file opsional tidak ada / beda nama.
 */
async function importFirst(candidates) {
  for (const path of candidates) {
    try {
      const mod = await import(path);
      if (mod) return mod;
    } catch (err) {
      console.warn(`[Aura] Modul opsional tidak ditemukan: ${path}`, err?.message || err);
    }
  }
  return null;
}

function seedCanonicalStorageIfEmpty() {
  const existingLikes = storageGet('likes', null);
  if (!Array.isArray(existingLikes)) {
    storageSet('likes', []);
  }

  const existingPlaylists = storageGet('playlists', null);
  if (!Array.isArray(existingPlaylists)) {
    storageSet('playlists', CANONICAL_PLAYLISTS || []);
    setState({ playlists: CANONICAL_PLAYLISTS || [] });
  }

  const existingSettings = storageGet('settings', null);
  if (!existingSettings) {
    storageSet('settings', DEFAULT_SETTINGS || {});
  }

  const existingProfile = storageGet('profile', null);
  if (!existingProfile) {
    storageSet('profile', DEFAULT_PROFILE || {});
  }

  const existingSearchHistory = storageGet('search-history', null);
  if (!Array.isArray(existingSearchHistory)) {
    const seeded = [DEFAULT_TRACKS?.[0], DEFAULT_TRACKS?.[1]].filter(Boolean);
    storageSet('search-history', seeded);
    setState({ searchHistory: seeded });
  }

  const state = getState() || {};

  // Pastikan currentTrack & volume memiliki fallback valid
  const currentTrack = state.currentTrack || DEFAULT_TRACKS?.[0] || null;
  const volume =
    typeof state.volume === 'number'
      ? state.volume
      : Number(DEFAULT_SETTINGS?.volume ?? 0.8);

  if (currentTrack && state.currentTrack !== currentTrack) {
    setState({ currentTrack });
  }
  if (typeof state.volume !== 'number') {
    setState({ volume });
  }

  if (!Array.isArray(state.likes) || state.likes.length === 0) {
    setState({ _canonicalSeed: CANONICAL_STATS || {} });
  }
}

export async function initApp() {
  // 1. Seed storage lebih dulu agar state selalu valid
  seedCanonicalStorageIfEmpty();

  // 2. Render kerangka UI (sidebar, topbar, bottom nav, dll.)
  await ui.hydrateShell();

  const state = getState() || {};

  // 3. Muat modul opsional secara aman
  const settingsMod = await importFirst(['./setting.js', './settings.js']);
  const shortcutsMod = await importFirst(['./shortcuts.js', './keyboard.js']);
  const lyricsMod = await importFirst(['./lyrics.js']);

  // 4. Inisialisasi player (dengan optional chaining agar aman)
  if (typeof player.setVolume === 'function') {
    player.setVolume(typeof state.volume === 'number' ? state.volume : 0.8);
  }
  player.bindControls?.();
  player.startProgressTimer?.();

  // 5. Terapkan pengaturan sebelum router merender view
  settingsMod?.applySettings?.();

  // 6. Inisialisasi router
  router.initRouter?.();

  // 7. Render lirik awal
  const track = getState()?.currentTrack || state.currentTrack || DEFAULT_TRACKS?.[0] || null;
  const currentTime = Number(getState()?.currentTime) || 0;
  lyricsMod?.refreshLyricsDOM?.(track, currentTime);

  // 8. Media Session API
  if (typeof mediasession.initMediaSession === 'function') {
    const ok = mediasession.initMediaSession();
    if (ok) {
      mediasession.updateMetadata?.(track);
      mediasession.updatePlaybackState?.(false);
      mediasession.bindActions?.({
        play: () => player.togglePlay?.(),
        pause: () => player.togglePlay?.(),
        next: () => player.next?.(),
        prev: () => player.prev?.(),
        seek: (t) => player.seek?.(t),
        currentTime: () => getState()?.currentTime ?? 0
      });
    }
  }

  // 9. Keyboard shortcuts
  shortcutsMod?.initShortcuts?.();

  // 10. Sinkronisasi UI & ikon Lucide
  player.syncUI?.();

  if (window.lucide?.createIcons) {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}