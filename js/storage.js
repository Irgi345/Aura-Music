// js/storage.js
import { STORAGE_PREFIX } from './config.js';

function fullKey(key) {
  return `${STORAGE_PREFIX}${key}`;
}

export function get(key, fallback = null) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(fullKey(key));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (_err) {
    return fallback;
  }
}

export function set(key, value) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(fullKey(key), JSON.stringify(value));
    return true;
  } catch (_err) {
    return false;
  }
}

export function remove(key) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.removeItem(fullKey(key));
    return true;
  } catch (_err) {
    return false;
  }
}

export function clearAll() {
  try {
    if (typeof localStorage === 'undefined') return false;
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    return true;
  } catch (_err) {
    return false;
  }
}

export function getStorageBytes() {
  try {
    if (typeof localStorage === 'undefined') return 0;
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        const v = localStorage.getItem(k) || '';
        bytes += (k.length + v.length) * 2;
      }
    }
    return bytes;
  } catch (_err) {
    return 0;
  }
}