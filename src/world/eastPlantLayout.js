export const STREETS = {
  R5: { x0: 88, x1: 130, z0: 10, z1: 17.5 },
};
export const ENVELOPE = { x0: 48, x1: 130, z0: -130, z1: 17.5 };

export const PROTECTED = [
  { nome: 'FABRICA', rect: { x0: -44, x1: 44, z0: -64, z1: 17.5 } },
  { nome: 'GRUPO_B', rect: { x0: 53, x1: 86, z0: -92, z1: 9.5 } },
  { nome: 'RUA_PRINCIPAL', rect: { x0: -130, x1: 130, z0: 17.5, z1: 26.5 } },
];

const A = (id, nome, emblema, x0, x1, z0, z1, hMin, hMax) => ({ id, nome, emblema, x0, x1, z0, z1, hMin, hMax });
export const AREAS = [
  A('fila', null, null, 48, 88, 10, 17.5, 3.0, 4.2),
  A('patio', 'PÁTIO DE CARRETAS', 'processo', 90, 130, -12, 9.5, 4.2, 4.6),
  A('acetico', 'UNIDADE ÁCIDO ACÉTICO', 'processo', 92, 128, -50, -14, 46.3, 47.0),
  A('torre', null, null, 94, 126, -91, -59, 39.9, 40.5),
  A('subestacao', null, null, 92, 128, -130, -100, 15, 15.6),
];
export const PARTS_H = { ruas: [0.01, 0.05] };

export const QUEUE = [
  { product: { code: 'NAOH', risco: '80', onu: '1824', nome: 'Soda cáustica 50%', visual: 'semiQuimitek' }, front: 49.0 },
  { product: { code: 'HIPO', risco: '80', onu: '1791', nome: 'Hipoclorito de sódio 12%', visual: 'rigidFiber' }, front: 68.5 },
];
export const QUEUE_Z = 13.75;

export const LANES = {
  oeste: { x0: 90, x1: 106, z0: -12, z1: 10 },
  sul: { x0: 90, x1: 130, z0: -12, z1: -6 },
};
export const PARKED = [108, 112, 116, 120, 124].map(x => ({ x0: x - 1.25, x1: x + 1.25, z0: -2.5, z1: 9 }));
export const PARKED_TANKS = [
  { mat: 'tankAcid', stripe: 'acid' }, { mat: 'inox', stripe: null }, { mat: 'frp', stripe: null },
  { mat: 'tankAcid', stripe: 'bluePipe' }, { mat: 'inox', stripe: null },
];
export const GUARITA = { x0: 126.5, x1: 129.5, z0: 5.5, z1: 9 };
export const TRUCK = {
  route: [[145, 13.75], [93, 13.75], [93, -9], [145, -9]], radius: 9, vmax: 5.5, accel: 1.0,
  stop: { x: 128.5, z: 13.75, wait: [60, 120] }, hidden: [120, 300], lanes: [STREETS.R5, LANES.oeste, LANES.sul],
};

const S = (part, title, emblem, x, y, z, w) => ({ part, title, emblem, x, y, z, w, ry: -Math.PI / 2 });
export const SIGNS = [
  S('patio', 'PÁTIO DE CARRETAS', 'processo', 90.3, 4.0, 0, 6),
  S('acetico', 'UNIDADE ÁCIDO ACÉTICO', 'processo', 103.5, 10, -38.2, 10),
];
export const PLACARDS = [{ part: 'acetico', risco: '83', onu: '2789', x: 97.4, y: 1.8, z: -18 }];
export const ANCHOR_COUNTS = { beacons: 3, vapor: 1 };
export const VIEWS = {
  leste: { pos: [37, 1.7, -5], look: [105, 15, -40] },
  fila: { pos: [36, 1.7, 14], look: [70, 2, 13] },
  alto: { pos: [40, 45, 30], look: [105, 5, -50] },
};
export const GANTRY = { x: 95, y: 14, z: [-129.5, -126, -122.5] };
