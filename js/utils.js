// js/utils.js
import { makeMonoArtwork as providerMonoArtwork } from '../provider/provider-config.js';

export function clamp(n, min, max) {
  const num = Number(n);
  if (Number.isNaN(num)) return min;
  return Math.min(Math.max(num, min), max);
}

export function formatTime(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatTotalDuration(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function debounce(fn, ms = 300) {
  let timer = null;
  return function debounced(...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, ms);
  };
}

export function throttle(fn, ms = 200) {
  let last = 0;
  let timer = null;
  return function throttled(...args) {
    const now = Date.now();
    const remaining = ms - (now - last);
    if (remaining <= 0) {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      last = now;
      fn.apply(this, args);
    } else if (!timer) {
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn.apply(this, args);
      }, remaining);
    }
  };
}

export function qs(sel, root = document) {
  if (!root || typeof root.querySelector !== 'function') return null;
  return root.querySelector(sel);
}

export function qsa(sel, root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];
  return Array.from(root.querySelectorAll(sel));
}

export function escapeHTML(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`;
}

export function hashStr(str) {
  const s = String(str || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function makeMonoArtwork(seed, label) {
  try {
    if (typeof providerMonoArtwork === 'function') {
      return providerMonoArtwork(seed, label);
    }
  } catch (_err) {
    // fallback below
  }
  const hue = hashStr(seed) % 360;
  const initials = escapeHTML(String(label || 'AURA').slice(0, 2).toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="hsl(${hue}, 16%, 14%)"/>
        <stop offset="100%" stop-color="hsl(${(hue + 40) % 360}, 20%, 5%)"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <rect x="22" y="22" width="356" height="356" rx="24" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
    <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="rgba(255,255,255,0.82)" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="84" letter-spacing="4">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function getFallbackArtwork() {
  if (typeof window !== 'undefined' && window.__AURA_FALLBACK_ART__) {
    return window.__AURA_FALLBACK_ART__;
  }
  return makeMonoArtwork('aura-fallback', 'AURA');
}

export function attachImageFallback(img) {
  if (!img) return;
  img.onerror = function handleImgError() {
    this.onerror = null;
    this.src = getFallbackArtwork();
  };
  if (img.complete && img.naturalWidth === 0 && img.src) {
    img.onerror();
  }
}

export function hydrateImageFallbacks(root = document) {
  qsa('img', root).forEach(attachImageFallback);
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isMobile() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(max-width: 768px)').matches;
}