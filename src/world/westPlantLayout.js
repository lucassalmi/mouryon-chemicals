export const STREETS = {
  R3: { x0: -64.5, x1: -55.5, z0: -72, z1: 17.5 },
  R4: { x0: -128, x1: -64.5, z0: -34.5, z1: -25.5 },
};
export const ENVELOPE = { x0: -128, x1: -44.5, z0: -72, z1: 17.5 };

export const PROTECTED = [
  { nome: 'GALPOES', rect: { x0: -80, x1: -44, z0: -86, z1: -74 } },
  { nome: 'ALAMBRADO', rect: { x0: -44.5, x1: -43.5, z0: -64, z1: 17.5 } },
  { nome: 'RUA_PRINCIPAL', rect: { x0: -130, x1: 130, z0: 17.5, z1: 26.5 } },
  { nome: 'RUA_ONIBUS', rect: { x0: -52.5, x1: -43.5, z0: 0, z1: 120 } },
  { nome: 'ABERTURA', rect: { x0: -60, x1: -12, z0: 26.5, z1: 33 } },
];

const A = (id, nome, emblema, x0, x1, z0, z1, hMin, hMax) => ({ id, nome, emblema, x0, x1, z0, z1, hMin, hMax });
export const AREAS = [
  A('cloro', 'CLORO · GÁS TÓXICO', 'processo', -87, -68, -22, 14, 9, 10),
  A('eletrolise', 'ELETRÓLISE CLORO-SODA', 'processo', -128, -90, -22, 14, 11, 12),
  A('nitrico', 'ÁCIDO NÍTRICO', 'processo', -128, -68, -72, -38, 36, 36.6),
];
export const PARTS_H = { ruas: [0.01, 0.05], rack: [6.6, 7.2] };

const S = (part, title, emblem, x, y, z, w) => ({ part, title, emblem, x, y, z, w, ry: Math.PI / 2 });
export const SIGNS = [
  S('cloro', 'CLORO · GÁS TÓXICO', 'processo', -68.9, 5.5, -13, 6),
  S('eletrolise', 'ELETRÓLISE CLORO-SODA', 'processo', -93.9, 8.5, -3, 12),
];
export const RACK = { runs: [[[-50, -40], [-50, -10], [-68, -10]]] };
export const ANCHOR_COUNTS = { beacons: 2, vapor: 1 };
export const VIEWS = {
  lado: { pos: [-36, 1.7, -10], look: [-90, 8, -20] },
  alto: { pos: [-20, 30, 10], look: [-90, 5, -30] },
};
