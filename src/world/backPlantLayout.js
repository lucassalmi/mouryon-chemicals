export const ENVELOPE = { x0: -130, x1: 88, z0: -130, z1: -74 };

export const PROTECTED = [
  { nome: 'GALPOES_A', rect: { x0: -80, x1: 16, z0: -85.5, z1: -74.5 } },
  { nome: 'PREDIOS_FUNDO', rect: { x0: -67.5, x1: 17.8, z0: -108.5, z1: -97.5 } },
  { nome: 'SUBEST_ANTIGA', rect: { x0: 27, x1: 41, z0: -88, z1: -76 } },
  { nome: 'DUTO_FUNDO', rect: { x0: -72, x1: 34.5, z0: -91.5, z1: -88.5 } },
  { nome: 'GRUPO_B', rect: { x0: 53, x1: 86, z0: -92, z1: 9.5 } },
  { nome: 'ETAPA19', rect: { x0: -128, x1: -44.5, z0: -72, z1: 17.5 } },
];

const A = (id, x0, x1, z0, z1, hMin, hMax) => ({ id, nome: null, emblema: null, x0, x1, z0, z1, hMin, hMax });
export const AREAS = [
  A('caldeiras', -40, -10, -121, -111, 59.9, 60.5),
  A('amonia', -126, -98, -108, -80, 27.8, 28.6),
  A('prilling', -96, -84, -106, -94, 54.8, 55.6),
];
export const PARTS_H = { linha: [34.8, 35.6] };
export const CHIMNEY = { x: -13, z: -116, r0: 2.5, r1: 1.8, h: 60 };
export const LINE = { z: -126, towers: [-115, -80, -45, -10, 25, 60], h: 35, base: 3.5, arms: { y: 27.5, dz: [-3.5, 0, 3.5] }, sag: 1.5, from: -150 };
export const ANCHOR_COUNTS = { beacons: 3, vapor: 1 };
export const VIEWS = {
  fundo: { pos: [0, 1.7, -60], look: [-20, 25, -120] },
  fundoOeste: { pos: [-37, 1.7, -60], look: [-100, 20, -100] },
  alto: { pos: [0, 60, -40], look: [-20, 10, -115] },
};
