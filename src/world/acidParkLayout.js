export const STREETS = {
  R1: { x0: 40.5, x1: 49.5, z0: 26.5, z1: 126 },
  R2: { x0: -43.5, x1: 128, z0: 71, z1: 80 },
};
export const ENVELOPE = { x0: -45, x1: 128, z0: 26.5, z1: 126 };

const A = (id, nome, emblema, x0, x1, z0, z1, hMin, hMax) => ({ id, nome, emblema, x0, x1, z0, z1, hMin, hMax });
export const AREAS = [
  A('hcl', 'UNIDADE HCl', 'processo', -16, 37, 50, 66, 30, 31.5),
  A('carga', 'ESTAÇÃO DE CARGA', 'almoxarifado', 49.5, 96, 29, 66, 6.5, 7.5),
  A('lavador', 'LAVADOR DE GASES', 'processo', 99, 128, 29, 66, 30, 31),
  A('sulfurico', 'UNIDADE H2SO4', 'processo', -11, 37, 81, 126, 35, 35.6),
  A('enxofre', 'ENXOFRE', 'almoxarifado', -42, -15, 81, 113, 8, 10),
  A('tanques', 'BACIA DE CONTENÇÃO', 'processo', 52, 100, 81, 126, 10.8, 12),
  A('ete', 'ETE · NEUTRALIZAÇÃO', 'processo', 103, 128, 81, 100, 7.5, 8.5),
  A('lab', 'LABORATÓRIO CQ', 'laboratorio', 103, 128, 103, 126, 5, 6),
];
export const APRON = AREAS.find(a => a.id === 'carga');

export const PROTECTED = [
  { nome: 'PATIO', rect: { x0: -14, x1: 32, z0: 39.5, z1: 48.5 } },
  { nome: 'ABERTURA', rect: { x0: -60, x1: -12, z0: 26.5, z1: 33 } },
  { nome: 'RUA_PRINCIPAL', rect: { x0: -130, x1: 130, z0: 17.5, z1: 26.5 } },
  { nome: 'RUA_ONIBUS', rect: { x0: -52.5, x1: -43.5, z0: 0, z1: 120 } },
  { nome: 'ESCRITORIO', rect: { x0: -47, x1: -33, z0: 43, z1: 57 } },
  { nome: 'TANQUE_1', circle: { cx: -67, cz: 50, r: 12 } },
  { nome: 'TANQUE_2', circle: { cx: -29, cz: 60, r: 11 } },
  { nome: 'TANQUE_3', circle: { cx: -66, cz: 78, r: 10 } },
];

export const FENCE = { z: 34.6, x0: -16, x1: 39, gate: [6, 14] };
export const ITEMS = {
  A: { x0: 2, x1: 5, z0: 35.1, z1: 38.1 },
  B: { x: 6.3, z: 35.1, len: 7.5 },
  C: { x0: -15.5, x1: -4.5, z0: 35.9, z1: 39.3 },
  D: { x0: 23.9, x1: 37.7, z0: 36.3, z1: 38.9 },
  E: { x0: 33.5, x1: 38.5, z0: 40.5, z1: 47.5 },
  F: { x0: -17.3, x1: -15.3, z0: 42.2, z1: 44.8 },
  G: { x0: -2, x1: -0.8, z0: 38.4, z1: 39.4 },
  H: { x0: -2, x1: 20, z0: 35.3, z1: 39.6 },
};
export const POSTS = [[-3, 38.8], [21, 38.8], [-14, 49], [32, 49]];

export const ANCHOR_COUNTS = { beacons: 5, fire: 1, vapor: 2 };
export const PARTS_H = { ruas: [0.01, 0.05], armazens: [7.9, 8.1], rack: [6.6, 7.2], esteira: [5, 6] };

const S = (part, title, emblem, x, y, z, w) => ({ part, title, emblem, x, y, z, w, ry: Math.PI });
export const SIGNS = [
  S('hcl', 'UNIDADE HCl', 'processo', 26, 14, 52.9, 9),
  S('carga', 'ESTAÇÃO DE CARGA', 'almoxarifado', 73, 6.0, 37.9, 8),
  S('lavador', 'LAVADOR DE GASES', 'processo', 110, 4, 30, 8),
  S('sulfurico', 'UNIDADE H2SO4', 'processo', 12, 4, 81.5, 10),
  S('enxofre', 'ENXOFRE', 'almoxarifado', -28, 7.6, 81.9, 8),
  S('tanques', 'BACIA DE CONTENÇÃO', 'processo', 76, 3.8, 87.9, 9),
  S('ete', 'ETE · NEUTRALIZAÇÃO', 'processo', 115, 3, 81.5, 7),
  S('lab', 'LABORATÓRIO CQ', 'laboratorio', 110, 3.4, 103.9, 7),
  S('carga', 'CARGA 01', 'almoxarifado', 78.5, 5.0, 39.1, 3),
  S('carga', 'CARGA 02', 'almoxarifado', 78.5, 5.0, 44.1, 3),
  S('carga', 'CARGA 03', 'almoxarifado', 78.5, 5.0, 49.1, 3),
  S('lab', 'BRIGADA DE EMERGÊNCIA', 'processo', 122, 4.4, 112.9, 6),
];

export const RACK = { runs: [[[-10, 68.5], [112, 68.5]], [[30, 66], [30, 68.5]], [[14, 68.5], [14, 81]], [[76, 68.5], [76, 81]], [[110, 68.5], [110, 66]]] };
export const CONVEYOR = { a: [-17, 1.0, 95], b: [-6, 5.0, 87], speed: 2.0, rollerR: 0.06, rollerStep: 1.2 };
export const TRUCK = {
  route: [[128, 73.3], [47.2, 73.3], [47.2, 46.6], [92, 46.6], [92, 34], [42.8, 34], [42.8, 77.7], [128, 77.7]],
  radius: 6, vmax: 5.5, accel: 1.0, stop: { x: 74, z: 46.6, wait: 180 }, hidden: [120, 300], soundReach: 40,
};
export const VIEWS = {
  baia: { pos: [-3.8, 1.7, 17.5], look: [20, 8, 80] },
  alto: { pos: [13, 29, -47], look: [40, 10, 70] },
  abertura: { pos: [-60, 7, 28], look: [-48, 2, 66] },
  carga: { pos: [30, 1.7, 33], look: [74, 3, 46.6] },
};

export const FARM = {
  xs: [58.5, 70.5, 82.5, 94.5], zs: [94, 106], r: 4.5, h: 10, dike: { x0: 53, x1: 99, z0: 88, z1: 112 },
  kinds: [['H2SO4', 'H2SO4', 'HCl', 'HCl'], ['H2SO4', 'HCl', 'NaOH', 'NaOH']],
  onu: { H2SO4: ['80', '1830'], HCl: ['80', '1789'], NaOH: ['80', '1824'] },
};
export const BAYS = { x: 73, lanes: [41.6, 46.6, 51.6], plats: [39.1, 44.1, 49.1], roof: { x0: 62, x1: 84, z0: 37.75, z1: 54.25, y: 6.5 } };
