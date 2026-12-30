// js/mediasession.js
export function initMediaSession() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return false;
  }
  return true;
}

export function updateMetadata(track) {
  if (
    !track ||
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    typeof window.MediaMetadata !== 'function'
  ) {
    return;
  }

  try {
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: track.title || 'Unknown Title',
      artist: track.artist || 'Unknown Artist',
      album: track.album || 'Aura Music',
      artwork: [
        {
          src: track.artwork || window.__AURA_FALLBACK_ART__ || '',
          sizes: '512x512',
          type: 'image/png'
        }
      ]
    });
  } catch (_err) {
    // ignore
  }
}

export function updatePlaybackState(isPlaying) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  } catch (_err) {
    // ignore
  }
}

export function bindActions(handlers = {}) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

  const set = (action, fn) => {
    if (typeof fn !== 'function') return;
    try {
      navigator.mediaSession.setActionHandler(action, fn);
    } catch (_err) {
      // action tidak didukung
    }
  };

  set('play', handlers.play);
  set('pause', handlers.pause);
  set('previoustrack', handlers.prev);
  set('nexttrack', handlers.next);

  if (typeof handlers.seek === 'function') {
    set('seekto', (details) => {
      if (details && typeof details.seekTime === 'number') {
        handlers.seek(details.seekTime);
      }
    });
  }

  set('seekbackward', () => {
    if (typeof handlers.seek === 'function' && handlers.currentTime) {
      handlers.seek(Math.max(0, handlers.currentTime() - 10));
    }
  });

  set('seekforward', () => {
    if (typeof handlers.seek === 'function' && handlers.currentTime) {
      handlers.seek(handlers.currentTime() + 10);
    }
  });
}