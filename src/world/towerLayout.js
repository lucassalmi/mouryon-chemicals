export const TOWER = {
  RB: 1.85, STAND: 0.44, ANG: [0, 120, 240, 0], LEVELS: [6, 12, 18, 24], piso: 0.05,
  ring: { r0: 1.9, r1: 2.5 }, grade: { r0: 1.65, r1: 2.8, passo: 10, meio: 5, pula: 16, meia: 0.25, esp: 0.1 },
  varao: 0.25, secao: 0.04, raioDegrau: 0.015, folgaPe: 0.2, saida: { r: 2.2, folga: 0.35 },
};
const rad = d => (d * Math.PI) / 180;
const fora = (a, k) => { const d = rad(a - TOWER.ANG[k]); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };

export function gratingPieces(k) {
  const g = TOWER.grade, out = [];
  for (let a = 0; a < 360; a += g.passo) {
    if (fora(a + g.meio, k) < rad(g.pula)) continue;
    out.push({ ang: rad(a + g.meio), r0: g.r0, r1: g.r1, meia: g.meia });
  }
  return out;
}

export function ringColliders(tx, tz) {
  const g = TOWER.grade, meio = (g.r0 + g.r1) / 2;
  return TOWER.LEVELS.flatMap((y, k) => gratingPieces(k).map(p => ({
    type: 'box', cx: tx + meio * Math.sin(p.ang), cz: tz + meio * Math.cos(p.ang), hx: p.meia, hz: (p.r1 - p.r0) / 2, rot: p.ang,
    y0: y - g.esp / 2, h: g.esp, kind: 'piso', soCamera: true,
  })));
}

export function hatchEdge(r) {
  const primeiro = Math.min(...gratingPieces(0).map(p => Math.abs(Math.atan2(Math.sin(p.ang), Math.cos(p.ang)))));
  return primeiro - Math.atan(TOWER.grade.meia / r);
}

export function inHatch(k, x, z, folga = TOWER.folgaPe) {
  const r = Math.hypot(x, z);
  if (r < TOWER.grade.r0 || r > TOWER.grade.r1) return false;
  return fora((Math.atan2(x, z) * 180) / Math.PI, k) < hatchEdge(r) + Math.asin(folga / r);
}
export function towerExit(k) {
  const r = TOWER.saida.r, a = rad(TOWER.ANG[k]) + hatchEdge(r) + Math.asin(TOWER.saida.folga / r);
  return { x: r * Math.sin(a), z: r * Math.cos(a) };
}
