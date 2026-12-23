import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, paint, stripes, signTexture, nfpaTexture } from './materials.js';
import { meterUV } from './plantKit.js';
import * as P from './props.js';
import { boardTexture } from './letreiros.js';
import { buildUnitClimb } from './climb.js';
import { UNIT, UNIT_GAPS, equipShapes, RECALQUE, TUBOS, muretaSegments, LADO_DE_FORA, COLS_X, COLS_Z, COLUMN, BEAM, BASE_PLATE, ROOF, railPosts, FLOOR_BOTTOMS, TRAYS, LAMPS, SLAB, pisoColliders } from './cloratoLayout.js';
import { perfilI, cantoneira, eletrocalha, luminariaRedonda, luminariaCalha, caixaPassagem, tampo, bocal, suporteH, respiroCogumelo, caixaPedestal, armarioEletrico, cavalete } from './cloratoPecas.js';

export function buildClorato({ add, colliders, extinguisher, luz }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grate = MAT.grate, yellow = MAT.safetyYellow;
  const unit = new THREE.Group();
  const W = UNIT.W, D = UNIT.D, floors = [0, 5, 10, 15];
  const azul = paint('#3e6fa3', 0.5, 0.4);
  for (const x of COLS_X) for (const z of COLS_Z) {
    const col = perfilI(COLUMN.h - BASE_PLATE.t, COLUMN, azul); col.position.set(x, BASE_PLATE.t, z);
    unit.add(col, P.box(BASE_PLATE.w, BASE_PLATE.t, BASE_PLATE.w, MAT.darkSteel, { x, y: BASE_PLATE.t / 2, z }));
    for (const sx of [-0.215, 0.215]) for (const sz of [-0.215, 0.215]) unit.add(P.cyl(0.02, 0.02, 0.03, MAT.galvanized, { x: x + sx, y: BASE_PLATE.t + 0.015, z: z + sz }, 8));
  }
  const viga = (len, x, y, z, aoLongoDeX) => {
    const v = perfilI(len, BEAM, azul); v.geometry.rotateX(Math.PI / 2);
    if (aoLongoDeX) v.geometry.rotateY(Math.PI / 2);
    v.position.set(x, y, z); unit.add(v);
  };
  for (const y of [floors[1] - 0.06, floors[2] - 0.06, ROOF.top - ROOF.t].map(fundo => fundo - BEAM.d / 2)) {
    for (const z of COLS_Z) viga(COLS_X[3] - COLS_X[0], COLS_X[0], y, z, true);
    for (const x of COLS_X) {
      if (x === 3 && y > 14) { viga(5.12, x, y, -5.5, false); viga(5.12, x, y, 0.38, false); }
      else viga(COLS_Z[1] - COLS_Z[0], x, y, COLS_Z[0], false);
    }
  }
  const RAIL_R = 0.024;
  const borda = (a, b, fixo, y, aoLongoDeX) => {
    const len = b - a, [x, z] = aoLongoDeX ? [(a + b) / 2, fixo] : [fixo, (a + b) / 2], giro = aoLongoDeX ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 };
    for (const h of [1.1, 0.55]) unit.add(P.cyl(RAIL_R, RAIL_R, len, yellow, { x, y: y + h, z, ...giro }, 8));
    unit.add(P.box(aoLongoDeX ? len : 0.01, 0.1, aoLongoDeX ? 0.01 : len, yellow, { x, y: y + 0.11, z }));
  };
  floors.slice(1).forEach(y => {
    unit.add(y === floors.at(-1)
      ? P.box(W + SLAB.sobra, ROOF.t, D + SLAB.sobra, MAT.darkSteel, { y: ROOF.top - ROOF.t / 2 })
      : P.box(W + SLAB.sobra, SLAB.t, D + SLAB.sobra, grate, { y }));
    const bx = W / 2 + 0.2, bz = D / 2 + 0.2, [g0, g1] = UNIT_GAPS[y];
    for (const z of [-bz, bz]) borda(-bx, bx, z, y, true);
    borda(-bz, bz, -bx, y, false);
    borda(-bz, g0, bx, y, false); borda(g1, bz, bx, y, false);
    for (const [px, pz] of railPosts(y)) unit.add(P.cyl(RAIL_R, RAIL_R, 1.08, yellow, { x: px, y: y + 0.58, z: pz }, 8));
  });
  for (const x of [-W / 3, W / 3]) {
    for (const s of [-1, 1]) {
      const de = V(x - s * 2.845, 0.465, D / 2), ate = V(x + s * 2.845, 4.535, D / 2), d = ate.clone().sub(de);
      const barra = cantoneira(d.length(), 0.1, 0.01, azul); barra.position.copy(de); barra.rotation.z = -Math.atan2(d.x, d.y); unit.add(barra);
    }
    for (const lado of [-1, 1]) for (const y of [0.465, 4.535]) unit.add(P.box(0.3, 0.3, 0.012, azul, { x: x + lado * (3 - COLUMN.tw / 2 - 0.15), y, z: D / 2 }));
  }
  const haste = (x, y, z, len, r) => unit.add(P.cyl(r, r, len, MAT.darkSteel, { x, y: y - len / 2, z, cast: false }, 6));
  FLOOR_BOTTOMS.forEach((fundo, nivel) => {
    for (const t of TRAYS) {
      const calha = eletrocalha(t.x1 - t.x0); calha.position.set((t.x0 + t.x1) / 2, fundo - 0.4, t.z); unit.add(calha);
      for (let x = t.x0; x <= t.x1; x += 2) for (const dz of [-0.144, 0.144]) haste(x, fundo, t.z + dz, 0.41, 0.006);
    }
    for (const l of LAMPS) {
      const calha = l.tipo === 'calha', lampada = calha ? luminariaCalha(luz) : luminariaRedonda(luz);
      lampada.position.set(l.x, fundo - 0.35, l.z); unit.add(lampada);
      for (const dx of calha ? [-0.4, 0.4] : [0]) haste(l.x + dx, fundo, l.z, 0.36, 0.01);
    }
    const piso = nivel ? floors[nivel] + 0.06 : 0, yc = fundo - 0.44, zc = -5.305;
    for (const x of [-3, 3]) {
      unit.add(P.pipe([V(x, yc, TRAYS[0].z), V(x, yc, zc), V(x, piso + 1.54, zc)], 0.02, MAT.steelGrey));
      const caixa = caixaPassagem(); caixa.position.set(x, piso + 1.4, -5.325); unit.add(caixa);
    }
  });
  const bendP = (pts, rad) => { const out = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], d1 = b.clone().sub(a), d2 = c.clone().sub(b), r = Math.min(rad, d1.length() / 2, d2.length() / 2), q0 = b.clone().addScaledVector(d1.normalize(), -r), q1 = b.clone().addScaledVector(d2.normalize(), r); for (let k = 0; k <= 5; k++) { const u = k / 5; out.push(q0.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(q1, u * u)); } } out.push(pts[pts.length - 1]); return out; };
  const tubo = (pts, r, mat, rad = 0.25) => unit.add(P.pipe(bendP(pts.map(p => V(...p)), rad), r, mat));
  const poe = (obj, x, y, z, ry = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; unit.add(obj); return obj; };
  unit.add(P.cyl(1.3, 1.3, 7, MAT.inox, { x: -5, y: 8.6 }, 28), P.cyl(1.3, 0.4, 0.8, MAT.inox, { x: -5, y: 4.7 }, 28));
  poe(tampo(1.3, 0.5, MAT.inox), -5, 12.1, 0);
  unit.add(P.cyl(0.25, 0.25, 0.25, MAT.inox, { x: -6.36, y: 6.06, rz: Math.PI / 2 }, 20));
  poe(P.flangeBolted(0.16, { axis: 'x', thick: 0.06 }), -6.5, 6.06, 0);
  unit.add(P.cyl(0.085, 0.085, 0.02, MAT.blackPlastic, { x: -5, y: 8, z: 1.34, rx: Math.PI / 2 }, 20));
  poe(P.flangeBolted(0.08, { axis: 'z' }), -5, 8, 1.31);
  for (const s of [-1, 1]) {
    unit.add(P.cyl(0.075, 0.075, 0.2, MAT.inox, { x: -5, y: 11, z: s * 1.35, rx: Math.PI / 2 }, 14));
    poe(P.makeValve({ size: 0.1, kind: 'wheel', detalhado: true }).group, -5, 11, s * 1.55, Math.PI / 2);
  }
  const branco = paint('#d8dde0', 0.4, 0.4);
  unit.add(P.cyl(1.0, 1.0, 5, branco, { x: 4, y: 12.6 }, 24), P.cyl(1.02, 1.02, 0.05, MAT.darkSteel, { x: 4, y: 10.08 }, 28));
  poe(tampo(1.0, 0.4, branco), 4, 15.1, 0);
  tubo([[3.9, 15.3, -0.7], [3.9, 15.85, -0.7], [3.9, 15.85, -0.95], [3.9, 15.68, -0.95]], 0.05, MAT.acidOrange, 0.1);
  const manometro = P.makeGauge(2, 'bar').group;
  for (const [x, z] of [[4.7, -0.55], [4.8, 0], [4.7, 0.55]]) {
    poe(bocal(0.045, 0.28, branco), x, 15.18, z);
    poe(manometro.clone(), x, 15.605, z, Math.PI / 2);
  }
  poe(bocal(0.116, 0.2, branco), 3.9, 15.3, 0.5);
  for (const z of [-2.5, 2.5]) {
    unit.add(P.cyl(0.6, 0.6, 4.4, MAT.galvanized, { x: 2, y: 5.8, z, rz: Math.PI / 2 }, 20));
    for (const s of [-1, 1]) { const t = tampo(0.6, 0.3, MAT.galvanized); t.position.set(2 + s * 2.2, 5.8, z); t.rotation.z = -s * Math.PI / 2; unit.add(t); }
    for (const sx of [0.3, 3.7]) unit.add(P.box(0.3, 0.22, 0.8, MAT.darkSteel, { x: sx, y: 5.15, z }));
    for (const x of [0.6, 3.4]) poe(bocal(0.07, 0.15, MAT.galvanized), x, 6.35, z);
  }
  for (const pts of [TUBOS.a, TUBOS.b]) tubo(pts, 0.05, MAT.steelGrey);
  for (const x of [-4.3, 2.4]) poe(P.makeValve({ size: 0.13, kind: 'wheel', detalhado: true }).group, x, 16.5, 0);
  for (const x of [-3.7, -0.9, 1.9]) poe(P.flangeBolted(0.12, { axis: 'x' }), x, 16.5, 0);
  for (const x of [-2.3, 0.6]) poe(suporteH(16.38 - ROOF.top), x, ROOF.top, 0);
  poe(respiroCogumelo(), -5.9, ROOF.top, -4.9); poe(respiroCogumelo(), 6.1, ROOF.top, 5.1);
  const yr = ROOF.top + 0.06;
  for (const pts of [[[1.3, -5.3], [2.6, -5.3], [2.6, -1.2]], [[2.6, -1.2], [2.6, -0.6], [3.2, -0.6]], [[4.8, 5.45], [8.7, 5.45]]]) tubo(pts.map(([x, z]) => [x, yr, z]), 0.025, MAT.steelGrey, 0.12);
  for (const [x, z, giro] of [[2, -5.3, 0], [2.6, -4, 1], [2.6, -2.4, 1], [5.9, 5.45, 0], [7.4, 5.45, 0]]) unit.add(P.box(giro ? 0.11 : 0.04, 0.09, giro ? 0.04 : 0.11, MAT.darkSteel, { x, y: ROOF.top + 0.045, z }));
  for (const [x, z] of [[1.3, -5.3], [2.6, -1.2], [4.8, 5.45]]) unit.add(P.box(0.28, 0.18, 0.28, MAT.steelGrey, { x, y: ROOF.top + 0.09, z }));
  unit.add(P.box(0.25, 0.3, 0.2, MAT.steelGrey, { x: 8.7, y: ROOF.top + 0.3, z: 5.45 }));
  for (const x of [-0.5, 6.5]) poe(caixaPedestal(), x, 5.06, -4.6);
  {
    const lx = -5, inox = MAT.inox, acid = MAT.acidOrange;
    unit.add(P.cyl(0.5, 0.5, 0.06, MAT.galvanized, { x: lx, y: 4.27 }, 20));
    unit.add(P.box(0.55, 0.34, 0.5, MAT.darkSteel, { x: lx, y: 4.07 }), P.cyl(0.14, 0.14, 0.3, MAT.blackPlastic, { x: lx + 0.42, y: 4.07, rz: Math.PI / 2 }, 14));
    unit.add(P.pipe([V(lx, 3.9, 0), V(lx, 1.65, 0)], 0.14, inox));
    const tankPaint = paint('#cfd6da', 0.4, 0.5);
    unit.add(P.cyl(0.9, 0.9, 1.5, tankPaint, { x: lx, y: 0.85 }, 28));
    poe(tampo(0.9, 0.35, tankPaint), lx, 1.6, 0);
    for (const a of [0.8, 2.4, 4.0, 5.5]) unit.add(P.box(0.14, 0.18, 0.14, MAT.darkSteel, { x: lx + Math.cos(a) * 0.78, y: 0.09, z: Math.sin(a) * 0.78 }));
    unit.add(P.cyl(0.2, 0.2, 0.12, tankPaint, { x: lx - 0.93, y: 0.9, rz: Math.PI / 2 }, 20));
    poe(P.flangeBolted(0.12, { axis: 'x', thick: 0.05 }), lx - 1.01, 0.9, 0);
    unit.add(P.cyl(0.015, 0.015, 0.1, MAT.galvanized, { x: lx, y: 1.05, z: 0.94, rx: Math.PI / 2 }, 8));
    poe(manometro.clone(), lx, 1.15, 0.98);
    poe(P.makeValve({ size: 0.08, kind: 'wheel', detalhado: true }).group, -3.55, 0.44, 0);
    const px = -2.6, pump = P.makePump('#5a6f84'); pump.group.position.set(px, 0.06, -0.25); pump.group.rotation.y = -Math.PI / 2; unit.add(pump.group);
    const nozY = 0.44, sucX = px - 0.35, disX = px;
    unit.add(P.cyl(0.13, 0.13, 0.05, MAT.galvanized, { x: lx + 0.9, y: nozY, rz: Math.PI / 2 }, 18));
    unit.add(P.pipe([V(lx + 0.9, nozY, 0), V(sucX, nozY, 0)], 0.07, acid));
    unit.add(P.cyl(0.1, 0.1, 0.04, MAT.galvanized, { x: sucX, y: nozY, rz: Math.PI / 2 }, 16));
    tubo(RECALQUE, 0.07, acid, 0.3);
  }
  unit.add(P.box(18.3, 0.01, 12.6, MAT.concrete, { x: -0.65, y: 0.005, cast: false }));
  const zebra = stripes('#f2c200', '#151515', 1, 64, 64);
  for (const q of muretaSegments()) {
    const w = q.x1 - q.x0, d = q.z1 - q.z0, x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2;
    unit.add(P.mesh(meterUV(new THREE.BoxGeometry(w, 0.2, d), 0.3), zebra, { x, y: 0.1, z }));
    colliders.push({ type: 'box', cx: UNIT.x + x, cz: UNIT.z + z, hx: w / 2, hz: d / 2, rot: 0, y0: 0, h: 0.2, kind: 'estrutura' });
  }
  const armario = paint('#cfd6da', 0.4, 0.5);
  [-0.85, 0, 0.85].forEach((x, i) => {
    poe(armarioEletrico(armario, signTexture([{ text: `CCM-0${i + 1}`, size: 100, color: '#111' }], { w: 512, h: 160 })), x, 0, -5.2);
    tubo([[x, 1.9, -5.2], [x, 4.44, -5.2], [x, 4.48, -4.95]], 0.02, MAT.steelGrey, 0.08);
  });
  tubo([[4.8, 0.8, 0], [7.4, 0.8, 0]], 0.05, MAT.steelGrey);
  for (const x of [4.8, 7.4]) poe(P.flangeBolted(0.05, { axis: 'x' }), x, 0.8, 0);
  for (const x of [5.0, 7.2]) poe(cavalete(0.8), x, 0, 0);
  for (const x of [5.3, 6.1, 6.9]) {
    tubo([[x, 0.8, 0], [x, 0.8, 0.42]], 0.035, MAT.steelGrey);
    poe(P.makeValve({ size: 0.065, kind: 'wheel', detalhado: true }).group, x, 0.8, 0.24, Math.PI / 2);
    poe(P.flangeBolted(0.04, { axis: 'z' }), x, 0.8, 0.43);
    unit.add(P.cyl(0.012, 0.012, 0.22, MAT.galvanized, { x, y: 0.93, z: 0 }, 8));
    poe(manometro.clone(), x, 1.14, 0);
  }
  const avisos = [[-3, '#f2c200', '#111', ['CUIDADO', 'OXIDANTE FORTE', 'Mantenha longe de combustíveis']], [3, '#1f5fbf', '#fff', ['USO OBRIGATÓRIO', 'Óculos, luvas e capacete']]];
  for (const [x, bg, color, linhas] of avisos) {
    poe(P.makeSign(nfpaTexture(1, 0, 2, 'OX'), 0.4, 0.4), x, 2.2, 5.69);
    const texto = linhas.map((text, i) => ({ text, color, size: i < linhas.length - 1 || linhas.length < 3 ? 52 : 30 }));
    poe(P.makeSign(signTexture(texto, { w: 512, h: 384, bg, border: color }), 0.4, 0.3), x, 1.6, 5.69);
  }
  const verde = paint('#1f8f4a', 0.45, 0.25);
  tubo([[7.3, 0, 7], [7.3, 0.8, 7], [8.1, 0.8, 7], [8.1, 0, 7]], 0.05, verde, 0.15);
  poe(P.makeValve({ size: 0.1, kind: 'wheel', wheelMat: verde, detalhado: true }).group, 7.7, 0.8, 7);
  const fora = [];
  for (const o of LADO_DE_FORA) {
    if (o.id.startsWith('cone')) fora.push([o, poe(P.makeCone(), o.x, 0, o.z)]);
    else if (o.id.startsWith('calco')) {
      const calco = P.makeChock().group, corpo = calco.children[0];
      corpo.geometry = meterUV(mergeVertices(corpo.geometry), 0.3); corpo.material = zebra;
      fora.push([o, poe(calco, o.x, 0, o.z, o.x < 0 ? Math.PI : 0)]);
    } else fora.push([o, null]);
  }
  const unitClimb = buildUnitClimb(unit, UNIT.x, UNIT.z, { W, D });
  unit.add(P.pipe([V(-5, 12.2, 0), V(-5, 16.5, 0), V(4, 16.5, 0), V(4, 15.1, 0)], 0.12, MAT.acidOrange));
  const unitTex = boardTexture('UNIDADE DE CLORATO', 'Mouryon · área classificada', { w: 1600, h: 360, frame: true });
  const unitBoard = P.makeSign(unitTex, 8, 1.8, { glow: 0.35 }); unitBoard.position.set(0, 8.0, D / 2 + 0.19); unit.add(unitBoard);
  unit.position.set(UNIT.x, 0, UNIT.z);
  for (const e of equipShapes(0)) {
    const base = { h: e.h, kind: 'equipamento' }, r = e.rect;
    colliders.push(e.circle
      ? { type: 'circle', cx: UNIT.x + e.circle.x, cz: UNIT.z + e.circle.z, r: e.circle.r, ...base }
      : { type: 'box', cx: UNIT.x + (r.x0 + r.x1) / 2, cz: UNIT.z + (r.z0 + r.z1) / 2, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2, rot: 0, ...base });
  }
  add(unit);
  for (const [o, obj] of fora) {
    colliders.push(obj ? P.colliderFrom(obj, { kind: 'equipamento' })
      : { type: 'box', cx: UNIT.x + o.x, cz: UNIT.z + o.z, hx: (o.rect.x1 - o.rect.x0) / 2, hz: (o.rect.z1 - o.rect.z0) / 2, rot: 0, y0: 0, h: 1.0, kind: 'equipamento' });
  }
  for (const s of [-1, 1]) {
    extinguisher(UNIT.x + s * 9.275, UNIT.z + 5.5, s * Math.PI / 2, { detalhado: true }).position.y = -0.04;
    unit.add(P.box(0.17, 0.05, 0.03, MAT.darkSteel, { x: s * 9.091, y: 1.04, z: 5.5 }));
  }
  colliders.push(...unitClimb.colliders);
  colliders.push(...pisoColliders());
  return { ladders: unitClimb.ladders };
}
