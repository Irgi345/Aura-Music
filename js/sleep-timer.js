// js/sleep-timer.js
import { qs, formatTime, escapeHTML } from './utils.js';
import { showToast } from './toast.js';

let timerId = null;
let remainingSec = 0;
let mode = 'minutes';
let activeWrapper = null;

async function loadPartialHTML(path) {
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (_err) {
    return `
      <div class="popover-card popover-sleep">
        <div class="popover-header">Timer Tidur</div>
        <div class="popover-list">
          <button type="button" class="popover-item sleep-preset" data-minutes="15">15 Menit</button>
          <button type="button" class="popover-item sleep-preset" data-minutes="30">30 Menit</button>
          <button type="button" class="popover-item sleep-preset" data-minutes="45">45 Menit</button>
          <button type="button" class="popover-item sleep-preset" data-minutes="60">60 Menit</button>
          <button type="button" class="popover-item sleep-preset" data-minutes="end">Sampai Trek Habis</button>
        </div>
        <div class="popover-footer">
          <span id="sleep-status"></span>
          <button type="button" id="sleep-cancel" class="btn-ghost">Batalkan</button>
        </div>
      </div>
    `;
  }
}

function updateStatusUI() {
  const statusEl =
    qs('#sleep-status', activeWrapper) || qs('#sleep-status');
  const cancelEl =
    qs('#sleep-cancel', activeWrapper) || qs('#sleep-cancel');

  if (mode === 'minutes' && remainingSec > 0) {
    if (statusEl) {
      statusEl.textContent = `Timer: ${formatTime(remainingSec)} tersisa`;
      statusEl.classList.add('is-visible');
    }
    if (cancelEl) cancelEl.classList.add('is-visible');
  } else if (mode === 'end') {
    if (statusEl) {
      statusEl.textContent = 'Timer: akhir trek';
      statusEl.classList.add('is-visible');
    }
    if (cancelEl) cancelEl.classList.add('is-visible');
  }
}

async function triggerSleepEnd() {
  cancel();
  try {
    const mod = await import('./audio-engine.js');
    const engine = mod.audioEngine;
    if (engine) {
      await engine.fadeOut(2000);
      engine.pause();
    }
    const playerMod = await import('./player.js');
    if (playerMod && typeof playerMod.togglePlay === 'function') {
      const stateMod = await import('./state.js');
      if (stateMod.getState().isPlaying) {
        playerMod.togglePlay();
      }
    }
  } catch (_err) {
    // ignore
  }
  showToast('Timer tidur selesai', { type: 'info' });
}

export function start(minutesOrEnd) {
  cancel();

  if (minutesOrEnd === 'end' || minutesOrEnd === 0) {
    mode = 'end';
    remainingSec = 0;
    updateStatusUI();

    import('./audio-engine.js')
      .then((mod) => {
        const engine = mod.audioEngine;
        if (engine && typeof engine.on === 'function') {
          const onEnded = () => {
            engine.off?.('ended', onEnded);
            triggerSleepEnd();
          };
          engine.on('ended', onEnded);
        }
      })
      .catch(() => {});
    showToast('Timer tidur: sampai trek selesai', { type: 'info' });
    return;
  }

  const mins = Number(minutesOrEnd);
  if (!Number.isFinite(mins) || mins <= 0) return;

  mode = 'minutes';
  remainingSec = Math.round(mins * 60);
  updateStatusUI();

  timerId = setInterval(() => {
    remainingSec -= 1;
    if (remainingSec <= 0) {
      clearInterval(timerId);
      timerId = null;
      triggerSleepEnd();
      return;
    }
    updateStatusUI();
  }, 1000);

  showToast(`Timer tidur disetel ${mins} menit`, { type: 'info' });
}

export function cancel() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  remainingSec = 0;
  mode = 'minutes';
  const statusEl =
    qs('#sleep-status', activeWrapper) || qs('#sleep-status');
  const cancelEl =
    qs('#sleep-cancel', activeWrapper) || qs('#sleep-cancel');
  if (statusEl) {
    statusEl.textContent = '';
    statusEl.classList.remove('is-visible');
  }
  if (cancelEl) {
    cancelEl.classList.remove('is-visible');
  }
}

export function getRemaining() {
  return { mode, remainingSec };
}

export async function openSleepPopover(anchorBtn) {
  closeSleepPopover();
  const root = qs('#popover-root');
  if (!root) return;

  const html = await loadPartialHTML('html/popover-sleep.html');
  const wrapper = document.createElement('div');
  wrapper.className = 'popover-anchor-wrap';
  wrapper.dataset.popover = 'sleep';
  wrapper.innerHTML = html;
  root.appendChild(wrapper);
  activeWrapper = wrapper;

  const bindClick = (ev) => {
    const preset = ev.target.closest('.sleep-preset, [data-minutes]');
    if (preset) {
      const val = preset.getAttribute('data-minutes');
      if (val === 'end') start('end');
      else start(Number(val));
      return;
    }
    const cancelBtn = ev.target.closest('#sleep-cancel');
    if (cancelBtn) {
      cancel();
      showToast('Timer tidur dibatalkan', { type: 'info' });
    }
  };

  wrapper.addEventListener('click', bindClick);

  if (anchorBtn && typeof anchorBtn.getBoundingClientRect === 'function') {
    const rect = anchorBtn.getBoundingClientRect();
    const width = 260;
    wrapper.style.position = 'fixed';
    wrapper.style.left = `${Math.max(
      12,
      Math.min(rect.left - width / 2, window.innerWidth - width - 12)
    )}px`;
    wrapper.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 280)}px`;
  }
}

export function closeSleepPopover() {
  const root = qs('#popover-root');
  if (!root) return;
  const existing = qs('[data-popover="sleep"]', root);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
  activeWrapper = null;
}