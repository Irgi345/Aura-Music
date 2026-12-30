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
import * as shortcuts from './shortcuts.js';
import * as settings from './settings.js';
import * as lyrics from './lyrics.js';

function seedCanonicalStorageIfEmpty() {
  const existingLikes = storageGet('likes', null);
  if (!Array.isArray(existingLikes)) {
    storageSet('likes', []);
  }

  const existingPlaylists = storageGet('playlists', null);
  if (!Array.isArray(existingPlaylists)) {
    storageSet('playlists', CANONICAL_PLAYLISTS);
    setState({ playlists: CANONICAL_PLAYLISTS });
  }

  const existingSettings = storageGet('settings', null);
  if (!existingSettings) {
    storageSet('settings', DEFAULT_SETTINGS);
  }

  const existingProfile = storageGet('profile', null);
  if (!existingProfile) {
    storageSet('profile', DEFAULT_PROFILE);
  }

  const existingSearchHistory = storageGet('search-history', null);
  if (!Array.isArray(existingSearchHistory)) {
    const seeded = [DEFAULT_TRACKS[0], DEFAULT_TRACKS[1]];
    storageSet('search-history', seeded);
    setState({ searchHistory: seeded });
  }

  // Pastikan statistik awal sesuai referensi kanonik saat storage kosong
  const state = getState();
  if (state.likes.length === 0) {
    // Biarkan likes kosong secara data agar toggleLike bekerja jujur,
    // namun UI profile & koleksi memakai fallback kanonik 24 / 5+ item.
    setState({ _canonicalSeed: CANONICAL_STATS });
  }
}

export async function initApp() {
  seedCanonicalStorageIfEmpty();

  await ui.hydrateShell();

  const state = getState();
  player.setVolume(state.volume);
  player.bindControls();
  player.startProgressTimer();

  settings.applySettings();
  router.initRouter();

  // Render lirik awal untuk default track Midnight Echoes
  lyrics.refreshLyricsDOM(state.currentTrack, state.currentTime);

  // MediaSession
  if (mediasession.initMediaSession()) {
    mediasession.updateMetadata(state.currentTrack);
    mediasession.updatePlaybackState(false);
    mediasession.bindActions({
      play: () => player.togglePlay(),
      pause: () => player.togglePlay(),
      next: () => player.next(),
      prev: () => player.prev(),
      seek: (t) => player.seek(t),
      currentTime: () => getState().currentTime
    });
  }

  shortcuts.initShortcuts();
  player.syncUI();

  if (window.lucide?.createIcons) {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}