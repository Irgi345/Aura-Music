// js/share.js
import { getState } from './state.js';
import { showToast } from './toast.js';

export async function shareCurrentTrack() {
  const { currentTrack } = getState();
  if (!currentTrack) return false;
  return shareTrack(currentTrack);
}

export async function shareTrack(track) {
  if (!track) return false;
  const title = `${track.title} — ${track.artist}`;
  const text = `${track.title} — ${track.artist}`;
  const base =
    typeof location !== 'undefined'
      ? `${location.origin}${location.pathname}`
      : '';
  const url = `${base}#/fullscreen?track=${encodeURIComponent(track.id)}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      showToast('Tautan trek dibagikan', { type: 'success' });
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return false;
      }
    }
  }

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast('Tautan trek disalin', { type: 'success' });
      return true;
    }
  } catch (_err) {
    // fallback textarea copy
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = `${text}\n${url}`;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('Tautan trek disalin', { type: 'success' });
    return true;
  } catch (_err) {
    showToast('Gagal menyalin tautan', { type: 'error' });
    return false;
  }
}