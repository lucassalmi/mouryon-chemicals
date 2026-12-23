export const ENVELOPE = { x0: -130, x1: -80, z0: 27, z1: 130 };

export const PROTECTED = [
  { nome: 'TANQUE_1', circle: { cx: -67, cz: 50, r: 12 } },
  { nome: 'TANQUE_2', circle: { cx: -66, cz: 78, r: 10 } },
  { nome: 'RUA_ONIBUS', rect: { x0: -52.5, x1: -43.5, z0: 0, z1: 120 } },
  { nome: 'ABERTURA', rect: { x0: -60, x1: -12, z0: 26.5, z1: 33 } },
  { nome: 'RUA_PRINCIPAL', rect: { x0: -130, x1: 130, z0: 17.5, z1: 26.5 } },
  { nome: 'ETAPA18', rect: { x0: -45, x1: 128, z0: 26.5, z1: 126 } },
];

const A = (id, nome, emblema, x0, x1, z0, z1, hMin, hMax) => ({ id, nome, emblema, x0, x1, z0, z1, hMin, hMax });
export const AREAS = [
  A('ferrovia', null, null, -130, -82, 30, 46, 5.0, 5.6),
  A('fosforico', 'ÁCIDO FOSFÓRICO', 'processo', -128, -84, 50, 86, 26.3, 27.0),
  A('gesso', null, null, -128, -86, 92, 128, 22.0, 22.6),
];

export const TRACKS = { A: { z: 32.5 }, B: { z: 39.5 } };
export const GAUGE = 1.6;
export const STOP_X = -84;
export const TRACK_Y = 0.1;
export const RODA = { r: 0.46, z: GAUGE / 2, y: TRACK_Y + 0.46 };
export const WAGON = { len: 11, w: 2.6, tankR: 1.3, tankLen: 9.4, axisY: 2.6, estrado: { y0: 1.08, y1: 1.30 }, frame: 10, truques: [-3.6, 3.6], domo: 0.5 };
export const LOCO = { len: 12, w: 3.0, h: 4.3, estrado: { y0: 1.08, y1: 1.43 }, truques: [-3, -9], chamine: { x: -9, topo: 4.5, r: 0.15 }, farolY: 2.6, engate: 0.3 };
export const TRAIN_ATLAS = {
  branco: { x: 0, y: 0, w: 32, h: 32 }, zebra: { x: 32, y: 0, w: 224, h: 64 }, veneziana: { x: 256, y: 0, w: 256, h: 128 },
  porta: { x: 512, y: 0, w: 128, h: 256 }, vidro: { x: 640, y: 0, w: 128, h: 128 }, grade: { x: 768, y: 0, w: 256, h: 128 },
  numero: { x: 0, y: 128, w: 256, h: 96 }, onu: { x: 256, y: 128, w: 256, h: 176 }, losango: { x: 704, y: 128, w: 192, h: 192 },
};
export const WAGONS_B = [-123.5, -112.5, -101.5, -90.5];
export const PLATFORM = { x0: -126, x1: -86, z0: 34.5, z1: 37.5, y: 4.2 };
export const BOMBAS = { x0: -96, x1: -90, z0: 42, z1: 46 };
export const SHUNT = { len: 34, east: [-85, -95], vmax: 1.5, accel: 0.3, wait: [60, 150], lanes: [{ x0: -130, x1: -84, z0: 31, z1: 34 }] };

const S = (part, title, emblem, x, y, z, w) => ({ part, title, emblem, x, y, z, w, ry: Math.PI / 2 });
export const SIGNS = [S('fosforico', 'ÁCIDO FOSFÓRICO', 'processo', -85.9, 13, 77, 12)];
export const ANCHOR_COUNTS = { beacons: 2 };
export const VIEWS = {
  oeste: { pos: [-37, 1.7, 30], look: [-100, 6, 36] },
  alto: { pos: [-40, 45, 20], look: [-105, 5, 80] },
};
