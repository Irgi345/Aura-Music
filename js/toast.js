// js/toast.js
import { qs, escapeHTML } from './utils.js';

const activeToasts = [];
const MAX_TOASTS = 3;

export function showToast(message, options = {}) {
  const { type = 'info', duration = 2400 } = options;
  const root = qs('#toast-root');
  const text = escapeHTML(message || '');

  if (!root) {
    return null;
  }

  while (activeToasts.length >= MAX_TOASTS) {
    const oldest = activeToasts.shift();
    if (oldest && oldest.parentNode) {
      oldest.parentNode.removeChild(oldest);
    }
  }

  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.textContent = text;

  root.appendChild(el);
  activeToasts.push(el);

  const remove = () => {
    const idx = activeToasts.indexOf(el);
    if (idx >= 0) activeToasts.splice(idx, 1);
    el.classList.add('toast--hide');
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 220);
  };

  const timer = setTimeout(remove, duration);
  el.addEventListener('click', () => {
    clearTimeout(timer);
    remove();
  });

  return el;
}