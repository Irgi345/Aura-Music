// js/queue.js
import { getState, setState, emit } from './state.js';

let originalOrder = null;

export function setQueue(tracks, startIndex = 0, options = {}) {
  const list = Array.isArray(tracks) ? [...tracks] : [];
  const { contextLabel = 'NOW PLAYING' } = options;
  const safeIdx =
    list.length === 0 ? 0 : Math.max(0, Math.min(startIndex, list.length - 1));

  originalOrder = null;
  setState({
    queue: list,
    queueIndex: safeIdx,
    contextLabel,
    shuffle: false
  });
  return list;
}

export function addToQueue(track) {
  if (!track) return;
  const { queue } = getState();
  const nextQueue = [...queue, track];
  setState({ queue: nextQueue });
}

export function removeAt(index) {
  const { queue, queueIndex } = getState();
  if (index < 0 || index >= queue.length) return;
  const nextQueue = queue.filter((_, i) => i !== index);
  let nextIndex = queueIndex;
  if (index < queueIndex) nextIndex = Math.max(0, queueIndex - 1);
  if (nextIndex >= nextQueue.length) nextIndex = Math.max(0, nextQueue.length - 1);
  setState({ queue: nextQueue, queueIndex: nextIndex });
}

export function reorder(from, to) {
  const { queue, queueIndex } = getState();
  if (
    from < 0 ||
    from >= queue.length ||
    to < 0 ||
    to >= queue.length ||
    from === to
  ) {
    return;
  }
  const nextQueue = [...queue];
  const [moved] = nextQueue.splice(from, 1);
  nextQueue.splice(to, 0, moved);

  let nextIndex = queueIndex;
  if (queueIndex === from) {
    nextIndex = to;
  } else if (from < queueIndex && to >= queueIndex) {
    nextIndex = queueIndex - 1;
  } else if (from > queueIndex && to <= queueIndex) {
    nextIndex = queueIndex + 1;
  }

  if (originalOrder) {
    const fromTrack = queue[from];
    const origFrom = originalOrder.indexOf(fromTrack);
    if (origFrom >= 0) {
      originalOrder.splice(origFrom, 1);
      originalOrder.splice(to, 0, fromTrack);
    }
  }

  setState({ queue: nextQueue, queueIndex: nextIndex });
}

export function getUpNext() {
  const { queue, queueIndex } = getState();
  return queue.slice(queueIndex + 1);
}

export function setAutoplaySimilar(bool) {
  const value = Boolean(bool);
  setState({ autoplaySimilar: value });
  const { settings } = getState();
  setState({ settings: { ...settings, autoplay: value } });
  return value;
}

function fisherYates(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function toggleShuffle() {
  const state = getState();
  if (!state.shuffle) {
    originalOrder = [...state.queue];
    const current = state.queue[state.queueIndex];
    const shuffled = fisherYates(state.queue);
    const newIndex = Math.max(0, shuffled.indexOf(current));
    setState({ shuffle: true, queue: shuffled, queueIndex: newIndex });
    return true;
  }

  if (originalOrder) {
    const current = state.queue[state.queueIndex];
    const restored = [...originalOrder];
    const newIndex = Math.max(0, restored.indexOf(current));
    originalOrder = null;
    setState({ shuffle: false, queue: restored, queueIndex: newIndex });
    return false;
  }

  setState({ shuffle: false });
  return false;
}

export function nextIndex(manual = true) {
  const { queue, queueIndex, repeat, shuffle } = getState();
  if (!queue || queue.length === 0) return 0;
  if (repeat === 'one' && !manual) return queueIndex;
  if (repeat === 'one' && manual) {
    return (queueIndex + 1) % queue.length;
  }
  if (shuffle && queue.length > 1) {
    let rand = queueIndex;
    let guard = 0;
    while (rand === queueIndex && guard < 10) {
      rand = Math.floor(Math.random() * queue.length);
      guard += 1;
    }
    return rand;
  }
  if (queueIndex + 1 < queue.length) {
    return queueIndex + 1;
  }
  if (repeat === 'all') {
    return 0;
  }
  return -1;
}

export function prevIndex() {
  const { queue, queueIndex, repeat } = getState();
  if (!queue || queue.length === 0) return 0;
  if (queueIndex > 0) return queueIndex - 1;
  if (repeat === 'all') return queue.length - 1;
  return 0;
}

export { emit };