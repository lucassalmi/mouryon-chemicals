const KEY = 'moruyon.best';

export function loadBest(store) {
  try {
    const v = store?.getItem(KEY);
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  } catch { return null; }
}

export function saveBest(store, score) {
  const old = loadBest(store);
  const best = old == null ? score : Math.max(old, score);
  try { store?.setItem(KEY, String(best)); } catch {}
  return best;
}
