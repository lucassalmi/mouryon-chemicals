import { PRODUCTS, WRONG, WRONG_RATE, MAX_RECUSAS } from './config.js';

export function pickTruck(rng = Math.random, { forceSame } = {}) {
  if (forceSame) return forceSame;
  const r = rng();
  if (r < WRONG_RATE) {
    const w = Object.values(WRONG);
    return w[Math.min(w.length - 1, Math.floor((r / WRONG_RATE) * w.length))];
  }
  return (r - WRONG_RATE) / (1 - WRONG_RATE) < 0.5 ? PRODUCTS.H2SO4 : PRODUCTS.HCl;
}

export function pickCorrect(rng = Math.random) {
  return rng() < 0.5 ? PRODUCTS.H2SO4 : PRODUCTS.HCl;
}

export function pickNext(rng = Math.random, recusas = 0) {
  if (recusas < MAX_RECUSAS && rng() < WRONG_RATE) {
    const w = Object.values(WRONG);
    return w[Math.min(w.length - 1, Math.floor(rng() * w.length))];
  }
  return pickCorrect(rng);
}

export function createBag(n, rng = Math.random, { estado, salvar } = {}) {
  let saco = estado?.fila?.slice() ?? [], ultimo = estado?.ultimo ?? -1;
  return () => {
    if (!saco.length) {
      saco = [...Array(n).keys()];
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [saco[i], saco[j]] = [saco[j], saco[i]]; }
      if (n > 1 && saco[0] === ultimo) [saco[0], saco[1]] = [saco[1], saco[0]];
    }
    ultimo = saco.shift();
    salvar?.({ fila: saco.slice(), ultimo });
    return ultimo;
  };
}
