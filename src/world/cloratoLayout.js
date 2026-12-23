export const UNIT = { x: -1, z: -48, W: 18, D: 11, floors: [5.06, 10.06, 15.06] };
export const COLS_X = [-9, -3, 3, 9];
export const COLS_Z = [-5.5, 5.5];
export const PLAYER_R = 0.35;

export const COLUMN = { b: 0.35, d: 0.35, tf: 0.022, tw: 0.014, h: 15.5 };
export const BEAM = { b: 0.15, d: 0.3, tf: 0.012, tw: 0.008 };
export const BASE_PLATE = { w: 0.5, t: 0.015 };
export const ROOF = { top: 15.06, t: 0.2 };
export const SLAB = { ys: [5, 10], t: 0.12, sobra: 0.4 };
export const LANDING_T = 0.1;
export const LANDINGS = [
  { x0: 9.19, x1: 11.5, z0: -4.45, z1: -3.25, y: 5.06, farZ: -4.42 },
  { x0: 9.19, x1: 11.5, z0: 3.25, z1: 4.45, y: 10.06, farZ: 4.42 },
  { x0: 9.19, x1: 10.29, z0: -4.45, z1: -3.25, y: 15.06, farZ: -4.42 },
];

export const FLOOR_BOTTOMS = [4.94, 9.94, ROOF.top - ROOF.t];
export const TRAYS = [-4.9, 4.9].map(z => ({ z, x0: -8.5, x1: 8.5 }));
export const LAMPS = [
  ...[-7, 0, 6.5].flatMap(x => [-3, 3].map(z => ({ tipo: 'redonda', x, z }))),
  { tipo: 'calha', x: -2.5, z: -4 }, { tipo: 'calha', x: 3, z: 4 },
];

export const STAIR = { col: [9.74, 10.95], zb: 3.25, east: 11.5, half: 0.58, steps: 26, tread: 0.26, saida: 0.6 };
export const FLIGHTS = [
  { xc: 9.74, dir: -1, y0: 0, rise: 5.06, zb: 3.25 },
  { xc: 10.95, dir: 1, y0: 5.06, rise: 5.0, zb: -3.25 },
  { xc: 9.74, dir: -1, y0: 10.06, rise: 5.0, zb: 3.25 },
];

const FX = UNIT.W / 2 + 0.2 - 0.3, FZ = UNIT.D / 2 + 0.2 - 0.3;
const piso = { minX: -FX, maxX: FX, minZ: -FZ, maxZ: FZ };
const patamar = (zMin, zMax, xMax) => ({ minX: FX - 0.4, maxX: xMax - 0.3, minZ: zMin + 0.25, maxZ: zMax - 0.1 });
export const PATAMARES = { 5: [piso, patamar(-4.45, -3.32, STAIR.east)], 10: [piso, patamar(3.32, 4.45, STAIR.east)], 15: [piso, patamar(-4.45, -3.32, STAIR.col[0] + 0.55)] };

