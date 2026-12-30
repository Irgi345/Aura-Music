// js/audio-engine.js
import * as utilsMod from './utils.js';

/* -------------------------------------------------------------------------- */
/* Safe helpers (fallback jika utils tidak mengekspor fungsi tertentu)        */
/* -------------------------------------------------------------------------- */

function clamp(value, min = 0, max = 1) {
  if (typeof utilsMod.clamp === 'function') {
    try {
      return utilsMod.clamp(value, min, max);
    } catch (_err) {
      // fallback lokal
    }
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function getFallbackArtwork() {
  if (typeof utilsMod.getFallbackArtwork === 'function') {
    try {
      const art = utilsMod.getFallbackArtwork();
      if (art) return art;
    } catch (_err) {
      // fallback lokal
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

const BUILTIN_FALLBACK_STREAMS = [
  'https://cdn.pixabay.com/download/audio/2022/10/25/audio_946bc4b0c0.mp3',
  'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
];

/* -------------------------------------------------------------------------- */
/* AudioEngine                                                                */
/* -------------------------------------------------------------------------- */

export class AudioEngine {
  constructor() {
    this.audio = null;
    this.listeners = new Map();
    this.fadeTimer = null;
    this.bufferSimTimer = null;
    this.currentUrl = '';
    this.fallbackAttempted = false;
    this._loadSeq = 0;
    this._pendingLoad = false;

    if (typeof Audio !== 'undefined') {
      this.audio = new Audio();
      this.audio.preload = 'metadata';
      // Jangan paksa crossOrigin='anonymous' agar stream tanpa header CORS tetap bisa diputar
      this.audio.volume = 0.8;
      this._bindNativeEvents();
      this._startBufferSim();
    }
  }

  _emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        console.error(`[audio-engine] listener ${event} error:`, err);
      }
    });
  }

  on(event, cb) {
    if (typeof cb !== 'function') return;
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(cb);
  }

  off(event, cb) {
    const set = this.listeners.get(event);
    if (!set) return;
    if (!cb) {
      set.clear();
      return;
    }
    set.delete(cb);
  }

  _bindNativeEvents() {
    if (!this.audio) return;

    this.audio.addEventListener('timeupdate', () => {
      this._emit('timeupdate', this.getCurrentTime());
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this._emit('loadedmetadata', { duration: this.getDuration() });
    });

    this.audio.addEventListener('durationchange', () => {
      if (Number.isFinite(this.audio.duration)) {
        this._emit('loadedmetadata', { duration: this.audio.duration });
      }
    });

    this.audio.addEventListener('waiting', () => this._emit('waiting'));
    this.audio.addEventListener('canplay', () => this._emit('canplay'));

    this.audio.addEventListener('progress', () => {
      this._emit('progress', this.getBufferedFraction());
    });

    this.audio.addEventListener('ended', () => {
      this._stopBufferSim();
      this._emit('ended');
    });

    this.audio.addEventListener('play', () => this._emit('play'));
    this.audio.addEventListener('pause', () => this._emit('pause'));

    this.audio.addEventListener('error', () => {
      // Jika sedang dalam proses load(), biarkan load() yang reject agar tidak dobel fallback
      if (this._pendingLoad) return;
      this._handleAudioError();
    });
  }

  _startBufferSim() {
    this._stopBufferSim();
    this.bufferSimTimer = setInterval(() => {
      if (!this.audio || this.audio.paused) return;
      const frac = this.getBufferedFraction();
      if (frac > 0) {
        this._emit('progress', frac);
        return;
      }
      const simulated = Math.min(0.95, frac + 0.02);
      this._emit('progress', simulated);
    }, 500);
  }

  _stopBufferSim() {
    if (this.bufferSimTimer) {
      clearInterval(this.bufferSimTimer);
      this.bufferSimTimer = null;
    }
  }

  async _getFallbackStreams() {
    // Hindari static import ke file yang belum tentu ada.
    const candidates = [
      '../provider/provider-config.js',
      '../provider/fallback.js',
      '../provider/curated.js'
    ];

    for (const path of candidates) {
      try {
        const mod = await import(path);
        const reliable =
          mod?.RELIABLE_STREAMS ||
          mod?.FALLBACK_STREAMS ||
          mod?.default?.RELIABLE_STREAMS;
        if (Array.isArray(reliable) && reliable.length > 0) {
          return reliable.filter((u) => typeof u === 'string' && u.trim());
        }
        if (reliable && typeof reliable === 'object') {
          const vals = Object.values(reliable).filter(
            (u) => typeof u === 'string' && u.trim()
          );
          if (vals.length > 0) return vals;
        }
      } catch (_err) {
        // lanjut kandidat berikutnya
      }
    }

    return BUILTIN_FALLBACK_STREAMS;
  }

  async _handleAudioError() {
    if (this.fallbackAttempted || !this.audio) {
      this._emit('error', new Error('Audio playback failed'));
      return;
    }
    this.fallbackAttempted = true;

    const streams = await this._getFallbackStreams();
    const fallbackUrl =
      streams.find((u) => u !== this.currentUrl) || streams[0] || '';

    if (!fallbackUrl) {
      this._emit('error', new Error('No fallback stream available'));
      return;
    }

    const wasPlaying = !this.audio.paused;
    this.currentUrl = fallbackUrl;

    try {
      this.audio.src = fallbackUrl;
      this.audio.load();
      if (wasPlaying) {
        await this.audio.play().catch(() => {});
      }
      this._emit('fallback', fallbackUrl);
    } catch (err) {
      this._emit('error', err instanceof Error ? err : new Error('Fallback failed'));
    }
  }

  load(url) {
    return new Promise((resolve, reject) => {
      if (!this.audio) {
        reject(new Error('Audio element unavailable'));
        return;
      }
      if (!url || typeof url !== 'string') {
        reject(new Error('Empty audio URL'));
        return;
      }

      const seq = ++this._loadSeq;
      this.currentUrl = url;
      this.fallbackAttempted = false;
      this._pendingLoad = true;

      let settled = false;
      let timeoutId = null;

      const cleanup = () => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        this.audio.removeEventListener('loadedmetadata', onReady);
        this.audio.removeEventListener('canplay', onReady);
        this.audio.removeEventListener('error', onError);
        if (seq === this._loadSeq) {
          this._pendingLoad = false;
        }
      };

      const finishResolve = () => {
        if (settled || seq !== this._loadSeq) return;
        settled = true;
        cleanup();
        resolve({ duration: this.getDuration() });
      };

      const finishReject = (err) => {
        if (settled || seq !== this._loadSeq) return;
        settled = true;
        cleanup();
        reject(err instanceof Error ? err : new Error('Failed to load audio'));
      };

      const onReady = () => finishResolve();
      const onError = () => finishReject(new Error('Failed to load audio'));

      timeoutId = setTimeout(() => {
        finishReject(new Error('Audio load timeout'));
      }, 15000);

      this.audio.addEventListener('loadedmetadata', onReady, { once: true });
      this.audio.addEventListener('canplay', onReady, { once: true });
      this.audio.addEventListener('error', onError, { once: true });

      try {
        this.audio.src = url;
        this.audio.load();

        // Jika metadata sudah tersedia dari cache (readyState >= 1)
        if (this.audio.readyState >= 1 && Number.isFinite(this.audio.duration)) {
          // tunggu microtask agar event tidak bentrok
          setTimeout(() => finishResolve(), 0);
        }
      } catch (err) {
        finishReject(err);
      }
    });
  }

  async play() {
    if (!this.audio) return;
    try {
      await this.audio.play();
    } catch (err) {
      // AbortError wajar saat ganti track cepat; jangan dianggap error fatal
      if (err && err.name !== 'AbortError') {
        this._emit('error', err);
      }
    }
  }

  pause() {
    if (!this.audio) return;
    try {
      this.audio.pause();
    } catch (_err) {
      // ignore
    }
  }

  async resume() {
    return this.play();
  }

  seek(sec) {
    if (!this.audio) return;
    const target = Math.max(0, Number(sec) || 0);
    try {
      const dur = this.getDuration();
      this.audio.currentTime = dur > 0 ? Math.min(target, dur) : target;
    } catch (_err) {
      // ignore seek sebelum metadata
    }
    this._emit('timeupdate', target);
  }

  setVolume(v) {
    const vol = clamp(v, 0, 1);
    if (this.audio) {
      try {
        this.audio.volume = vol;
      } catch (_err) {
        // ignore
      }
    }
    this._emit('volumechange', vol);
    return vol;
  }

  setMuted(muted) {
    const val = Boolean(muted);
    if (this.audio) this.audio.muted = val;
    this._emit('mutechange', val);
    return val;
  }

  fadeOut(ms = 2000) {
    return new Promise((resolve) => {
      if (!this.audio) {
        resolve();
        return;
      }
      const safeMs = Math.max(100, Number(ms) || 2000);
      const steps = Math.max(10, Math.floor(safeMs / 50));
      const stepMs = safeMs / steps;
      const startVol = this.audio.volume;
      let step = 0;

      if (this.fadeTimer) clearInterval(this.fadeTimer);
      this.fadeTimer = setInterval(() => {
        if (!this.audio) {
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
          resolve();
          return;
        }
        step += 1;
        const ratio = 1 - step / steps;
        this.audio.volume = clamp(startVol * ratio, 0, 1);
        if (step >= steps) {
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
          this.audio.pause();
          resolve();
        }
      }, stepMs);
    });
  }

  async crossfadeTo(url, ms = 2000) {
    try {
      await this.fadeOut(Math.max(200, ms / 2));
      await this.load(url);
      if (this.audio) this.audio.volume = 0;
      await this.play();

      const steps = Math.max(10, Math.floor(ms / 50));
      const stepMs = ms / steps;
      let step = 0;
      if (this.fadeTimer) clearInterval(this.fadeTimer);
      this.fadeTimer = setInterval(() => {
        step += 1;
        if (!this.audio) return;
        this.audio.volume = clamp(step / steps, 0, 1);
        if (step >= steps) {
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }, stepMs);
    } catch (_err) {
      try {
        await this.load(url);
        await this.play();
      } catch (_e2) {
        // ignore
      }
    }
  }

  getAudioElement() {
    return this.audio;
  }

  getCurrentTime() {
    if (!this.audio) return 0;
    return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : 0;
  }

  getDuration() {
    if (!this.audio) return 0;
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  getBufferedFraction() {
    if (!this.audio) return 0;
    try {
      const buffered = this.audio.buffered;
      const cur = this.audio.currentTime || 0;
      const dur = this.getDuration();
      if (buffered && buffered.length > 0 && dur > 0) {
        for (let i = 0; i < buffered.length; i += 1) {
          if (buffered.start(i) <= cur && cur <= buffered.end(i)) {
            return clamp(buffered.end(i) / dur, 0, 1);
          }
        }
        return clamp(buffered.end(buffered.length - 1) / dur, 0, 1);
      }
    } catch (_err) {
      // ignore
    }
    return 0;
  }
}

export const audioEngine = new AudioEngine();
export { getFallbackArtwork };