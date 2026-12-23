export function subpassos(dt, hMax = 1 / 60, nMax = 4) {
  if (!(dt > 0)) return { n: 0, h: 0 };
  const n = Math.min(nMax, Math.max(1, Math.ceil(dt / hMax - 0.05)));
  return { n, h: Math.min(dt / n, 1 / 30) };
}

export const suave = (k, dt) => 1 - (1 - Math.min(1, k / 60)) ** (dt * 60);

export const amortece = (f, h, ref = 1 / 120) => f ** (h / ref);