export function pisoColliders() {
  const caixa = (x0, x1, z0, z1, y0, h) => ({ type: 'box', cx: UNIT.x + (x0 + x1) / 2, cz: UNIT.z + (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, rot: 0, y0, h, kind: 'piso', soCamera: true });
  const x = (UNIT.W + SLAB.sobra) / 2, z = (UNIT.D + SLAB.sobra) / 2;
  return [
    ...SLAB.ys.map(y => caixa(-x, x, -z, z, y - SLAB.t / 2, SLAB.t)),
    caixa(-x, x, -z, z, ROOF.top - ROOF.t, ROOF.t),
    ...LANDINGS.map(l => caixa(l.x0, l.x1, l.z0, l.z1, l.y - LANDING_T, LANDING_T)),
  ];
}

export const UNIT_GAPS = { 5: [-4.35, -3.35], 10: [3.35, 4.35], 15: [-4.35, -3.35] };

export const BRACE = [[-8.8, -3.2], [3.2, 8.8]];

export const VIEWS = {
  frente: { pos: [-1, 8, -24], look: [-1, 7.5, -48] },
  cima: { pos: [1, 45, -47.9], look: [1, 0, -48] },
  daBaia: { pos: [-1, 1.7, -17], look: [-1, 8, -48] },
};

const rect = (id, andar, x0, x1, z0, z1, h) => ({ id, andar, rect: { x0, x1, z0, z1 }, h });
const circle = (id, andar, x, z, r, h) => ({ id, andar, circle: { x, z, r }, h });

export const RECALQUE = [[-2.6, 0.86, 0], [-2.6, 5.8, 0], [-2.6, 5.8, 2.5], [-0.5, 5.8, 2.5]];
export const TUBOS = {
  a: [[3.4, 6.5, 2.5], [3.4, 9.3, 2.5], [-3, 9.3, 2.5], [-3, 9.3, 0], [-3.7, 9.3, 0]],
  b: [[3.4, 6.5, -2.5], [3.4, 11, -2.5], [4, 11, -2.5], [4, 11, -1]],
};
const path = (id, andar, pts, w) => ({ id, andar, path: pts, w });

export const EQUIP = [
  circle('tanquePulmao', 0, -5, 0, 1.2, 4.3),
  rect('bomba', 0, -2.975, -2.225, -1.0, 0.5, 0.9),
  rect('succao', 0, -3.925, -2.975, -0.22, 0.22, 0.85),
  rect('paineis', 0, -1.3, 1.3, -5.45, -4.95, 2.0),
  rect('manifold', 0, 4.6, 7.6, -0.2, 0.5, 1.4),
  circle('subida', 0, -2.6, 0, 0.1, 5),
  rect('caixaPassagemO', 0, -3.125, -2.875, -5.33, -5.2, 1.6),
  rect('caixaPassagemL', 0, 2.875, 3.125, -5.33, -5.2, 1.6),
  circle('vasoInox', 5, -5, 0, 1.3),
  rect('trocadorN', 5, -0.5, 4.5, -3.1, -1.9),
  rect('trocadorS', 5, -0.5, 4.5, 1.9, 3.1),
  circle('vasoInox', 10, -5, 0, 1.3),
  circle('vasoBranco', 10, 4, 0, 1.0),
  circle('vasoBranco', 15, 4, 0, 1.0),
  circle('tuboInox', 15, -5, 0, 0.5),
  rect('tuboLaranja', 15, -5.5, 4.5, -0.15, 0.15),
  path('recalque', 5, RECALQUE.slice(1).map(([x, , z]) => [x, z]), 0.14),
  rect('bocaVisita', 5, -6.65, -6.25, -0.35, 0.35),
  rect('caixaEl1', 5, -0.75, -0.25, -4.75, -4.45),
  rect('caixaEl2', 5, 6.25, 6.75, -4.75, -4.45),
  rect('valvulaInoxN', 10, -5.3, -4.7, -1.8, -1.25),
  rect('valvulaInoxS', 10, -5.3, -4.7, 1.25, 1.8),
  path('tuboB', 10, [[3.4, -2.5], [4, -2.5], [4, -1]], 0.1),
  circle('respiroNO', 15, -5.9, -4.9, 0.25),
  circle('respiroSE', 15, 6.1, 5.1, 0.25),
  path('eletroduto1', 15, [[1.3, -5.3], [2.6, -5.3], [2.6, -0.6], [3.2, -0.6]], 0.05),
  path('eletroduto2', 15, [[4.8, 5.45], [8.7, 5.45]], 0.05),
  rect('caixaR1', 15, 1.15, 1.45, -5.45, -5.15),
  rect('caixaR2', 15, 2.45, 2.75, -1.35, -1.05),
  rect('caixaR3', 15, 4.65, 4.95, 5.3, 5.6),
  ...[5, 10, 15].flatMap(k => COLS_X.flatMap(x => COLS_Z.map(z => rect('coluna', k, x - COLUMN.b / 2, x + COLUMN.b / 2, z - COLUMN.d / 2, z + COLUMN.d / 2)))),
];

const emVolta = (id, x, z, hx, hz) => ({ id, x, z, rect: { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz } });
export const LADO_DE_FORA = [
  emVolta('coneO', -2.6, 7.0, 0.16, 0.16), emVolta('coneL', 2.6, 7.0, 0.16, 0.16),
  emVolta('calcoO', -3.3, 6.9, 0.22, 0.14), emVolta('calcoL', 3.3, 6.9, 0.22, 0.14),
  emVolta('valvulaVerde', 7.7, 7.0, 0.5, 0.1),
];

export function equipShapes(andar) {
  return EQUIP.filter(e => e.andar === andar).flatMap(e => (!e.path ? [e] : e.path.slice(1).map(([x, z], i) => {
    const [x0, z0] = e.path[i], h = e.w / 2;
    return { id: e.id, andar, rect: { x0: Math.min(x, x0) - h, x1: Math.max(x, x0) + h, z0: Math.min(z, z0) - h, z1: Math.max(z, z0) + h } };
  })));
}

export function muretaSegments() {
  const seg = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
  return [
    seg(-10.0, -2.0, 6.3, 6.5), seg(2.0, 8.7, 6.3, 6.5),
    seg(-10.0, 8.7, -6.5, -6.3),
    seg(-10.0, -9.8, -6.5, 6.5),
    seg(8.5, 8.7, -6.5, 6.5),
  ];
}

export function railPosts(andar) {
  const x = UNIT.W / 2 + 0.2, z = UNIT.D / 2 + 0.2, [g0, g1] = UNIT_GAPS[andar];
  const linha = (a, b) => { const n = Math.ceil((b - a) / 1.5); return Array.from({ length: n + 1 }, (_, i) => (i === n ? b : a + ((b - a) * i) / n)); };
  const out = [];
  for (const v of linha(-x, x)) out.push([v, -z], [v, z]);
  for (const v of linha(-z, z).slice(1, -1)) out.push([-x, v]);
  for (const v of [...linha(-z, g0).slice(1), ...linha(g1, z).slice(0, -1)]) out.push([x, v]);
  return out;
}
