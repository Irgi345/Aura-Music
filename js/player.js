// js/player.js
import * as stateMod from './state.js';
import * as utilsMod from './utils.js';
import { audioEngine } from './audio-engine.js';

/* -------------------------------------------------------------------------- */
/* Fallback helper agar tidak gagal bila named export utils berbeda           */
/* -------------------------------------------------------------------------- */

function getState() {
  try {
    return (typeof stateMod.getState === 'function' && stateMod.getState()) || {};
  } catch (_err) {
    return {};
  }
}

function setState(patch) {
  try {
    if (typeof stateMod.setState === 'function') {
      stateMod.setState(patch || {});
    }
  } catch (err) {
    console.warn('[player] setState error:', err);
  }
}

function qs(selector, root) {
  if (typeof utilsMod.qs === 'function') {
    try {
      const el = utilsMod.qs(selector, root);
      if (el) return el;
    } catch (_err) {
      // fallback
    }
  }
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelector !== 'function') return null;
  try {
    return scope.querySelector(selector);
  } catch (_err) {
    return null;
  }
}

function qsa(selector, root) {
  if (typeof utilsMod.qsa === 'function') {
    try {
      const list = utilsMod.qsa(selector, root);
      if (list) return Array.from(list);
    } catch (_err) {
      // fallback
    }
  }
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') return [];
  try {
    return Array.from(scope.querySelectorAll(selector));
  } catch (_err) {
    return [];
  }
}

