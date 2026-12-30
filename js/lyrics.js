// js/lyrics.js
import { LYRICS_DB } from './config.js';
import { getState } from './state.js';
import { qs, escapeHTML } from './utils.js';

let activeContainer = null;
let activeLines = [];
let activeIndex = -1;
let pauseScrollUntil = 0;

export function parseLRC(lrc) {
  if (!lrc || typeof lrc !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]\s*(.*)/g;
  let match;
  while ((match = regex.exec(lrc)) !== null) {
    const min = parseInt(match[1], 10);
    const sec = parseInt(match[2], 10);
    const fracRaw = match[3] || '0';
    const frac = parseInt(fracRaw.padEnd(3, '0').slice(0, 3), 10) / 1000;
    const time = min * 60 + sec + frac;
    const text = (match[4] || '').trim();
    if (text.length > 0) {
      lines.push({ time, text });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  return lines;
}

export function loadForTrack(track) {
  if (!track) return [];
  const raw = LYRICS_DB[track.title];
  if (raw) {
    return parseLRC(raw);
  }

  const generic = [
    `${track.title}`,
    `${track.artist}`,
    `Album: ${track.album || 'Aura Collection'}`,
    `Source: ${track.sourceLabel || 'AUDIUS'}`,
    `Focus softly on the deep ambient wave`,
    `Let the minimal frequencies unfold`,
    `Drifting through the architectural sound`,
    `Holding stillness in the quiet glow`
  ];
  return generic.map((text, idx) => ({
    time: idx * 12,
    text
  }));
}

export function setupScrollPause(container) {
  if (!container) return;
  const setPause = () => {
    pauseScrollUntil = Date.now() + 3000;
  };
  container.addEventListener('wheel', setPause, { passive: true });
  container.addEventListener('touchstart', setPause, { passive: true });
  container.addEventListener('touchmove', setPause, { passive: true });
  container.addEventListener('scroll', setPause, { passive: true });
}

export function updateHighlight(time) {
  if (!activeContainer || !activeLines.length) return;
  const t = Number(time) || 0;

  let idx = -1;
  for (let i = 0; i < activeLines.length; i += 1) {
    if (t >= activeLines[i].time) idx = i;
    else break;
  }

  if (idx === activeIndex) return;
  activeIndex = idx;

  const nodes = activeContainer.querySelectorAll('.lyrics-line');
  nodes.forEach((node, i) => {
    if (i === idx) {
      node.classList.add('lyrics-line--active');
    } else {
      node.classList.remove('lyrics-line--active');
    }
  });

  if (idx >= 0 && nodes[idx]) {
    if (Date.now() >= pauseScrollUntil) {
      try {
        nodes[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (_err) {
        // ignore
      }
    }
  }
}

export function renderLyrics(container, lines, currentTime = 0) {
  if (!container) return;
  activeContainer = container;
  activeLines = Array.isArray(lines) ? lines : [];
  activeIndex = -1;
  container.innerHTML = '';

  setupScrollPause(container);

  activeLines.forEach((line, i) => {
    const p = document.createElement('p');
    p.className = 'lyrics-line';
    p.dataset.time = String(line.time);
    p.dataset.index = String(i);
    p.innerHTML = escapeHTML(line.text);
    p.addEventListener('click', async () => {
      try {
        const playerMod = await import('./player.js');
        if (playerMod && typeof playerMod.seek === 'function') {
          playerMod.seek(line.time);
        }
      } catch (_err) {
        // ignore
      }
    });
    container.appendChild(p);
  });

  updateHighlight(currentTime);

  // fallback untuk elemen lirik di fullscreen mobile & desktop
  const secondary = qs('#fs-lyrics-col .lyrics-scroll');
  if (secondary && secondary !== container) {
    secondary.innerHTML = container.innerHTML;
    secondary.querySelectorAll('.lyrics-line').forEach((p, i) => {
      p.addEventListener('click', async () => {
        try {
          const playerMod = await import('./player.js');
          playerMod.seek(activeLines[i].time);
        } catch (_err) {
          // ignore
        }
      });
    });
  }
}

export function refreshLyricsDOM(track, currentTime) {
  const lines = loadForTrack(track || getState().currentTrack);
  const primary =
    qs('#fs-lyrics-col .lyrics-list') ||
    qs('#fs-lyrics-list') ||
    qs('.fs-lyrics-col');
  if (primary) {
    renderLyrics(primary, lines, currentTime || 0);
  }
  return lines;
}