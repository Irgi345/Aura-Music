// js/audio-engine.js
import { RELIABLE_STREAMS } from '../provider/provider-config.js';
import { clamp, getFallbackArtwork } from './utils.js';

class AudioEngine {
  constructor() {
    this.audio = null;
    this.listeners = new Map();
    this.fadeTimer = null;
    this.bufferSimTimer = null;
    this.currentUrl = '';
    this.pendingLoadReject = null;
    this.fallbackAttempted = false;

    if (typeof Audio !== 'undefined') {
      this.audio = new Audio();
      this.audio.preload = 'metadata';
      this.audio.crossOrigin = 'anonymous';
      this.audio.volume = 0.8;
      this._bindNativeEvents();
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
      this._emit('timeupdate', this.audio.currentTime);
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this._emit('loadedmetadata', {
        duration: Number.isFinite(this.audio.duration)
          ? this.audio.duration
          : 0
      });
    });

    this.audio.addEventListener('durationchange', () => {
      if (Number.isFinite(this.audio.duration)) {
        this._emit('loadedmetadata', { duration: this.audio.duration });
      }
    });

    this.audio.addEventListener('waiting', () => this._emit('waiting'));
    this.audio.addEventListener('canplay', () => this._emit('canplay'));

    this.audio.addEventListener('progress', () => {
      const frac = this.getBufferedFraction();
      this._emit('progress', frac);
    });

    this.audio.addEventListener('ended', () => {
      this._stopBufferSim();
      this._emit('ended');
    });

    this.audio.addEventListener('play', () => this._emit('play'));
    this.audio.addEventListener('pause', () => this._emit('pause'));

    this.audio.addEventListener('error', () => {
      this._handleAudioError();
    });

    this._startBufferSim();
  }

  _startBufferSim() {
    if (this.bufferSimTimer) clearInterval(this.bufferSimTimer);
    this.bufferSimTimer = setInterval(() => {
      if (!this.audio) return;
      if (this.audio.paused) return;
      if (this.audio.buffered && this.audio.buffered.length > 0) {
        const frac = this.getBufferedFraction();
        if (frac > 0) {
          this._emit('progress', frac);
          return;
        }
      }
      // Kosmetik bila browser tidak memancarkan range buffered untuk stream
      const cur = this.getBufferedFraction();
      if (cur < 0.95) {
        this._emit('progress', Math.min(0.95, cur + 0.02));
      }
    }, 500);
  }

  _stopBufferSim() {
    if (this.bufferSimTimer) {
      clearInterval(this.bufferSimTimer);
      this.bufferSimTimer = null;
    }
  }

  async _handleAudioError() {
    if (this.fallbackAttempted || !this.audio) {
      this._emit('error', new Error('Audio playback failed'));
      return;
    }
    this.fallbackAttempted = true;

    let fallbackUrl = '';
    if (Array.isArray(RELIABLE_STREAMS) && RELIABLE_STREAMS.length > 0) {
      fallbackUrl =
        RELIABLE_STREAMS.find((u) => typeof u === 'string' && u !== this.currentUrl) ||
        RELIABLE_STREAMS[0];
    } else if (RELIABLE_STREAMS && typeof RELIABLE_STREAMS === 'object') {
      const vals = Object.values(RELIABLE_STREAMS).filter(
        (u) => typeof u === 'string' && u !== this.currentUrl
      );
      fallbackUrl = vals[0] || Object.values(RELIABLE_STREAMS)[0] || '';
    }

    if (!fallbackUrl) {
      this._emit('error', new Error('No fallback stream available'));
      return;
    }

    const wasPlaying = !this.audio.paused;
    this.currentUrl = fallbackUrl;
    this.audio.src = fallbackUrl;
    this.audio.load();

    if (wasPlaying) {
      try {
        await this.audio.play();
      } catch (_err) {
        // autoplay restriction
      }
    }
    this._emit('fallback', fallbackUrl);
  }

  load(url) {
    return new Promise((resolve, reject) => {
      if (!this.audio) {
        reject(new Error('Audio element unavailable'));
        return;
      }
      if (!url) {
        reject(new Error('Empty audio URL'));
        return;
      }

      this.currentUrl = url;
      this.fallbackAttempted = false;

      const onLoaded = () => {
        cleanup();
        resolve({
          duration: Number.isFinite(this.audio.duration)
            ? this.audio.duration
            : 0
        });
      };

      const onError = (err) => {
        cleanup();
        reject(err || new Error('Failed to load audio'));
      };

      const cleanup = () => {
        this.audio.removeEventListener('loadedmetadata', onLoaded);
        this.audio.removeEventListener('error', onError);
      };

      this.audio.addEventListener('loadedmetadata', onLoaded, { once: true });
      this.audio.addEventListener('error', onError, { once: true });

      try {
        this.audio.src = url;
        this.audio.load();
      } catch (err) {
        cleanup();
        reject(err);
      }
    });
  }

  async play() {
    if (!this.audio) return;
    try {
      await this.audio.play();
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        this._emit('error', err);
      }
    }
  }

  pause() {
    if (!this.audio) return;
    this.audio.pause();
  }

  async resume() {
    return this.play();
  }

  seek(sec) {
    if (!this.audio) return;
    const target = Math.max(0, Number(sec) || 0);
    try {
      if (Number.isFinite(this.audio.duration)) {
        this.audio.currentTime = Math.min(target, this.audio.duration);
      } else {
        this.audio.currentTime = target;
      }
    } catch (_err) {
      // ignore seek before metadata
    }
    this._emit('timeupdate', target);
  }

  setVolume(v) {
    const vol = clamp(v, 0, 1);
    if (this.audio) this.audio.volume = vol;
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
      const steps = Math.max(10, Math.floor(ms / 50));
      const stepMs = ms / steps;
      const startVol = this.audio.volume;
      let step = 0;

      if (this.fadeTimer) clearInterval(this.fadeTimer);
      this.fadeTimer = setInterval(() => {
        step += 1;
        const ratio = 1 - step / steps;
        this.audio.volume = Math.max(0, startVol * ratio);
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
        this.audio.volume = Math.min(1, step / steps);
        if (step >= steps) {
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }, stepMs);
    } catch (_err) {
      // fallback simple load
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