function clamp(value, min = 0, max = 1) {
  if (typeof utilsMod.clamp === 'function') {
    try {
      return utilsMod.clamp(value, min, max);
    } catch (_err) {
      // fallback
    }
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function formatTime(sec) {
  if (typeof utilsMod.formatTime === 'function') {
    try {
      const out = utilsMod.formatTime(sec);
      if (typeof out === 'string') return out;
    } catch (_err) {
      // fallback
    }
  }
  const total = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function isMobile() {
  if (typeof utilsMod.isMobile === 'function') {
    try {
      return Boolean(utilsMod.isMobile());
    } catch (_err) {
      // fallback
    }
  }
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(max-width: 768px)')?.matches || false;
}

function getFallbackArtwork() {
  if (typeof utilsMod.getFallbackArtwork === 'function') {
    try {
      const art = utilsMod.getFallbackArtwork();
      if (art) return art;
    } catch (_err) {
      // fallback
    }
  }
  if (typeof window !== 'undefined' && window.__AURA_FALLBACK_ART__) {
    return window.__AURA_FALLBACK_ART__;
  }
  return (
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
        <rect width="300" height="300" fill="#111114"/>
        <circle cx="150" cy="150" r="64" fill="#18181B" stroke="#3F3F46" stroke-width="4"/>
        <path d="M135 118v64l48-32z" fill="#FAFAFA"/>
      </svg>`
    )
  );
}

function attachImageFallback(img) {
  if (!img) return;
  const apply = () => {
    if (typeof utilsMod.attachImageFallback === 'function') {
      try {
        utilsMod.attachImageFallback(img);
        return;
      } catch (_err) {
        // fallback manual
      }
    }
    img.onerror = function onImgError() {
      this.onerror = null;
      this.src = getFallbackArtwork();
    };
  };
  apply();
}

function escapeHTML(str) {
  if (typeof utilsMod.escapeHTML === 'function') {
    try {
      return utilsMod.escapeHTML(str);
    } catch (_err) {
      // fallback
    }
  }
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* -------------------------------------------------------------------------- */
/* Safe dynamic module loaders                                                */
/* -------------------------------------------------------------------------- */

async function safeImport(path) {
  try {
    return await import(path);
  } catch (_err) {
    return null;
  }
}

const moduleCache = new Map();

async function loadOptional(path) {
  if (moduleCache.has(path)) return moduleCache.get(path);
  const mod = await safeImport(path);
  moduleCache.set(path, mod);
  return mod;
}

async function showToastSafe(message, options = {}) {
  const toastMod = await loadOptional('./toast.js');
  if (toastMod && typeof toastMod.showToast === 'function') {
    try {
      toastMod.showToast(message, options);
      return;
    } catch (_err) {
      // fallback
    }
  }
  if (typeof document === 'undefined') return;
  let root = qs('#toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    root.className = 'toast-root';
    document.body.appendChild(root);
  }
  const el = document.createElement('div');
  el.className = `toast toast--${options.type || 'info'}`;
  el.textContent = String(message || '');
  el.style.cssText =
    'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);' +
    'background:#18181B;color:#FAFAFA;border:1px solid #3F3F46;' +
    'padding:10px 14px;border-radius:10px;font-size:13px;z-index:9999;';
  root.appendChild(el);
  setTimeout(() => {
    try {
      el.remove();
    } catch (_err) {
      // ignore
    }
  }, 2600);
}

/* -------------------------------------------------------------------------- */
/* Internal Queue Fallback                                                    */
/* -------------------------------------------------------------------------- */

function computeNextIndex(manual = true) {
  const state = getState();
  const queue = Array.isArray(state.queue) ? state.queue : [];
  if (queue.length === 0) return -1;

  const current = Number(state.queueIndex) || 0;
  const repeat = state.repeat || 'off';
  const shuffle = Boolean(state.shuffle);

  if (repeat === 'one' && !manual) return current;

  if (shuffle) {
    if (queue.length === 1) return 0;
    let rand = current;
    let guard = 0;
    while (rand === current && guard < 10) {
      rand = Math.floor(Math.random() * queue.length);
      guard += 1;
    }
    return rand;
  }

  if (current + 1 < queue.length) return current + 1;
  if (repeat === 'all') return 0;
  return -1;
}

function computePrevIndex() {
  const state = getState();
  const queue = Array.isArray(state.queue) ? state.queue : [];
  if (queue.length === 0) return 0;
  const current = Number(state.queueIndex) || 0;
  const repeat = state.repeat || 'off';
  if (current - 1 >= 0) return current - 1;
  if (repeat === 'all') return queue.length - 1;
  return 0;
}

async function queueNextIndex(manual = true) {
  const mod = await loadOptional('./queue.js');
  if (mod && typeof mod.nextIndex === 'function') {
    try {
      const idx = mod.nextIndex(manual);
      if (typeof idx === 'number') return idx;
    } catch (_err) {
      // fallback
    }
  }
  return computeNextIndex(manual);
}

async function queuePrevIndex() {
  const mod = await loadOptional('./queue.js');
  if (mod && typeof mod.prevIndex === 'function') {
    try {
      const idx = mod.prevIndex();
      if (typeof idx === 'number') return idx;
    } catch (_err) {
      // fallback
    }
  }
  return computePrevIndex();
}

async function addToQueueSafe(track) {
  if (!track) return;
  const mod = await loadOptional('./queue.js');
  if (mod && typeof mod.addToQueue === 'function') {
    try {
      mod.addToQueue(track);
      return;
    } catch (_err) {
      // fallback
    }
  }
  const state = getState();
  const queue = Array.isArray(state.queue) ? [...state.queue, track] : [track];
  setState({ queue });
}

async function setQueueSafe(tracks, index = 0, options = {}) {
  const mod = await loadOptional('./queue.js');
  if (mod && typeof mod.setQueue === 'function') {
    try {
      mod.setQueue(tracks, index, options);
      return;
    } catch (_err) {
      // fallback
    }
  }
  const list = Array.isArray(tracks) ? tracks : [];
  setState({
    queue: list,
    queueIndex: index,
    contextLabel: options?.contextLabel || getState().contextLabel || 'NOW PLAYING'
  });
}

async function toggleShuffleSafe() {
  const mod = await loadOptional('./queue.js');
  if (mod && typeof mod.toggleShuffle === 'function') {
    try {
      mod.toggleShuffle();
      return Boolean(getState().shuffle);
    } catch (_err) {
      // fallback
    }
  }
  const state = getState();
  const nextShuffle = !state.shuffle;
  let nextQueue = Array.isArray(state.queue) ? [...state.queue] : [];
  if (nextShuffle && nextQueue.length > 1) {
    const currentTrack = nextQueue[state.queueIndex || 0];
    for (let i = nextQueue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [nextQueue[i], nextQueue[j]] = [nextQueue[j], nextQueue[i]];
    }
    const newIdx = currentTrack ? nextQueue.findIndex((t) => t.id === currentTrack.id) : 0;
    setState({ shuffle: true, queue: nextQueue, queueIndex: Math.max(0, newIdx) });
  } else {
    setState({ shuffle: nextShuffle, queue: nextQueue });
  }
  return nextShuffle;
}

async function setAutoplaySimilarSafe(checked) {
  const mod = await loadOptional('./queue.js');
  if (mod && typeof mod.setAutoplaySimilar === 'function') {
    try {
      mod.setAutoplaySimilar(checked);
      return;
    } catch (_err) {
      // fallback
    }
  }
  setState({ autoplaySimilar: Boolean(checked) });
}

/* -------------------------------------------------------------------------- */
/* Lyrics Fallback                                                            */
/* -------------------------------------------------------------------------- */

async function refreshLyricsSafe(track, time = 0) {
  const mod = await loadOptional('./lyrics.js');
  if (mod && typeof mod.refreshLyricsDOM === 'function') {
    try {
      mod.refreshLyricsDOM(track, time);
      return;
    } catch (_err) {
      // fallback
    }
  }
}

async function updateLyricsHighlightSafe(time = 0) {
  const mod = await loadOptional('./lyrics.js');
  if (mod && typeof mod.updateHighlight === 'function') {
    try {
      mod.updateHighlight(time);
      return;
    } catch (_err) {
      // fallback
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Player state & helpers                                                     */
/* -------------------------------------------------------------------------- */

let progressTimer = null;
let isScrubbing = false;
let scrubbingRatio = 0;
let controlsBound = false;

function ensureArtwork(img, track) {
  if (!img || !track) return;
  img.onerror = function onErr() {
    this.onerror = null;
    this.src = getFallbackArtwork();
  };
  img.src = track.artwork || getFallbackArtwork();
}

export async function playTrack(track, options = {}) {
  if (!track) return;
  const { context = 'NOW PLAYING', index = null } = options;
  const state = getState();
  const currentQueue = Array.isArray(state.queue) ? state.queue : [];

  let queueIndex = Number.isFinite(state.queueIndex) ? state.queueIndex : 0;
  if (typeof index === 'number' && index >= 0) {
    queueIndex = index;
  } else {
    const foundIdx = currentQueue.findIndex((t) => t && t.id === track.id);
    if (foundIdx >= 0) queueIndex = foundIdx;
  }

  setState({
    currentTrack: track,
    isPlaying: true,
    contextLabel: context,
    currentTime: 0,
    duration: Number(track.duration) || 342,
    queueIndex
  });

  syncUI();
  await refreshLyricsSafe(track, 0);

  const libMod = await loadOptional('./library.js');
  if (libMod && typeof libMod.pushHistory === 'function') {
    try {
      libMod.pushHistory(track);
    } catch (_err) {
      // ignore
    }
  }

  const msMod = await loadOptional('./mediasession.js');
  if (msMod) {
    try {
      msMod.updateMetadata?.(track);
      msMod.updatePlaybackState?.(true);
    } catch (_err) {
      // ignore
    }
  }

  try {
    const streamUrl =
      track.streamUrl || track.url || track.audioUrl || track.src || '';
    if (!streamUrl) {
      throw new Error('Track tidak memiliki streamUrl');
    }

    await audioEngine.load(streamUrl);
    const latest = getState();
    audioEngine.setVolume(typeof latest.volume === 'number' ? latest.volume : 0.8);
    audioEngine.setMuted(Boolean(latest.muted));
    await audioEngine.play();
  } catch (_err) {
    await showToastSafe('Gagal memutar audio, mencoba alternatif...', {
      type: 'warning'
    });

    try {
      const pm = await loadOptional('../provider/provider-manager.js');
      if (pm && typeof pm.resolveStream === 'function') {
        const resolved = await pm.resolveStream(track);
        const altUrl =
          typeof resolved === 'string'
            ? resolved
            : resolved && (resolved.streamUrl || resolved.url);
        if (altUrl) {
          await audioEngine.load(altUrl);
          await audioEngine.play();
          return;
        }
      }
    } catch (_e2) {
      // abaikan, lanjut set isPlaying false
    }

    setState({ isPlaying: false });
    syncUI();
  }
}

export async function playAt(index) {
  const { queue: q } = getState();
  const list = Array.isArray(q) ? q : [];
  if (index < 0 || index >= list.length) return;
  const track = list[index];
  await playTrack(track, {
    context: getState().contextLabel || 'NOW PLAYING',
    index
  });
}

export async function togglePlay() {
  const { isPlaying, queueIndex, queue: q } = getState();
  const msMod = await loadOptional('./mediasession.js');
  const list = Array.isArray(q) ? q : [];

  if (isPlaying) {
    audioEngine.pause();
    setState({ isPlaying: false });
    msMod?.updatePlaybackState?.(false);
    syncUI();
    return;
  }

  const audioEl = audioEngine.getAudioElement();
  const hasSrc = Boolean(audioEl && audioEl.src);

  if (!hasSrc) {
    if (list.length > 0) {
      await playAt(Number.isFinite(queueIndex) ? queueIndex : 0);
    }
    return;
  }

  await audioEngine.play();
  setState({ isPlaying: true });
  msMod?.updatePlaybackState?.(true);
  syncUI();
}

export async function next() {
  const state = getState();
  let nextIdx = await queueNextIndex(true);

  if (nextIdx === -1) {
    if (state.autoplaySimilar) {
      try {
        const pm = await loadOptional('../provider/provider-manager.js');
        const query = state.currentTrack?.artist || 'ambient focus';
        const results =
          pm && typeof pm.searchAll === 'function'
            ? await pm.searchAll(query, {
                providerFilter: state.providerFilter,
                minDuration: 0,
                limit: 7
              })
            : [];
        if (Array.isArray(results) && results.length > 0) {
          await setQueueSafe(results, 0, {
            contextLabel: `SIMILAR TO ${state.currentTrack?.artist || 'AURA'}`
          });
          await playAt(0);
          return;
        }
      } catch (_err) {
        // fallback loop
      }
    }
    const list = Array.isArray(state.queue) ? state.queue : [];
    if (list.length > 0) nextIdx = 0;
  }

  if (nextIdx >= 0) {
    await playAt(nextIdx);
  }
}

export async function prev() {
  const cur = audioEngine.getCurrentTime();
  if (cur > 3) {
    audioEngine.seek(0);
    setState({ currentTime: 0 });
    syncUI();
    return;
  }
  const prevIdx = await queuePrevIndex();
  await playAt(prevIdx);
}

export function seek(sec) {
  const { duration } = getState();
  const maxDur = Number(duration) > 0 ? Number(duration) : 999999;
  const target = clamp(Number(sec) || 0, 0, maxDur);
  audioEngine.seek(target);
  setState({ currentTime: target });
  syncUI();
}

export function seekBy(delta) {
  const { currentTime, duration } = getState();
  const cur = Number(currentTime) || 0;
  const maxDur = Number(duration) > 0 ? Number(duration) : 999999;
  seek(clamp(cur + (Number(delta) || 0), 0, maxDur));
}

export function setVolume(v) {
  const vol = clamp(Number(v) || 0, 0, 1);
  audioEngine.setVolume(vol);
  const muted = vol === 0 ? true : Boolean(getState().muted);
  audioEngine.setMuted(muted);
  setState({ volume: vol, muted });
  syncUI();
}

export function toggleMute() {
  const { muted } = getState();
  const nextMuted = !muted;
  audioEngine.setMuted(nextMuted);
  setState({ muted: nextMuted });
  syncUI();
}

export function cycleRepeat() {
  const { repeat } = getState();
  const order = ['off', 'all', 'one'];
  const nextRepeat = order[(order.indexOf(repeat) + 1) % order.length] || 'off';
  setState({ repeat: nextRepeat });
  syncUI();
  return nextRepeat;
}

export async function toggleShuffle() {
  const result = await toggleShuffleSafe();
  syncUI();
  return result;
}

export async function toggleLike(track) {
  const target = track || getState().currentTrack;
  if (!target) return false;

  const libMod = await loadOptional('./library.js');
  let liked = false;

  if (libMod && typeof libMod.toggleLike === 'function') {
    try {
      liked = Boolean(libMod.toggleLike(target));
    } catch (_err) {
      liked = false;
    }
  } else {
    const state = getState();
    const likes = Array.isArray(state.likes) ? [...state.likes] : [];
    const idx = likes.findIndex((l) => l && l.id === target.id);
    if (idx >= 0) {
      likes.splice(idx, 1);
      liked = false;
    } else {
      likes.push(target);
      liked = true;
    }
    setState({ likes });
  }

  syncUI();
  return liked;
}

export function openFullscreen() {
  const root = qs('#fullscreen-player-root');
  if (root) root.classList.add('is-open');
  document.body.classList.add('is-fullscreen');
  setState({ isFullscreen: true });

  const { currentTrack, currentTime } = getState();
  refreshLyricsSafe(currentTrack, currentTime);
  syncUI();

  if (typeof window !== 'undefined' && window.location.hash !== '#/fullscreen') {
    window.history.pushState({ fullscreen: true }, '', '#/fullscreen');
  }
}

export function closeFullscreen() {
  const root = qs('#fullscreen-player-root');
  if (root) root.classList.remove('is-open');
  document.body.classList.remove('is-fullscreen');
  setState({ isFullscreen: false });

  if (typeof window !== 'undefined' && window.location.hash === '#/fullscreen') {
    const prevRoute = getState().route || 'home';
    window.location.hash = `#/${prevRoute}`;
  }
}

/* -------------------------------------------------------------------------- */
/* UI updaters                                                                */
/* -------------------------------------------------------------------------- */

async function updateQueueDrawer() {
  const drawer = qs('#queue-drawer');
  if (!drawer) return;

  const { queue: q, queueIndex } = getState();
  const list = Array.isArray(q) ? q : [];
  const listEl =
    qs('#queue-list', drawer) ||
    qs('.queue-list', drawer) ||
    qs('[data-queue-list]', drawer);

  if (listEl) {
    listEl.innerHTML = list
      .map((t, idx) => {
        if (!t) return '';
        return `
          <div class="queue-item${idx === queueIndex ? ' is-current' : ''}" data-queue-index="${idx}" draggable="true">
            <span class="queue-index">${String(idx + 1).padStart(2, '0')}</span>
            <img class="queue-art" src="${escapeHTML(t.artwork || getFallbackArtwork())}" alt="${escapeHTML(t.title || '')}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
            <div class="queue-meta">
              <div class="queue-title">${escapeHTML(t.title || '')}</div>
              <div class="queue-artist">${escapeHTML(t.artist || '')}</div>
            </div>
            <span class="queue-dur">${formatTime(t.duration)}</span>
          </div>
        `;
      })
      .join('');
    qsa('img', listEl).forEach(attachImageFallback);
  }

  const autoplayToggle = qs('#queue-autoplay-toggle');
  if (autoplayToggle) {
    const checked = Boolean(getState().autoplaySimilar);
    autoplayToggle.checked = checked;
    autoplayToggle.setAttribute('aria-checked', String(checked));
  }
}

function updateScrubberUI(elapsed, duration) {
  const safeDur = duration > 0 ? duration : 1;
  const ratio = clamp((Number(elapsed) || 0) / safeDur, 0, 1);
  const pct = `${(ratio * 100).toFixed(2)}%`;

  const fill = qs('#fs-seek-fill');
  const thumb = qs('#fs-seek-thumb');
  if (fill) fill.style.width = pct;
  if (thumb) thumb.style.left = pct;

  const curEl = qs('#fs-current');
  const totEl = qs('#fs-total');
  if (curEl) curEl.textContent = formatTime(elapsed);
  if (totEl) totEl.textContent = formatTime(duration);

  const bpFill = qs('.bottom-player .bp-seek-fill, .bp-seek-fill');
  if (bpFill) bpFill.style.width = pct;
  const bpCur = qs('.bottom-player .bp-current, .bp-current');
  const bpTot = qs('.bottom-player .bp-total, .bp-total');
  if (bpCur) bpCur.textContent = formatTime(elapsed);
  if (bpTot) bpTot.textContent = formatTime(duration);

  const miniFill = qs('#mini-progress-fill');
  if (miniFill) miniFill.style.width = pct;
}

function updateBufferedUI(frac) {
  const safe = clamp(frac, 0, 1);
  const pct = `${(safe * 100).toFixed(2)}%`;
  const bufEl = qs('#fs-seek-buffer');
  if (bufEl) bufEl.style.width = pct;
  const bpBuf = qs('.bp-seek-buffer');
  if (bpBuf) bpBuf.style.width = pct;
}

export function updateMiniPlayerUI() {
  const state = getState();
  const track = state.currentTrack;
  if (!track) return;

  const root = qs('#mini-player-root');
  if (!root) return;

  const art = qs('#mini-artwork', root) || qs('img', root);
  if (art) ensureArtwork(art, track);

  const title = qs('#mini-title', root) || qs('.mini-title', root);
  const artist = qs('#mini-artist', root) || qs('.mini-artist', root);
  if (title) title.textContent = track.title || '';
  if (artist) artist.textContent = track.artist || '';

  const playBtn =
    qs('#mini-play-btn', root) || qs('[data-action="toggle-play"]', root);
  if (playBtn) {
    const icon = qs('i, svg', playBtn);
    if (icon) icon.setAttribute('data-lucide', state.isPlaying ? 'pause' : 'play');
    playBtn.setAttribute('aria-label', state.isPlaying ? 'Jeda' : 'Putar');
  }

  const likeBtn = qs('#mini-like-btn', root) || qs('[data-action="like"]', root);
  if (likeBtn) {
    const likes = Array.isArray(state.likes) ? state.likes : [];
    const liked = likes.some((l) => l && l.id === track.id);
    likeBtn.classList.toggle('is-liked', liked);
    likeBtn.classList.toggle('is-active', liked);
  }

  updateScrubberUI(state.currentTime, state.duration || track.duration);
}

export function updateBottomPlayerUI() {
  const state = getState();
  const track = state.currentTrack;
  if (!track) return;

  const root = qs('#bottom-player-root');
  if (!root) return;

  const art = qs('.bp-artwork, .bottom-player img', root);
  if (art) ensureArtwork(art, track);

  const title = qs('.bp-title', root);
  const artist = qs('.bp-artist', root);
  const badge = qs('.bp-badge', root);
  if (title) title.textContent = track.title || '';
  if (artist) artist.textContent = track.artist || '';
  if (badge) badge.textContent = track.sourceLabel || 'AUDIUS';

  const playBtn = qs('.bp-play-btn, [data-bp="play"]', root);
  if (playBtn) {
    const icon = qs('i, svg', playBtn);
    if (icon) icon.setAttribute('data-lucide', state.isPlaying ? 'pause' : 'play');
  }

  const likeBtn = qs('.bp-like-btn, [data-bp="like"]', root);
  if (likeBtn) {
    const likes = Array.isArray(state.likes) ? state.likes : [];
    const liked = likes.some((l) => l && l.id === track.id);
    likeBtn.classList.toggle('is-liked', liked);
    likeBtn.classList.toggle('is-active', liked);
  }

  const shuffleBtn = qs('.bp-shuffle-btn, [data-bp="shuffle"]', root);
  if (shuffleBtn) shuffleBtn.classList.toggle('is-active', Boolean(state.shuffle));

  const repeatBtn = qs('.bp-repeat-btn, [data-bp="repeat"]', root);
  if (repeatBtn) {
    repeatBtn.classList.toggle('is-active', state.repeat === 'all');
    repeatBtn.classList.toggle('is-one', state.repeat === 'one');
  }

  const volSlider = qs('.bp-volume-slider, input[type="range"].bp-volume', root);
  if (volSlider && document.activeElement !== volSlider) {
    const vol = typeof state.volume === 'number' ? state.volume : 0.8;
    volSlider.value = String(Math.round(vol * 100));
  }

  updateScrubberUI(state.currentTime, state.duration || track.duration);
}

export function updateFullscreenUI() {
  const state = getState();
  const track = state.currentTrack;
  if (!track) return;

  const root = qs('#fullscreen-player-root');
  const scope = root && root.childElementCount > 0 ? root : document;

  const sourceLabel = qs('#fs-source-label', scope);
  if (sourceLabel) sourceLabel.textContent = state.contextLabel || 'NOW PLAYING';

  const art = qs('#fs-artwork', scope);
  if (art) ensureArtwork(art, track);

  const title = qs('#fs-title', scope);
  const artist = qs('#fs-artist', scope);
  if (title) title.textContent = track.title || '';
  if (artist) artist.textContent = track.artist || '';

  const badge = qs('.badge-provider', scope) || qs('.fs-info .badge', scope);
  if (badge) badge.textContent = track.sourceLabel || 'AUDIUS';

  const likes = Array.isArray(state.likes) ? state.likes : [];
  const liked = likes.some((l) => l && l.id === track.id);

  const likeBtn = qs('#fs-like-btn', scope);
  if (likeBtn) {
    likeBtn.classList.toggle('is-liked', liked);
    likeBtn.classList.toggle('is-active', liked);
    const icon = qs('i, svg', likeBtn);
    if (icon) icon.setAttribute('data-lucide', liked ? 'heart' : 'heart');
  }

  const playBtn = qs('#fs-play-btn', scope);
  if (playBtn) {
    const icon = qs('i, svg', playBtn);
    if (icon) icon.setAttribute('data-lucide', state.isPlaying ? 'pause' : 'play');
  }

  const shuffleBtn = qs('#fs-shuffle-btn', scope);
  if (shuffleBtn) shuffleBtn.classList.toggle('is-active', Boolean(state.shuffle));

  const repeatBtn = qs('#fs-repeat-btn', scope);
  if (repeatBtn) {
    repeatBtn.classList.toggle('is-active', state.repeat === 'all');
    repeatBtn.classList.toggle('is-one', state.repeat === 'one');
    repeatBtn.setAttribute(
      'aria-label',
      state.repeat === 'one'
        ? 'Ulangi satu lagu'
        : state.repeat === 'all'
        ? 'Ulangi semua'
        : 'Ulangi mati'
    );
  }

  const volBtn = qs('#fs-volume-btn', scope);
  if (volBtn) {
    const icon = qs('i, svg', volBtn);
    if (icon) {
      const vol = typeof state.volume === 'number' ? state.volume : 0.8;
      let name = 'volume-2';
      if (state.muted || vol === 0) name = 'volume-x';
      else if (vol < 0.5) name = 'volume-1';
      icon.setAttribute('data-lucide', name);
    }
  }

  const volSlider = qs('#fs-volume-slider', scope);
  if (volSlider && document.activeElement !== volSlider) {
    const vol = typeof state.volume === 'number' ? state.volume : 0.8;
    volSlider.value = String(Math.round((state.muted ? 0 : vol) * 100));
  }

  const lyricsCol = qs('#fs-lyrics-col', scope) || qs('.fs-lyrics-col', scope);
  if (lyricsCol) {
    const toggle = qs('#fs-lyrics-toggle', scope);
    const visible = !lyricsCol.classList.contains('is-hidden');
    if (toggle) toggle.classList.toggle('is-active', visible);
  }

  updateScrubberUI(state.currentTime, state.duration || track.duration);
  updateBufferedUI(state.buffered || 0);
}

export function syncUI() {
  try {
    updateMiniPlayerUI();
  } catch (err) {
    console.warn('[player] updateMiniPlayerUI:', err);
  }
  try {
    updateBottomPlayerUI();
  } catch (err) {
    console.warn('[player] updateBottomPlayerUI:', err);
  }
  try {
    updateFullscreenUI();
  } catch (err) {
    console.warn('[player] updateFullscreenUI:', err);
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.lucide?.createIcons === 'function'
  ) {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Queue drawer & popover                                                     */
/* -------------------------------------------------------------------------- */

function toggleQueueDrawer(force) {
  const drawer = qs('#queue-drawer') || qs('.queue-drawer');
  if (!drawer) return;
  const willOpen =
    typeof force === 'boolean' ? force : !drawer.classList.contains('is-open');
  drawer.classList.toggle('is-open', willOpen);
  if (willOpen) updateQueueDrawer();
}

async function openMorePopover(anchorBtn) {
  const root = qs('#popover-root');
  if (!root) return;
  const existing = qs('[data-popover="more"]', root);
  if (existing) {
    existing.remove();
    return;
  }

  const track = getState().currentTrack;
  const wrap = document.createElement('div');
  wrap.className = 'popover-anchor-wrap';
  wrap.dataset.popover = 'more';
  wrap.innerHTML = `
    <div class="popover-card popover-more">
      <button type="button" class="popover-item" data-more="queue">
        <i data-lucide="list-plus"></i>
        <span>Tambah ke Antrean</span>
      </button>
      <button type="button" class="popover-item" data-more="artist">
        <i data-lucide="mic"></i>
        <span>Lihat Artis</span>
      </button>
      <button type="button" class="popover-item" data-more="album">
        <i data-lucide="disc"></i>
        <span>Lihat Album</span>
      </button>
      <button type="button" class="popover-item" data-more="info">
        <i data-lucide="info"></i>
        <span>Info Trek</span>
      </button>
    </div>
  `;
  root.appendChild(wrap);

  if (anchorBtn && typeof anchorBtn.getBoundingClientRect === 'function') {
    const rect = anchorBtn.getBoundingClientRect();
    wrap.style.position = 'fixed';
    wrap.style.left = `${Math.max(12, Math.min(rect.left - 180, window.innerWidth - 240))}px`;
    wrap.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 220)}px`;
  }

  wrap.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-more]');
    if (!btn) return;
    const action = btn.getAttribute('data-more');
    wrap.remove();

    if (action === 'queue' && track) {
      await addToQueueSafe(track);
      await showToastSafe('Ditambahkan ke antrean', { type: 'success' });
      updateQueueDrawer();
    } else if (action === 'artist' && track) {
      window.location.hash = `#/search?q=${encodeURIComponent(track.artist || '')}`;
    } else if (action === 'album' && track) {
      window.location.hash = `#/search?q=${encodeURIComponent(track.album || track.title || '')}`;
    } else if (action === 'info' && track) {
      const modalRoot = qs('#modal-root');
      if (modalRoot) {
        modalRoot.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card">
              <div class="modal-header">
                <h3>Info Trek</h3>
                <button type="button" class="modal-close" data-close-modal>&times;</button>
              </div>
              <div class="modal-body">
                <p><strong>Judul:</strong> ${escapeHTML(track.title || '')}</p>
                <p><strong>Artis:</strong> ${escapeHTML(track.artist || '')}</p>
                <p><strong>Album:</strong> ${escapeHTML(track.album || '-')}</p>
                <p><strong>Sumber:</strong> ${escapeHTML(track.sourceLabel || track.source || '')}</p>
                <p><strong>Durasi:</strong> ${formatTime(track.duration)}</p>
                <button type="button" class="btn-primary" data-more-add-queue>Tambah ke Antrean</button>
              </div>
            </div>
          </div>
        `;
        modalRoot.classList.add('is-open');
        qs('[data-close-modal]', modalRoot)?.addEventListener('click', () => {
          modalRoot.classList.remove('is-open');
          modalRoot.innerHTML = '';
        });
        qs('[data-more-add-queue]', modalRoot)?.addEventListener('click', async () => {
          await addToQueueSafe(track);
          await showToastSafe('Ditambahkan ke antrean', { type: 'success' });
          modalRoot.classList.remove('is-open');
          modalRoot.innerHTML = '';
        });
      }
    }
  });

  if (typeof window !== 'undefined' && window.lucide?.createIcons) {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Seek handlers                                                              */
/* -------------------------------------------------------------------------- */

function handleSeekPointerDown(ev) {
  const trackEl = qs('#fs-seek-track') || ev.currentTarget;
  if (!trackEl) return;
  isScrubbing = true;
  try {
    trackEl.setPointerCapture?.(ev.pointerId);
  } catch (_err) {
    // ignore
  }

  const updateFromEvent = (e) => {
    const rect = trackEl.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    scrubbingRatio = ratio;
    const { duration } = getState();
    const previewTime = ratio * (Number(duration) || 342);

    const fill = qs('#fs-seek-fill');
    const thumb = qs('#fs-seek-thumb');
    if (fill) fill.style.width = `${(ratio * 100).toFixed(2)}%`;
    if (thumb) thumb.style.left = `${(ratio * 100).toFixed(2)}%`;

    const curEl = qs('#fs-current');
    if (curEl) curEl.textContent = formatTime(previewTime);
  };

  updateFromEvent(ev);

  const onMove = (moveEv) => {
    if (!isScrubbing) return;
    updateFromEvent(moveEv);
  };

  const onUp = (upEv) => {
    if (!isScrubbing) return;
    isScrubbing = false;
    updateFromEvent(upEv);
    const { duration } = getState();
    seek(scrubbingRatio * (Number(duration) || 342));

    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function handleSeekHover(ev) {
  const trackEl = qs('#fs-seek-track');
  const tooltip = qs('#fs-seek-tooltip');
  if (!trackEl || !tooltip) return;
  const rect = trackEl.getBoundingClientRect();
  if (!rect.width) return;
  const ratio = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
  const { duration } = getState();
  const preview = ratio * (Number(duration) || 342);

  tooltip.textContent = formatTime(preview);
  tooltip.style.left = `${(ratio * 100).toFixed(2)}%`;
  tooltip.classList.add('is-visible');
}

function handleSeekLeave() {
  const tooltip = qs('#fs-seek-tooltip');
  if (tooltip) tooltip.classList.remove('is-visible');
}

/* -------------------------------------------------------------------------- */
/* Controls binding                                                           */
/* -------------------------------------------------------------------------- */

export function bindControls() {
  if (controlsBound) return;
  controlsBound = true;

  // Fullscreen window controls
  qs('#fs-collapse')?.addEventListener('click', closeFullscreen);
  qs('#fs-back')?.addEventListener('click', () => window.history.back());
  qs('#fs-forward')?.addEventListener('click', () => window.history.forward());

  qs('#fs-more-btn')?.addEventListener('click', (ev) => {
    openMorePopover(ev.currentTarget);
  });

  qs('#fs-queue-btn')?.addEventListener('click', () => {
    toggleQueueDrawer();
  });

  qs('#fs-share-btn')?.addEventListener('click', async () => {
    const shareMod = await loadOptional('./share.js');
    shareMod?.shareCurrentTrack?.();
  });

  qs('#fs-device-btn')?.addEventListener('click', async (ev) => {
    const dp = await loadOptional('./device-picker.js');
    dp?.openDevicePopover?.(ev.currentTarget);
  });

  qs('#fs-sleep-btn')?.addEventListener('click', async (ev) => {
    const st = await loadOptional('./sleep-timer.js');
    st?.openSleepPopover?.(ev.currentTarget);
  });

  // Queue autoplay toggle
  qs('#queue-autoplay-toggle')?.addEventListener('change', (ev) => {
    setAutoplaySimilarSafe(Boolean(ev.target.checked));
  });

  // Transport controls
  qs('#fs-repeat-btn')?.addEventListener('click', cycleRepeat);
  qs('#fs-shuffle-btn')?.addEventListener('click', toggleShuffle);
  qs('#fs-prev-btn')?.addEventListener('click', prev);
  qs('#fs-play-btn')?.addEventListener('click', togglePlay);
  qs('#fs-next-btn')?.addEventListener('click', next);

  // Volume
  qs('#fs-volume-btn')?.addEventListener('click', toggleMute);
  qs('#fs-volume-slider')?.addEventListener('input', (ev) => {
    setVolume((Number(ev.target.value) || 0) / 100);
  });

  // Lyrics toggle
  qs('#fs-lyrics-toggle')?.addEventListener('click', () => {
    const col = qs('#fs-lyrics-col') || qs('.fs-lyrics-col');
    if (!col) return;
    col.classList.toggle('is-hidden');
    const toggle = qs('#fs-lyrics-toggle');
    if (toggle) {
      toggle.classList.toggle('is-active', !col.classList.contains('is-hidden'));
    }
  });

  // Title / Artist click -> search
  qs('#fs-title')?.addEventListener('click', () => {
    const t = getState().currentTrack;
    if (t) window.location.hash = `#/search?q=${encodeURIComponent(t.title || '')}`;
  });
  qs('#fs-artist')?.addEventListener('click', () => {
    const t = getState().currentTrack;
    if (t) window.location.hash = `#/search?q=${encodeURIComponent(t.artist || '')}`;
  });

  // Like
  qs('#fs-like-btn')?.addEventListener('click', () => toggleLike());

  // Seek track pointer + hover
  const seekTrack = qs('#fs-seek-track');
  if (seekTrack) {
    seekTrack.addEventListener('pointerdown', handleSeekPointerDown);
    seekTrack.addEventListener('pointermove', handleSeekHover);
    seekTrack.addEventListener('pointerleave', handleSeekLeave);
    seekTrack.setAttribute('role', 'slider');
    seekTrack.setAttribute('aria-valuemin', '0');
    seekTrack.setAttribute('aria-valuemax', '100');
  }

  // Mini player controls
  qs('#mini-play-btn')?.addEventListener('click', togglePlay);
  qs('#mini-prev-btn')?.addEventListener('click', prev);
  qs('#mini-next-btn')?.addEventListener('click', next);
  qs('#mini-like-btn')?.addEventListener('click', () => toggleLike());

  // Bottom player desktop controls (delegated)
  const bp = qs('#bottom-player-root');
  if (bp) {
    bp.addEventListener('click', (ev) => {
      const btn = ev.target.closest?.('[data-bp], button');
      if (!btn) return;
      const action = btn.getAttribute('data-bp');
      if (action === 'play' || btn.classList.contains('bp-play-btn')) togglePlay();
      else if (action === 'prev' || btn.classList.contains('bp-prev-btn')) prev();
      else if (action === 'next' || btn.classList.contains('bp-next-btn')) next();
      else if (action === 'shuffle' || btn.classList.contains('bp-shuffle-btn')) toggleShuffle();
      else if (action === 'repeat' || btn.classList.contains('bp-repeat-btn')) cycleRepeat();
      else if (action === 'like' || btn.classList.contains('bp-like-btn')) toggleLike();
      else if (action === 'fullscreen' || btn.classList.contains('bp-fullscreen-btn')) openFullscreen();
    });

    bp.addEventListener('input', (ev) => {
      if (ev.target.matches?.('input[type="range"].bp-volume, .bp-volume-slider')) {
        setVolume((Number(ev.target.value) || 0) / 100);
      }
    });
  }

  // Audio engine events
  audioEngine.on('timeupdate', (time) => {
    if (isScrubbing) return;
    const state = getState();
    const cur = Number(time) || 0;
    setState({ currentTime: cur });
    updateScrubberUI(cur, state.duration);
    updateLyricsHighlightSafe(cur);

    const progressEl = qs('#fs-seek-track');
    if (progressEl) {
      const dur = Number(state.duration) || 1;
      progressEl.setAttribute(
        'aria-valuenow',
        String(Math.round((cur / dur) * 100))
      );
    }
  });

  audioEngine.on('loadedmetadata', ({ duration }) => {
    if (Number(duration) > 0) {
      setState({ duration: Number(duration) });
      syncUI();
    }
  });

  audioEngine.on('progress', (frac) => {
    setState({ buffered: Number(frac) || 0 });
    updateBufferedUI(frac);
  });

  audioEngine.on('ended', async () => {
    const { repeat } = getState();
    if (repeat === 'one') {
      audioEngine.seek(0);
      await audioEngine.play();
      return;
    }
    await next();
  });

  audioEngine.on('error', () => {
    setState({ isPlaying: false });
    syncUI();
  });

  audioEngine.on('play', () => {
    setState({ isPlaying: true });
    syncUI();
  });

  audioEngine.on('pause', () => {
    setState({ isPlaying: false });
    syncUI();
  });

  // Close popover saat klik di luar
  document.addEventListener('pointerdown', (ev) => {
    const popRoot = qs('#popover-root');
    if (!popRoot) return;
    const openPop = popRoot.firstElementChild;
    if (
      openPop &&
      !openPop.contains(ev.target) &&
      !ev.target.closest?.('#fs-more-btn, #fs-device-btn, #fs-sleep-btn')
    ) {
      openPop.remove();
    }
  });
}

export function startProgressTimer() {
  if (progressTimer) clearInterval(progressTimer);
  progressTimer = setInterval(() => {
    const audioEl = audioEngine.getAudioElement();
    if (!audioEl || audioEl.paused || isScrubbing) return;

    const cur = audioEngine.getCurrentTime();
    const state = getState();
    const engineDur = audioEngine.getDuration();
    const dur =
      engineDur > 0
        ? engineDur
        : Number(state.duration) || Number(state.currentTrack?.duration) || 342;

    if (Math.abs(cur - (Number(state.currentTime) || 0)) > 0.2) {
      setState({ currentTime: cur, duration: dur });
    } else if (dur !== state.duration) {
      setState({ duration: dur });
    }

    updateScrubberUI(cur, dur);
    updateLyricsHighlightSafe(cur);
  }, 250);
}