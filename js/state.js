// js/state.js
import { DEFAULT_TRACKS, DEFAULT_SETTINGS, DEFAULT_PROFILE } from './config.js';
import { get } from './storage.js';

const listeners = new Set();

const persistedLikes = get('likes', null);
const persistedPlaylists = get('playlists', null);
const persistedHistory = get('history', null);
const persistedSettings = get('settings', null);
const persistedProfile = get('profile', null);
const persistedSearchHistory = get('search-history', null);

const state = {
  route: 'home',
  isFullscreen: false,
  currentTrack: DEFAULT_TRACKS[0],
  isPlaying: false,
  queue: [...DEFAULT_TRACKS],
  queueIndex: 0,
  repeat: 'off',
  shuffle: false,
  volume: 0.8,
  muted: false,
  currentTime: 0,
  duration: DEFAULT_TRACKS[0]?.duration || 342,
  buffered: 0,
  likes: Array.isArray(persistedLikes) ? persistedLikes : [],
  playlists: Array.isArray(persistedPlaylists) ? persistedPlaylists : [],
  history: Array.isArray(persistedHistory) ? persistedHistory : [],
  settings: { ...DEFAULT_SETTINGS, ...(persistedSettings || {}) },
  profile: { ...DEFAULT_PROFILE, ...(persistedProfile || {}) },
  searchHistory: Array.isArray(persistedSearchHistory) ? persistedSearchHistory : [],
  providerFilter: (persistedSettings && persistedSettings.provider) || 'all',
  autoplaySimilar: true,
  contextLabel: 'NOW PLAYING'
};

if (state.settings.autoplay === false) {
  state.autoplaySimilar = false;
}

export function getState() {
  return state;
}

export function setState(patch) {
  if (!patch || typeof patch !== 'object') return state;
  Object.assign(state, patch);
  emit();
  return state;
}

export function subscribe(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (err) {
      console.error('[state] listener error:', err);
    }
  });
}

export function updateTrack(track, index = 0) {
  if (!track) return state;
  const patch = {
    currentTrack: track,
    queueIndex: index,
    currentTime: 0,
    duration: Number(track.duration) || 0
  };
  return setState(patch);
}

export function resetState() {
  state.route = 'home';
  state.isFullscreen = false;
  state.currentTrack = DEFAULT_TRACKS[0];
  state.isPlaying = false;
  state.queue = [...DEFAULT_TRACKS];
  state.queueIndex = 0;
  state.repeat = 'off';
  state.shuffle = false;
  state.volume = 0.8;
  state.muted = false;
  state.currentTime = 0;
  state.duration = DEFAULT_TRACKS[0]?.duration || 342;
  state.buffered = 0;
  state.likes = [];
  state.playlists = [];
  state.history = [];
  state.settings = { ...DEFAULT_SETTINGS };
  state.profile = { ...DEFAULT_PROFILE };
  state.searchHistory = [];
  state.providerFilter = 'all';
  state.autoplaySimilar = true;
  state.contextLabel = 'NOW PLAYING';
  emit();
  return state;
}