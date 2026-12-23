export const MOLA = { w: 18, z: 0.9 };

export function createSpring({ w, z } = MOLA) {
  const s = {
    x: 0, v: 0,
    step(target, dt) {
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < n; i++) { s.v += (w * w * (target - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h; }
      return s.x;
    },
    reset(x = 0) { s.x = x; s.v = 0; },
  };
  return s;
}
