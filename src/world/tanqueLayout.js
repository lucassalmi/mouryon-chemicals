export const VISOR = { y0: 0.65, span: 1.4, alarme: 85, placa: { y0: 0.58, y1: 2.20, w: 0.36 }, tex: { w: 256, h: 1024, margem: 12 } };

export function visorY(pct) { return VISOR.y0 + Math.min(100, Math.max(0, pct)) / 100 * VISOR.span; }

export function visorPx(pct) { const { placa, tex } = VISOR; return (placa.y1 - visorY(pct)) / (placa.y1 - placa.y0) * tex.h; }

export function bundLayout({ cx, cz, size, t = 0.25, h = 1.0, gate = 1.0 }) {
  const m = size / 2, metade = (size - gate) / 2;
  const inteiras = [{ x: cx, z: cz + m, w: size, d: t }, { x: cx, z: cz - m, w: size, d: t }, { x: cx + m, z: cz, w: t, d: size }, { x: cx - m, z: cz, w: t, d: size }];
  return {
    walls: [-1, 1].map(s => ({ x: cx + s * (gate / 2 + metade / 2), z: cz + m, w: metade, d: t })).concat(inteiras.slice(1)),
    colliders: inteiras.map(p => ({ cx: p.x, cz: p.z, w: p.w + 0.1, d: p.d + 0.1, h })),
    gate: { x: cx, z: cz + m, w: gate },
  };
}
