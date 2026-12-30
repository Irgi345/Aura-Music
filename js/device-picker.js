// js/device-picker.js
import { qs, escapeHTML } from './utils.js';
import { showToast } from './toast.js';

let activeAnchorId = null;
let outsideHandler = null;

async function loadPartialHTML(path) {
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (_err) {
    return `
      <div class="popover-card popover-device">
        <div class="popover-header">
          <span>Perangkat Audio</span>
        </div>
        <div class="popover-list" data-device-list>
          <button type="button" class="popover-item is-selected" data-device-id="default">
            <span>This Web Browser</span>
          </button>
        </div>
      </div>
    `;
  }
}

export async function enumerateDevices() {
  const fallback = [
    { deviceId: 'default', label: 'This Web Browser', isDefault: true }
  ];

  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== 'function'
  ) {
    return fallback;
  }

  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const outputs = all
      .filter((d) => d.kind === 'audiooutput')
      .map((d, idx) => ({
        deviceId: d.deviceId || `audio-${idx}`,
        label: d.label || `Audio Output ${idx + 1}`,
        isDefault: d.deviceId === 'default' || idx === 0
      }));

    if (!outputs.length) {
      return fallback;
    }
    return outputs;
  } catch (_err) {
    return fallback;
  }
}

export async function selectDevice(id) {
  const devices = await enumerateDevices();
  const chosen =
    devices.find((d) => d.deviceId === id) || devices[0] || {
      deviceId: 'default',
      label: 'This Web Browser'
    };

  let applied = false;
  try {
    const mod = await import('./audio-engine.js');
    const audioEl = mod.audioEngine?.getAudioElement?.();
    if (audioEl && typeof audioEl.setSinkId === 'function') {
      await audioEl.setSinkId(chosen.deviceId === 'default' ? '' : chosen.deviceId);
      applied = true;
    }
  } catch (_err) {
    applied = false;
  }

  if (!applied) {
    // Browser tidak mendukung setSinkId atau izin belum diberikan
  }

  showToast(`Perangkat: ${chosen.label}`, { type: 'success' });
  closeDevicePopover();
  return chosen;
}

export async function openDevicePopover(anchorBtn) {
  closeDevicePopover();

  const root = qs('#popover-root');
  if (!root) return;

  const html = await loadPartialHTML('html/popover-device.html');
  const devices = await enumerateDevices();

  let wrapper = document.createElement('div');
  wrapper.className = 'popover-anchor-wrap';
  wrapper.dataset.popover = 'device';
  wrapper.innerHTML = html;
  root.appendChild(wrapper);

  const listEl =
    qs('[data-device-list]', wrapper) ||
    qs('.popover-list', wrapper) ||
    wrapper;

  listEl.innerHTML = devices
    .map(
      (d, idx) => `
      <button type="button" class="popover-item${idx === 0 ? ' is-selected' : ''}" data-device-id="${escapeHTML(d.deviceId)}">
        <span>${escapeHTML(d.label)}</span>
      </button>
    `
    )
    .join('');

  listEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-device-id]');
    if (!btn) return;
    const id = btn.getAttribute('data-device-id');
    selectDevice(id);
  });

  if (anchorBtn && typeof anchorBtn.getBoundingClientRect === 'function') {
    const rect = anchorBtn.getBoundingClientRect();
    wrapper.style.position = 'fixed';
    const popWidth = 260;
    const left = Math.min(
      Math.max(12, rect.left - popWidth / 2),
      window.innerWidth - popWidth - 12
    );
    const top = Math.min(rect.bottom + 8, window.innerHeight - 220);
    wrapper.style.left = `${left}px`;
    wrapper.style.top = `${top}px`;
    activeAnchorId = anchorBtn.id || null;
  }

  outsideHandler = (ev) => {
    if (!root.contains(ev.target)) {
      closeDevicePopover();
    }
  };
  setTimeout(() => {
    document.addEventListener('pointerdown', outsideHandler, { once: true });
  }, 0);
}

export function closeDevicePopover() {
  if (outsideHandler) {
    document.removeEventListener('pointerdown', outsideHandler);
    outsideHandler = null;
  }
  const root = qs('#popover-root');
  if (!root) return;
  const existing = qs('[data-popover="device"]', root);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
  activeAnchorId = null;
}