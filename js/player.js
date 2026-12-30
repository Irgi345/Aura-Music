// js/player.js
import {
  getState,
  setState
} from './state.js';
import { audioEngine } from './audio-engine.js';
import * as queue from './queue.js';
import * as lyrics from './lyrics.js';
import { showToast } from './toast.js';
import {
  qs,
  qsa,
  clamp,
  formatTime,
  isMobile,
  getFallbackArtwork,
  attachImageFallback
} from './utils.js';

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

async function safeImport(path) {
  try {
    return await import(path);
  } catch (_err) {
    return null;
  }
}

export async function playTrack(track, options = {}) {
  if (!track) return;
  const { context = 'NOW PLAYING', index = null } = options;
  const state = getState();

  let queueIndex = state.queueIndex;
  if (typeof index === 'number') {
    queueIndex = index;
  } else {
    const foundIdx = state.queue.findIndex((t) => t.id === track.id);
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
  lyrics.refreshLyricsDOM(track, 0);

  const libMod = await safeImport('./library.js');
  if (libMod && typeof libMod.pushHistory === 'function') {
    libMod.pushHistory(track);
  }

  const msMod = await safeImport('./mediasession.js');
  if (msMod) {
    msMod.updateMetadata?.(track);
    msMod.updatePlaybackState?.(true);
  }

  try {
    await audioEngine.load(track.streamUrl);
    audioEngine.setVolume(state.volume);
    audioEngine.setMuted(state.muted);
    await audioEngine.play();
  } catch (_err) {
    showToast('Gagal memutar audio, mencoba alternatif...', { type: 'warning' });
    try {
      const pm = await safeImport('../provider/provider-manager.js');
      if (pm && typeof pm.resolveStream === 'function') {
        const resolved = await pm.resolveStream(track);
        const altUrl =
          typeof resolved === 'string'
            ? resolved
            : resolved && (resolved.streamUrl || resolved.url);
        if (altUrl) {
          await audioEngine.load(altUrl);
          await audioEngine.play();
        }
      }
    } catch (_e2) {
      setState({ isPlaying: false });
      syncUI();
    }
  }
}

export async function playAt(index) {
  const { queue: q } = getState();
  if (!q || index < 0 || index >= q.length) return;
  const track = q[index];
  await playTrack(track, {
    context: getState().contextLabel || 'NOW PLAYING',
    index
  });
}

export async function togglePlay() {
  const { isPlaying } = getState();
  const msMod = await safeImport('./mediasession.js');

  if (isPlaying) {
    audioEngine.pause();
    setState({ isPlaying: false });
    msMod?.updatePlaybackState?.(false);
  } else {
    if (!audioEngine.getAudioElement()?.src) {
      await playAt(getState().queueIndex);
      return;
    }
    await audioEngine.play();
    setState({ isPlaying: true });
    msMod?.updatePlaybackState?.(true);
  }
  syncUI();
}

export async function next() {
  const state = getState();
  let nextIdx = queue.nextIndex(true);

  if (nextIdx === -1) {
    if (state.autoplaySimilar) {
      try {
        const pm = await safeImport('../provider/provider-manager.js');
        const query = state.currentTrack?.artist || 'ambient focus';
        const results = pm?.searchAll
          ? await pm.searchAll(query, { providerFilter: state.providerFilter, minDuration: 0, limit: 7 })
          : [];
        if (Array.isArray(results) && results.length > 0) {
          queue.setQueue(results, 0, {
            contextLabel: `SIMILAR TO ${state.currentTrack?.artist || 'AURA'}`
          });
          await playAt(0);
          return;
        }
      } catch (_err) {
        // fallback to first track
      }
    }
    // fallback loop
    nextIdx = 0;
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
  const prevIdx = queue.prevIndex();
  await playAt(prevIdx);
}

export function seek(sec) {
  const { duration } = getState();
  const target = clamp(sec, 0, duration || 999999);
  audioEngine.seek(target);
  setState({ currentTime: target });
  syncUI();
}

export function seekBy(delta) {
  const { currentTime, duration } = getState();
  seek(clamp(currentTime + delta, 0, duration || 999999));
}

export function setVolume(v) {
  const vol = clamp(v, 0, 1);
  audioEngine.setVolume(vol);
  const muted = vol === 0 ? true : getState().muted;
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
  const nextRepeat = order[(order.indexOf(repeat) + 1) % order.length];
  setState({ repeat: nextRepeat });
  syncUI();
  return nextRepeat;
}

export function toggleShuffle() {
  queue.toggleShuffle();
  syncUI();
  return getState().shuffle;
}

export async function toggleLike(track) {
  const target = track || getState().currentTrack;
  if (!target) return false;
  const libMod = await safeImport('./library.js');
  let liked = false;
  if (libMod && typeof libMod.toggleLike === 'function') {
    liked = libMod.toggleLike(target);
  }
  syncUI();
  return liked;
}

export function openFullscreen() {
  const root = qs('#fullscreen-player-root');
  if (root) {
    root.classList.add('is-open');
  }
  document.body.classList.add('is-fullscreen');
  setState({ isFullscreen: true });

  const { currentTrack, currentTime } = getState();
  lyrics.refreshLyricsDOM(currentTrack, currentTime);
  syncUI();

  if (typeof window !== 'undefined' && window.location.hash !== '#/fullscreen') {
    window.history.pushState({ fullscreen: true }, '', '#/fullscreen');
  }
}

export function closeFullscreen() {
  const root = qs('#fullscreen-player-root');
  if (root) {
    root.classList.remove('is-open');
  }
  document.body.classList.remove('is-fullscreen');
  setState({ isFullscreen: false });

  if (typeof window !== 'undefined' && window.location.hash === '#/fullscreen') {
    const prevRoute = getState().route || 'home';
    window.location.hash = `#/${prevRoute}`;
  }
}

function updateQueueDrawer() {
  const drawer = qs('#queue-drawer');
  if (!drawer) return;
  const { queue: q, queueIndex } = getState();
  const listEl =
    qs('#queue-list', drawer) ||
    qs('.queue-list', drawer) ||
    drawer.querySelector('[data-queue-list]');

  if (listEl) {
    listEl.innerHTML = q
      .map(
        (t, idx) => `
      <div class="queue-item${idx === queueIndex ? ' is-current' : ''}" data-queue-index="${idx}" draggable="true">
        <span class="queue-index">${String(idx + 1).padStart(2, '0')}</span>
        <img class="queue-art" src="${t.artwork || getFallbackArtwork()}" alt="${t.title}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
        <div class="queue-meta">
          <div class="queue-title">${t.title}</div>
          <div class="queue-artist">${t.artist}</div>
        </div>
        <span class="queue-dur">${formatTime(t.duration)}</span>
      </div>
    `
      )
      .join('');
    listEl.querySelectorAll('img').forEach(attachImageFallback);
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
  const ratio = clamp(elapsed / safeDur, 0, 1);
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
  const bufEl = qs('#fs-seek-buffer');
  if (bufEl) bufEl.style.width = `${(safe * 100).toFixed(2)}%`;
  const bpBuf = qs('.bp-seek-buffer');
  if (bpBuf) bpBuf.style.width = `${(safe * 100).toFixed(2)}%`;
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
  if (title) title.textContent = track.title;
  if (artist) artist.textContent = track.artist;

  const playBtn = qs('#mini-play-btn', root) || qs('[data-action="toggle-play"]', root);
  if (playBtn) {
    const icon = playBtn.querySelector('i, svg');
    if (icon) {
      icon.setAttribute('data-lucide', state.isPlaying ? 'pause' : 'play');
    }
    playBtn.setAttribute('aria-label', state.isPlaying ? 'Jeda' : 'Putar');
  }

  const likeBtn = qs('#mini-like-btn', root) || qs('[data-action="like"]', root);
  if (likeBtn) {
    const liked = state.likes.some((l) => l.id === track.id);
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
  if (title) title.textContent = track.title;
  if (artist) artist.textContent = track.artist;
  if (badge) badge.textContent = track.sourceLabel || 'AUDIUS';

  const playBtn = qs('.bp-play-btn, [data-bp="play"]', root);
  if (playBtn) {
    const icon = playBtn.querySelector('i, svg');
    if (icon) icon.setAttribute('data-lucide', state.isPlaying ? 'pause' : 'play');
  }

  const likeBtn = qs('.bp-like-btn, [data-bp="like"]', root);
  if (likeBtn) {
    const liked = state.likes.some((l) => l.id === track.id);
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
    volSlider.value = String(Math.round(state.volume * 100));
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
  if (sourceLabel) {
    sourceLabel.textContent = state.contextLabel || 'NOW PLAYING';
  }

  const art = qs('#fs-artwork', scope);
  if (art) ensureArtwork(art, track);

  const title = qs('#fs-title', scope);
  const artist = qs('#fs-artist', scope);
  if (title) title.textContent = track.title;
  if (artist) artist.textContent = track.artist;

  const badge =
    qs('.badge-provider', scope) ||
    qs('.fs-info .badge', scope);
  if (badge) {
    badge.textContent = track.sourceLabel || 'AUDIUS';
  }

  const likeBtn = qs('#fs-like-btn', scope);
  if (likeBtn) {
    const liked = state.likes.some((l) => l.id === track.id);
    likeBtn.classList.toggle('is-liked', liked);
    likeBtn.classList.toggle('is-active', liked);
    const icon = likeBtn.querySelector('i, svg');
    if (icon) icon.setAttribute('data-lucide', liked ? 'heart' : 'heart');
  }

  const playBtn = qs('#fs-play-btn', scope);
  if (playBtn) {
    const icon = playBtn.querySelector('i, svg');
    if (icon) icon.setAttribute('data-lucide', state.isPlaying ? 'pause' : 'play');
  }

  const shuffleBtn = qs('#fs-shuffle-btn', scope);
  if (shuffleBtn) {
    shuffleBtn.classList.toggle('is-active', Boolean(state.shuffle));
  }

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
    const icon = volBtn.querySelector('i, svg');
    if (icon) {
      let name = 'volume-2';
      if (state.muted || state.volume === 0) name = 'volume-x';
      else if (state.volume < 0.5) name = 'volume-1';
      icon.setAttribute('data-lucide', name);
    }
  }

  const volSlider = qs('#fs-volume-slider', scope);
  if (volSlider && document.activeElement !== volSlider) {
    volSlider.value = String(Math.round((state.muted ? 0 : state.volume) * 100));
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
  updateMiniPlayerUI();
  updateBottomPlayerUI();
  updateFullscreenUI();

  if (typeof window !== 'undefined' && typeof window.lucide?.createIcons === 'function') {
    try {
      window.lucide.createIcons();
    } catch (_err) {
      // ignore
    }
  }
}

function toggleQueueDrawer(force) {
  const drawer =
    qs('#queue-drawer') ||
    qs('.queue-drawer');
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

  if (anchorBtn && anchorBtn.getBoundingClientRect) {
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
      queue.addToQueue(track);
      showToast('Ditambahkan ke antrean', { type: 'success' });
      updateQueueDrawer();
    } else if (action === 'artist' && track) {
      window.location.hash = `#/search?q=${encodeURIComponent(track.artist)}`;
    } else if (action === 'album' && track) {
      window.location.hash = `#/search?q=${encodeURIComponent(track.album || track.title)}`;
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
                <p><strong>Judul:</strong> ${track.title}</p>
                <p><strong>Artis:</strong> ${track.artist}</p>
                <p><strong>Album:</strong> ${track.album || '-'}</p>
                <p><strong>Sumber:</strong> ${track.sourceLabel || track.source}</p>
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
        qs('[data-more-add-queue]', modalRoot)?.addEventListener('click', () => {
          queue.addToQueue(track);
          showToast('Ditambahkan ke antrean', { type: 'success' });
          modalRoot.classList.remove('is-open');
          modalRoot.innerHTML = '';
        });
      }
    }
  });

  if (typeof window !== 'undefined' && window.lucide?.createIcons) {
    window.lucide.createIcons();
  }
}

function handleSeekPointerDown(ev) {
  const trackEl = qs('#fs-seek-track') || ev.currentTarget;
  if (!trackEl) return;
  isScrubbing = true;
  trackEl.setPointerCapture?.(ev.pointerId);

  const updateFromEvent = (e) => {
    const rect = trackEl.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    scrubbingRatio = ratio;
    const { duration } = getState();
    const previewTime = ratio * (duration || 342);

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
    seek(scrubbingRatio * (duration || 342));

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
  const ratio = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
  const { duration } = getState();
  const preview = ratio * (duration || 342);

  tooltip.textContent = formatTime(preview);
  tooltip.style.left = `${(ratio * 100).toFixed(2)}%`;
  tooltip.classList.add('is-visible');
}

function handleSeekLeave() {
  const tooltip = qs('#fs-seek-tooltip');
  if (tooltip) tooltip.classList.remove('is-visible');
}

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
    const shareMod = await safeImport('./share.js');
    shareMod?.shareCurrentTrack?.();
  });

  qs('#fs-device-btn')?.addEventListener('click', async (ev) => {
    const dp = await safeImport('./device-picker.js');
    dp?.openDevicePopover?.(ev.currentTarget);
  });

  qs('#fs-sleep-btn')?.addEventListener('click', async (ev) => {
    const st = await safeImport('./sleep-timer.js');
    st?.openSleepPopover?.(ev.currentTarget);
  });

  // Queue autoplay toggle
  qs('#queue-autoplay-toggle')?.addEventListener('change', (ev) => {
    const checked = Boolean(ev.target.checked);
    queue.setAutoplaySimilar(checked);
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
    const val = Number(ev.target.value) / 100;
    setVolume(val);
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
    if (t) window.location.hash = `#/search?q=${encodeURIComponent(t.title)}`;
  });
  qs('#fs-artist')?.addEventListener('click', () => {
    const t = getState().currentTrack;
    if (t) window.location.hash = `#/search?q=${encodeURIComponent(t.artist)}`;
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
      const btn = ev.target.closest('[data-bp], button');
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
      if (ev.target.matches('input[type="range"].bp-volume, .bp-volume-slider')) {
        setVolume(Number(ev.target.value) / 100);
      }
    });
  }

  // Audio engine events
  audioEngine.on('timeupdate', (time) => {
    if (!isScrubbing) {
      const state = getState();
      setState({ currentTime: Number(time) || 0 });
      updateScrubberUI(state.currentTime, state.duration);
      lyrics.updateHighlight(state.currentTime);
      const progressEl = qs('#fs-seek-track');
      if (progressEl) {
        const dur = state.duration || 1;
        progressEl.setAttribute('aria-valuenow', String(Math.round((state.currentTime / dur) * 100)));
      }
    }
  });

  audioEngine.on('loadedmetadata', ({ duration }) => {
    if (duration > 0) {
      setState({ duration });
      syncUI();
    }
  });

  audioEngine.on('progress', (frac) => {
    setState({ buffered: frac });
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
    if (openPop && !openPop.contains(ev.target) && !ev.target.closest('#fs-more-btn, #fs-device-btn, #fs-sleep-btn')) {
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
    const dur =
      audioEngine.getDuration() > 0
        ? audioEngine.getDuration()
        : state.duration || state.currentTrack?.duration || 342;

    if (Math.abs(cur - state.currentTime) > 0.2) {
      setState({ currentTime: cur, duration: dur });
    } else if (dur !== state.duration) {
      setState({ duration: dur });
    }

    updateScrubberUI(cur, dur);
    lyrics.updateHighlight(cur);
  }, 250);
}