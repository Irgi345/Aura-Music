// js/shortcuts.js
let bound = false;

export function initShortcuts() {
  if (bound || typeof window === 'undefined') return;
  bound = true;

  window.addEventListener('keydown', async (ev) => {
    const target = ev.target;
    if (target) {
      const tag = (target.tagName || '').toUpperCase();
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      ) {
        return;
      }
    }

    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

    if (ev.code === 'Space') {
      ev.preventDefault();
      try {
        const playerMod = await import('./player.js');
        playerMod.togglePlay();
      } catch (_err) {
        // ignore
      }
      return;
    }

    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      try {
        const playerMod = await import('./player.js');
        playerMod.seekBy(-5);
      } catch (_err) {
        // ignore
      }
      return;
    }

    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      try {
        const playerMod = await import('./player.js');
        playerMod.seekBy(5);
      } catch (_err) {
        // ignore
      }
      return;
    }

    if (ev.key === 'm' || ev.key === 'M' || ev.code === 'KeyM') {
      ev.preventDefault();
      try {
        const playerMod = await import('./player.js');
        playerMod.toggleMute();
      } catch (_err) {
        // ignore
      }
    }
  });
}