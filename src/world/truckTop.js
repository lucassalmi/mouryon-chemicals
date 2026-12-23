import { CORPO } from '../actors/corpo.js';
export const ESCADA = { x: 0.85, meia: 0.21, z: -0.06, pe: 0.6, passo: 0.3, secao: 0.04, raioDegrau: 0.015 };
export const CORRIMAO = { z0: -0.1, z1: 1.1, alto: 0.9, secao: 0.04 };
export const POSTES = [{ z: -0.06, y0: 0.11, y1: 0.9 }, { z: 1.05, y0: 0.03, y1: 0.9 }];
export const PASSARELA = { x: 0.15, w: 1.9, z: 1.32, d: 2.76, esp: 0.04 };
export const TOP_ANCHORS = { gauge: [0.2, 0.6], vent: [0.4, 0.7] };

export const PISO_TOPO = { x0: -0.55, z0: 0.4, zAB: 1.3, z1: 2.5, xB: ESCADA.x + 0.01 };
export const SAIDA = { x: ESCADA.x, z: 1.35 };
const xA = ESCADA.x - ESCADA.meia - CORRIMAO.secao / 2 - CORPO.quadril;

export function truckTop(top, R) {
  const xs = [-1, 1].map(s => ESCADA.x + s * ESCADA.meia);
  const rungs = [];
  for (let y = ESCADA.pe + ESCADA.passo; y < top + 0.15; y += ESCADA.passo) rungs.push(y);
  return {
    walkY: top + PASSARELA.esp,
    walk: [{ minX: PISO_TOPO.x0, maxX: xA, minZ: R + PISO_TOPO.z0, maxZ: R + PISO_TOPO.zAB }, { minX: PISO_TOPO.x0, maxX: PISO_TOPO.xB, minZ: R + PISO_TOPO.zAB, maxZ: R + PISO_TOPO.z1 }],
    exit: { x: SAIDA.x, z: R + SAIDA.z },
    corredor: { maoY: top + CORRIMAO.alto + CORRIMAO.secao / 2, w0: CORRIMAO.z0 + 0.5, w1: CORRIMAO.z1 + 0.5, saida: SAIDA.z + 0.5 },
    rails: xs.map(x => ({ x, z0: R + CORRIMAO.z0, z1: R + CORRIMAO.z1, y: top + CORRIMAO.alto })),
    posts: xs.flatMap(x => POSTES.map(p => ({ x, z: R + p.z, y0: top + p.y0, y1: top + p.y1 }))),
    ladder: { x: ESCADA.x, z: R + ESCADA.z, rails: xs, rungs },
  };
}
