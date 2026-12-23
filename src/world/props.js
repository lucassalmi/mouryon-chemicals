import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, paint, signTexture } from './materials.js';
import { boardTexture, tankTexture, panelTexture } from './letreiros.js';
import { createLabelAtlas } from './labelAtlas.js';
import { mergeStatic } from './mergeStatic.js';
import { trimSmallShadows } from './batch.js';

export function mesh(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, receive = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = cast; m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}
export const box = (w, h, d, mat, o) => mesh(new THREE.BoxGeometry(w, h, d), mat, o);
export const rbox = (w, h, d, r, mat, o) => mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat, o);
export const cyl = (rt, rb, h, mat, o, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, o);
export const group = (...children) => { const g = new THREE.Group(); children.forEach(c => c && g.add(c)); return g; };

export function pipe(points, radius, mat, { seg = 12 } = {}) {
  const curve = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) curve.add(new THREE.LineCurve3(points[i], points[i + 1]));
  const g = new THREE.Group();
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], len = a.distanceTo(b);
    const m = cyl(radius, radius, len, mat, {}, seg);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
    if (i > 0) g.add(mesh(new THREE.SphereGeometry(radius * 1.02, seg, 8), mat, { x: a.x, y: a.y, z: a.z }));
  }
  return g;
}

export function makeSign(tex, w, h, { round = false, glow = 0, verso = false } = {}) {
  const g = new THREE.Group();
  const min = Math.min(w, h);
  const f = THREE.MathUtils.clamp(min * 0.05, 0.012, 0.045);
  const s = THREE.MathUtils.clamp(min * 0.022, 0.006, 0.018);
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: '#d4d6d8', roughness: 0.65 });
  if (glow) { mat.emissive.set('#ffffff'); mat.emissiveMap = tex; mat.emissiveIntensity = glow; }
  mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
  const spots = [];
  let face;
  if (round) {
    const r = w / 2;
    g.add(cyl(r, r, 0.02, MAT.galvanized, { rx: Math.PI / 2 }, 48));
    face = mesh(new THREE.CircleGeometry(r, 48), mat, { z: 0.0112, cast: false });
    g.add(mesh(new THREE.TorusGeometry(r, f / 2, 8, 64), MAT.darkSteel));
    spots.push([0, r * 0.86], [0, -r * 0.86]);
  } else {
    g.add(box(w, h, 0.02, MAT.galvanized));
    face = mesh(new THREE.PlaneGeometry(w, h), mat, { z: 0.0112, cast: false });
    for (const k of [-1, 1]) {
      g.add(box(w + f * 2, f, 0.034, MAT.darkSteel, { y: k * (h + f) / 2 }));
      g.add(box(f, h, 0.034, MAT.darkSteel, { x: k * (w + f) / 2 }));
    }
    const inset = s * 2.4;
    for (const x of [-1, 1]) for (const y of [-1, 1]) spots.push([x * (w / 2 - inset), y * (h / 2 - inset)]);
  }
  face.userData.placa = true;
  g.add(face);
  for (const [x, y] of spots) for (const side of verso ? [1] : [-1, 1]) {
    g.add(cyl(s, s, 0.006, MAT.inox, { x, y, z: side * 0.013, rx: Math.PI / 2, cast: false }, 12));
    g.add(box(s * 1.5, s * 0.28, 0.002, MAT.blackPlastic, { x, y, z: side * 0.0166, rz: 0.6, cast: false }));
  }
  const rail = (round ? w * 0.7 : w * 0.92);
  if (verso) {
    const atras = mesh(face.geometry.clone(), mat, { z: -0.0112, ry: Math.PI, cast: false });
    atras.userData.placa = true; g.userData.verso = atras; g.add(atras);
  } else for (const k of [-1, 1]) g.add(box(rail, THREE.MathUtils.clamp(h * 0.07, 0.012, 0.07), 0.012, MAT.steelGrey, { y: k * h * 0.24, z: -0.016 }));
  g.userData.face = face;
  return g;
}

export function flange(r, mat = MAT.darkSteel) {
  const g = group(cyl(r * 1.9, r * 1.9, 0.04, mat, { rx: Math.PI / 2 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(cyl(0.012, 0.012, 0.07, MAT.galvanized, { x: Math.cos(a) * r * 1.6, y: Math.sin(a) * r * 1.6, rx: Math.PI / 2 }, 6));
  }
  return g;
}

export function boltRing(n, R, { r = 0.012, h = 0.012, mat = MAT.galvanized, axis = 'y' } = {}) {
  const porca = new THREE.CylinderGeometry(r, r, h, 6), partes = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    partes.push(porca.clone().translate(Math.cos(a) * R, 0, Math.sin(a) * R));
  }
  const geo = mergeGeometries(partes);
  porca.dispose(); partes.forEach(g => g.dispose());
  if (axis === 'x') geo.rotateZ(-Math.PI / 2);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  return mesh(geo, mat);
}

export function flangeBolted(rPipe, { mat = MAT.darkSteel, bolts = 8, thick = 0.03, axis = 'z' } = {}) {
  const R = rPipe * 1.9, b = Math.max(0.005, rPipe * 0.16), g = new THREE.Group();
  const disco = cyl(R, R, thick, mat);
  if (axis === 'x') disco.rotation.z = Math.PI / 2;
  if (axis === 'z') disco.rotation.x = Math.PI / 2;
  g.add(disco);
  for (const lado of [-1, 1]) {
    const aro = boltRing(bolts, rPipe * 1.48, { r: b, h: b * 1.2, axis });
    aro.position[axis] = lado * (thick + b * 1.2) / 2; aro.castShadow = false;
    g.add(aro);
  }
  return g;
}

export const lathe = (perfil, mat, segs = 20, pos) => mesh(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), segs), mat, pos);

class Helice extends THREE.Curve {
  constructor(R, pitch, turns) { super(); Object.assign(this, { R, pitch, turns }); }
  getPoint(t, out = new THREE.Vector3()) {
    const a = t * this.turns * Math.PI * 2;
    return out.set(Math.cos(a) * this.R, t * this.turns * this.pitch, Math.sin(a) * this.R);
  }
}

export function helix({ R, pitch, turns, r, mat, segs = 48 }) {
  return mesh(new THREE.TubeGeometry(new Helice(R, pitch, turns), segs, r, 6), mat);
}

export function chamferBox(w, h, d, c, mat, pos) {
  const x = w / 2 - c, y = h / 2 - c, s = new THREE.Shape();
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const solto = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 1 });
  solto.translate(0, 0, -(d - 2 * c) / 2);
  const geo = mergeVertices(solto);
  solto.dispose();
  return mesh(geo, mat, pos);
}

export function pipePath(pontos, r, mat, { bend = 3 * r, radial = 10 } = {}) {
  const partes = [];
  const tubo = (curva, segs) => partes.push(new THREE.TubeGeometry(curva, segs, r, radial));
  let inicio = pontos[0];
  for (let i = 1; i < pontos.length - 1; i++) {
    const canto = pontos[i], antes = pontos[i - 1], depois = pontos[i + 1];
    const b = Math.min(bend, antes.distanceTo(canto) / (i > 1 ? 2 : 1), canto.distanceTo(depois) / (i < pontos.length - 2 ? 2 : 1));
    const entra = canto.clone().addScaledVector(antes.clone().sub(canto).normalize(), b);
    const sai = canto.clone().addScaledVector(depois.clone().sub(canto).normalize(), b);
    if (inicio.distanceTo(entra) > 1e-4) tubo(new THREE.LineCurve3(inicio, entra), 1);
    tubo(new THREE.QuadraticBezierCurve3(entra, canto, sai), 8);
    inicio = sai;
  }
  if (inicio.distanceTo(pontos.at(-1)) > 1e-4) tubo(new THREE.LineCurve3(inicio, pontos.at(-1)), 1);
  const geo = mergeGeometries(partes);
  partes.forEach(g => g.dispose());
  return mesh(geo, mat);
}

export function offsetPath(pontos, d) {
  const normal = (a, b) => new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
  return pontos.map((p, i) => {
    const n1 = i > 0 ? normal(pontos[i - 1], p) : null, n2 = i < pontos.length - 1 ? normal(p, pontos[i + 1]) : null;
    const n = n1 && n2 ? n1.clone().add(n2).divideScalar(1 + n1.dot(n2)) : (n1 || n2);
    return p.clone().addScaledVector(n, d);
  });
}

const tintas = new Map();
export function propMat(m) {
  if (!tintas.has(m.uuid)) { const c = m.clone(); c.userData.detalhe = 'prop'; tintas.set(m.uuid, c); }
  return tintas.get(m.uuid);
}

function acabar(g, keep = new Set()) {
  trimSmallShadows(g);
  const grupos = [];
  g.traverse(o => { if (!o.isMesh) grupos.push(o); });
  for (const o of grupos) mergeStatic(o, keep);
}

function juntas(geos, mat, pos) {
  const geo = mergeGeometries(geos);
  geos.forEach(g => g.dispose());
  return mesh(geo, mat, pos);
}

export function makeValve({ size = 0.1, kind = 'wheel', body = MAT.darkSteel, wheelMat = MAT.fireRed, detalhado = false, etiqueta = false } = {}) {
  const g = new THREE.Group();
  g.add(cyl(size * 1.1, size * 1.1, size * 2.6, body, { rz: Math.PI / 2 }));
  g.add(rbox(size * 1.6, size * 1.6, size * 1.6, size * 0.2, body, { y: size * 0.6 }));
  const parts = {};
  if (kind === 'wheel') {
    const bonnet = cyl(size * 0.45, size * 0.6, size * 1.6, body, { y: size * 1.9 });
    const stem = cyl(size * 0.12, size * 0.12, size * 1.4, MAT.galvanized, { y: size * 2.9 });
    const wheel = new THREE.Group();
    wheel.add(mesh(new THREE.TorusGeometry(size * 1.5, size * 0.13, 8, 28), wheelMat, { rx: Math.PI / 2 }));
    for (let i = 0; i < 3; i++) wheel.add(detalhado
      ? cyl(size * 0.08, size * 0.08, size * 3, wheelMat, { rz: Math.PI / 2, ry: (i * Math.PI) / 3 }, 8)
      : box(size * 3, size * 0.12, size * 0.16, wheelMat, { ry: (i * Math.PI) / 3 }));
    if (detalhado) {
      wheel.add(cyl(size * 0.3, size * 0.3, size * 0.24, MAT.galvanized, { y: size * 0.1 }, 6));
      const aneis = [0.25, 0.42, 0.59].map(y => new THREE.TorusGeometry(size * 0.13, size * 0.032, 6, 14).rotateX(Math.PI / 2).translate(0, y * size, 0));
      const haste = stem.geometry.toNonIndexed(), rosca = aneis.map(a => a.toNonIndexed());
      stem.geometry = mergeGeometries([haste, ...rosca]);
      [haste, ...rosca, ...aneis].forEach(a => a.dispose());
    }
    wheel.position.y = size * 2.75;
    g.add(bonnet, stem, wheel);
    Object.assign(parts, { wheel, stem });
  } else {
    const pivot = new THREE.Group();
    pivot.position.y = size * 1.5;
    pivot.add(box(size * 0.25, size * 0.25, size * 4.5, wheelMat, { z: size * 2.1 }));
    pivot.add(cyl(size * 0.22, size * 0.22, size * 0.9, MAT.rubber, { z: size * 4.4, rx: Math.PI / 2 }));
    g.add(pivot);
    parts.lever = pivot;
    if (detalhado) {
      const bola = mesh(new THREE.SphereGeometry(size * 1.3, 16, 12), body);
      bola.scale.set(1, 0.9, 1);
      g.add(bola);
      pivot.add(cyl(size * 0.3, size * 0.3, size * 0.3, MAT.galvanized, { y: size * 0.2 }, 6));
    }
  }
  if (detalhado) {
    for (const s of [-1, 1]) { const f = flangeBolted(size * 0.78, { mat: body, bolts: 8, thick: size * 0.28, axis: 'x' }); f.position.x = s * size * 1.3; g.add(f); }
    if (etiqueta) {
      const y = -size * 1.1 - 0.04;
      g.add(cyl(0.0015, 0.0015, 0.04, MAT.galvanized, { y: -size * 1.1 - 0.012 }, 5));
      for (const s of [1, -1]) { const e = createLabelAtlas().plane('inspecao', 0.07, 0.035, { y, z: s * 0.001, ry: s > 0 ? 0 : Math.PI }); e.userData.noGlow = true; g.add(e); }
    }
    acabar(g, new Set([parts.stem]));
  }
  return { group: g, parts };
}

export function makeCap(r = 0.075, mat = MAT.darkSteel, { detalhado = false } = {}) {
  const cap = new THREE.Group();
  cap.add(cyl(r * 1.15, r * 1.15, 0.07, mat, { rx: Math.PI / 2 }));
  for (let i = 0; i < 2; i++) cap.add(box(r * 2.6, 0.025, 0.03, mat, { z: 0.045, rz: (i * Math.PI) / 2 }));
  const g = group(cap);
  if (detalhado) {
    for (const s of [-1, 1]) cap.add(mesh(new THREE.TorusGeometry(r * 0.24, r * 0.09, 6, 12), mat, { x: s * r * 1.36, rx: Math.PI / 2 }));
    const caminho = new THREE.CatmullRomCurve3([[1.36, 0, 0], [1.75, -0.7, -0.5], [1.6, -0.55, -1.2], [1.05, -0.2, -1.55]].map(p => new THREE.Vector3(...p).multiplyScalar(r)));
    const elos = [], z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), n = 9;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, elo = new THREE.TorusGeometry(r * 0.14, r * 0.035, 5, 10);
      elo.scale(1.35, 1, 1).rotateY(Math.PI / 2).rotateZ(i % 2 ? Math.PI / 2 : 0);
      elo.applyQuaternion(q.setFromUnitVectors(z, caminho.getTangentAt(t)));
      const p = caminho.getPointAt(t);
      elos.push(elo.translate(p.x, p.y, p.z));
    }
    g.add(juntas(elos, MAT.galvanized));
    acabar(g);
  }
  return { group: g, parts: { cap } };
}

export function makeCamlock(r = 0.075, { detalhado = false } = {}) {
  const g = new THREE.Group();
  g.add(cyl(r * 1.25, r * 1.25, 0.16, MAT.galvanized, { rx: Math.PI / 2 }));
  const levers = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(s * r * 1.3, 0, 0.04);
    p.add(box(0.02, 0.03, 0.18, MAT.galvanized, { z: 0.09 }));
    p.add(cyl(0.012, 0.012, 0.05, MAT.fireRed, { z: 0.17, rz: Math.PI / 2 }, 6));
    p.rotation.y = s * 0.9;
    g.add(p); levers.push(p);
  }
  const pin = cyl(0.008, 0.008, 0.12, MAT.safetyYellow, { y: 0.0, x: 0, z: 0.1, rz: Math.PI / 2 }, 6);
  pin.visible = false;
  g.add(pin);
  if (detalhado) {
    for (const z of [-0.065, 0.065]) g.add(mesh(new THREE.TorusGeometry(r * 1.28, r * 0.1, 6, 24), MAT.galvanized, { z }));
    for (const [i, s] of [[0, -1], [1, 1]]) {
      g.add(cyl(0.011, 0.011, 0.055, MAT.galvanized, { x: s * r * 1.3, z: 0.04 }, 8));
      levers[i].add(mesh(new THREE.TorusGeometry(0.018, 0.0035, 6, 14), MAT.galvanized, { z: 0.2, rx: Math.PI / 2 }));
    }
    acabar(g, new Set([pin]));
  }
  return { group: g, parts: { levers, pin } };
}

export function makeGauge(max = 2, label = 'bar', size = 1, { detalhado = false, tomada = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4f6f7'; ctx.beginPath(); ctx.arc(128, 128, 124, 0, 7); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); ctx.lineTo(128 + Math.cos(a) * (i % 5 ? 88 : 78), 128 + Math.sin(a) * (i % 5 ? 88 : 78)); ctx.stroke();
  }
  ctx.fillStyle = '#d7262f'; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(128, 128, 104, Math.PI * 1.95, Math.PI * 2.25); ctx.arc(128, 128, 84, Math.PI * 2.25, Math.PI * 1.95, true); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#111'; ctx.font = '700 30px RobotoV, Arial'; ctx.textAlign = 'center';
  ctx.fillText('0', 64, 200); ctx.fillText(String(max), 192, 200); ctx.font = '600 24px RobotoV, Arial'; ctx.fillText(label, 128, 186);
  const face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.add(cyl(0.085, 0.085, 0.04, MAT.galvanized, { rx: Math.PI / 2 }));
  g.add(mesh(new THREE.CircleGeometry(0.075, 32), new THREE.MeshStandardMaterial({ map: face, roughness: detalhado ? 0.15 : 0.3 }), { z: 0.021, cast: false }));
  const needle = new THREE.Group();
  needle.position.z = 0.024;
  needle.add(box(0.006, 0.065, 0.004, paint('#c41e24', 0.4, 0), { y: 0.03, cast: false }));
  g.add(needle);
  g.add(cyl(0.012, 0.012, 0.06, MAT.galvanized, { y: -0.1 }, 8));
  if (detalhado) {
    g.add(mesh(new THREE.TorusGeometry(0.081, 0.009, 8, 36), MAT.galvanized, { z: 0.022 }));
    g.add(cyl(0.022, 0.022, 0.025, MAT.galvanized, { y: -0.09 }, 6));
    const sifao = helix({ R: 0.03, pitch: 0.025, turns: 2, r: 0.007, mat: MAT.galvanized, segs: 40 });
    sifao.position.set(-0.03, -0.17, 0);
    g.add(sifao, cyl(0.009, 0.009, 0.02, MAT.galvanized, { y: -0.115 }, 8));
    if (tomada) g.add(cyl(0.009, 0.009, tomada, MAT.galvanized, { y: -0.17, z: -tomada / 2, rx: Math.PI / 2 }, 8));
    acabar(g);
  }
  g.scale.setScalar(size);
  const setValue = v => { needle.rotation.z = -(-Math.PI * 0.75 + (Math.min(Math.max(v, 0), max) / max) * Math.PI * 1.5) + Math.PI; };
  setValue(0);
  return { group: g, parts: { needle }, setValue };
}

export function makeLadder(h = 3, w = 0.45, foot = 0) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(box(0.04, h - foot, 0.04, MAT.galvanized, { x: (s * w) / 2, y: foot + (h - foot) / 2 }));
  for (let y = foot + 0.3; y < h; y += 0.3) g.add(cyl(0.015, 0.015, w, MAT.galvanized, { y, rz: Math.PI / 2 }, 6));
  return { group: g, parts: {} };
}

export function makeChainPost(h = 1.0) {
  const g = group(
    cyl(0.16, 0.18, 0.06, MAT.blackPlastic, { y: 0.03 }),
    cyl(0.035, 0.035, h, MAT.hazard, { y: h / 2 }),
    cyl(0.05, 0.05, 0.05, MAT.safetyYellow, { y: h }),
  );
  return { group: g, parts: {} };
}

export function makeChain(a, b, sag = 0.25) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 6, false);
  return mesh(geo, MAT.chainZebra, { cast: true });
}

const LINK_L = 0.05, LINK_W = 0.03, LINK_PITCH = 0.037;
let linkGeo = null, linkMat = null;
const CH_Y = new THREE.Color('#f2c200'), CH_K = new THREE.Color('#151515');
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function linkAssets() {
  if (linkGeo) return;
  const pts = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pts.push(new THREE.Vector3(Math.sign(c) * Math.pow(Math.abs(c), 0.55) * LINK_L / 2, Math.sign(s) * Math.pow(Math.abs(s), 0.55) * LINK_W / 2, 0));
  }
  linkGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 20, 0.0065, 5, true);
  linkMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0 });
}
export function makeLinkChain(maxLinks = 400, run = 8) {
  linkAssets();
  const im = new THREE.InstancedMesh(linkGeo, linkMat, maxLinks);
  im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
  for (let i = 0; i < maxLinks; i++) im.setColorAt(i, Math.floor(i / run) % 2 ? CH_K : CH_Y);
  im.setCurve = curve => {
    const len = curve.getLength(), n = Math.min(maxLinks, Math.max(0, Math.floor(len / LINK_PITCH)));
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, (i * LINK_PITCH) / len);
      curve.getPointAt(u, _p); curve.getTangentAt(u, _t).normalize();
      _n.crossVectors(_t, _up); if (_n.lengthSq() < 1e-4) _n.set(1, 0, 0); _n.normalize();
      _b.crossVectors(_t, _n).normalize();
      if (i % 2) _m.makeBasis(_t, _n, _b); else _m.makeBasis(_t, _b, _n.negate());
      _m.setPosition(_p);
      im.setMatrixAt(i, _m);
    }
    im.count = n; im.instanceMatrix.needsUpdate = true;
    return im;
  };
  return im;
}
export function makeChainCoil(rm = 0.13, turns = 3.2, height = 0.09) {
  const pts = [], N = Math.ceil(turns * 24);
  for (let i = 0; i <= N; i++) {
    const s = i / N, a = s * turns * Math.PI * 2;
    const r = rm + 0.018 * Math.sin(a * 0.5 + 1) + 0.012 * Math.sin(a * 3);
    pts.push(new THREE.Vector3(Math.cos(a) * r, height * s + 0.012 * Math.sin(a * 2.3), Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const max = Math.ceil(curve.getLength() / LINK_PITCH) + 2;
  return group(makeLinkChain(max).setCurve(curve));
}

export function makeChock() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(0.42, 0); shape.lineTo(0.42, 0.07); shape.quadraticCurveTo(0.13, 0.15, 0.05, 0.27); shape.lineTo(0, 0.27); shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.26, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  geo.translate(-0.21, 0, -0.13);
  const m = mesh(geo, paint('#f2c200', 0.65, 0));
  m.add(box(0.07, 0.05, 0.28, MAT.blackPlastic, { x: -0.13, y: 0.29 }));
  return { group: group(m), parts: {} };
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeCableClamp() {
  const clamp = new THREE.Group();
  clamp.add(box(0.05, 0.12, 0.04, paint('#c41e24', 0.5, 0.3)));
  clamp.add(box(0.07, 0.03, 0.05, MAT.galvanized, { y: 0.07 }));
  return clamp;
}

export function makeGroundReel() {
  const g = new THREE.Group();
  g.add(box(0.5, 0.55, 0.12, MAT.safetyGreen, { y: 1.1 }));
  const drum = new THREE.Group(); drum.position.set(0, 1.12, 0.16);
  drum.add(cyl(0.21, 0.21, 0.02, MAT.safetyGreen, { rx: Math.PI / 2, z: -0.09 }));
  drum.add(mesh(new THREE.TorusGeometry(0.21, 0.01, 6, 28), MAT.safetyGreen, { z: 0.095, cast: false }));
  drum.add(cyl(0.12, 0.12, 0.19, paint('#2a7d3e', 0.6, 0), { rx: Math.PI / 2 }));
  const cableMat = new THREE.MeshStandardMaterial({ color: '#2e8b45', roughness: 0.6 });
  const spiral = [];
  for (let i = 0; i <= 160; i++) {
    const s = i / 160, a = s * 7 * Math.PI * 2, r = 0.128 + 0.07 * Math.abs(Math.sin(s * Math.PI * 1.5));
    spiral.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.07 + 0.14 * Math.abs(((s * 3.5) % 2) - 1)));
  }
  drum.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 320, 0.014, 5, false), cableMat, { cast: false }));
  const tail = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0.0, -0.2, 0.09), V3(0.1, -0.3, 0.08), V3(0.17, -0.2, 0.04), V3(0.18, -0.15, 0.04)]), 16, 0.012, 5, false), cableMat, { cast: false });
  drum.add(tail);
  g.add(drum);
  const clamp = makeCableClamp();
  clamp.position.set(0.18, 0.86, 0.2);
  g.add(clamp);
  return { group: g, parts: { drum, clamp, tail } };
}

export function makeGroundMonitor() {
  const g = group(rbox(0.36, 0.42, 0.1, 0.02, paint('#a9b1b6', 0.85, 0), { y: 1.55 }));
  const led = mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: '#3a0d0d', emissive: '#ff2020', emissiveIntensity: 1.6 }), { y: 1.66, z: 0.055, cast: false });
  g.add(led);
  const tex = boardTexture('ATERRAMENTO', null, { w: 512, h: 160, stripe: '#f3c33c', frame: true });
  g.add(mesh(new THREE.PlaneGeometry(0.32, 0.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { y: 1.47, z: 0.051, cast: false }));
  const setOk = ok => { led.material.emissive.set(ok ? '#25ff6a' : '#ff2020'); led.material.color.set(ok ? '#0d3a18' : '#3a0d0d'); };
  return { group: g, parts: { led }, setOk };
}

export function makeLockbox({ detalhado = false } = {}) {
  const g = new THREE.Group();
  g.add(rbox(0.5, 0.42, 0.1, 0.02, MAT.fireRed, { y: 1.45 }));
  const tex = boardTexture('GUARDA-CHAVES', null, { w: 512, h: 256, stripe: '#c41e24', frame: true });
  g.add(mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), { y: 1.56, z: 0.051, cast: false }));
  const hooks = [];
  for (let i = 0; i < 4; i++) g.add(cyl(0.008, 0.008, 0.05, MAT.galvanized, { x: -0.15 + i * 0.1, y: 1.36, z: 0.07, rx: Math.PI / 2 }, 6));
  const key = group(box(0.03, 0.05, 0.008, MAT.blackPlastic), box(0.012, 0.05, 0.004, MAT.galvanized, { y: -0.05 }));
  key.position.set(-0.05, 1.31, 0.075); key.visible = false;
  const lock = group(rbox(0.05, 0.05, 0.025, 0.006, MAT.fireRed), mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12, Math.PI), MAT.galvanized, { y: 0.025 }));
  lock.position.set(-0.05, 1.27, 0.08); lock.visible = false;
  g.add(key, lock);
  if (detalhado) {
    for (const y of [1.32, 1.58]) g.add(cyl(0.01, 0.01, 0.07, MAT.galvanized, { x: -0.255, y, z: 0.045 }, 8));
    g.add(box(0.02, 0.06, 0.018, MAT.galvanized, { x: 0.22, y: 1.4, z: 0.055 }), cyl(0.012, 0.012, 0.012, MAT.galvanized, { x: 0.22, y: 1.4, z: 0.068, rx: Math.PI / 2 }, 8));
  }
  return { group: g, parts: { key, lock, hooks } };
}

export function makeShower({ detalhado = false } = {}) {
  const green = MAT.safetyGreen;
  const g = new THREE.Group();
  g.add(cyl(0.2, 0.25, 0.05, MAT.concreteWall, { y: 0.025 }));
  g.add(cyl(0.035, 0.035, 2.4, green, { y: 1.2 }));
  g.add(pipe([new THREE.Vector3(0, 2.38, 0), new THREE.Vector3(0, 2.38, 0.45)], 0.03, green));
  g.add(cyl(0.16, 0.04, 0.1, green, { y: 2.3, z: 0.5 }));
  const handle = new THREE.Group(); handle.position.set(0.0, 2.1, 0.2);
  handle.add(cyl(0.008, 0.008, 0.78, MAT.galvanized, { y: -0.11 }, 6));
  handle.add(mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16), green, { y: -0.52 }));
  g.add(handle);
  const eye = new THREE.Group(); eye.position.set(0, 1.0, 0.18);
  eye.add(detalhado ? lathe([[0, -0.045], [0.09, -0.04], [0.14, -0.005], [0.16, 0.04], [0.148, 0.04], [0.12, 0.008], [0.07, -0.014], [0, -0.02]], green, 28) : cyl(0.16, 0.12, 0.08, green));
  eye.add(cyl(0.025, 0.025, 0.06, MAT.galvanized, { x: -0.06, y: 0.05 }, 8), cyl(0.025, 0.025, 0.06, MAT.galvanized, { x: 0.06, y: 0.05 }, 8));
  const plate = box(0.12, 0.08, 0.02, green, { z: 0.18, y: -0.04 });
  eye.add(plate);
  if (detalhado) {
    for (const x of [-0.035, 0.035]) eye.add(box(0.012, 0.012, 0.06, MAT.galvanized, { x, y: -0.02, z: 0.15 }));
    eye.add(cyl(0.02, 0.02, 0.012, MAT.galvanized, { y: -0.015 }, 12));
    g.add(juntas([new THREE.CylinderGeometry(0.11, 0.11, 0.008, 24).translate(0, 0.064, 0.55),
      ...[0.035, 0.065, 0.095].map(raio => new THREE.TorusGeometry(raio, 0.006, 5, 24).rotateX(Math.PI / 2).translate(0, 0.069, 0.55))], MAT.galvanized));
  }
  g.add(eye);
  const tagTex = boardTexture('INSPEÇÃO', 'chuveiro / lava-olhos', { w: 512, h: 256, stripe: '#f3c33c', frame: true });
  const tag = mesh(new THREE.PlaneGeometry(0.14, 0.07), new THREE.MeshStandardMaterial({ map: tagTex, side: THREE.DoubleSide }), { y: 1.5, z: 0.04, cast: false });
  g.add(tag);
  const sign = makeSign(signTexture([{ text: 'CHUVEIRO', size: 120, color: '#fff' }, { text: 'DE EMERGÊNCIA', size: 80, color: '#fff' }], { w: 512, h: 512, bg: '#1f8f4a', border: '#fff' }), 0.5, 0.5);
  sign.position.set(0, 2.9, 0.052);
  g.add(cyl(0.025, 0.025, 0.7, green, { y: 2.7 }), sign);
  return { group: g, parts: { handle, plate, tag, eye } };
}

export function makeSampleBottle() {
  const g = new THREE.Group();
  g.add(cyl(0.035, 0.035, 0.14, new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false }), { y: 0.07 }, 14));
  const cap = cyl(0.02, 0.02, 0.03, MAT.blackPlastic, { y: 0.155 }, 10);
  g.add(cap);
  const fill = cyl(0.032, 0.032, 0.13, MAT.sampleGreen, { y: 0.07, cast: false }, 14);
  fill.scale.y = 0.001; fill.visible = false;
  g.add(fill);
  g.userData.parts = { fill, cap };
  return { group: g, parts: { fill, cap } };
}

export function setSampleFill(bottle, k) {
  const { fill } = bottle.userData.parts;
  fill.visible = k > 0.001;
  fill.scale.y = Math.max(0.001, k);
  fill.position.y = 0.005 + 0.065 * k;
  return 0.005 + 0.13 * k;
}

export function makeCone({ detalhado = false } = {}) {
  const corpo = cyl(0.02, 0.13, 0.62, MAT.cone, { y: 0.34 }, 16);
  if (!detalhado) return group(box(0.32, 0.03, 0.32, MAT.blackPlastic, { y: 0.015 }), corpo, cyl(0.07, 0.1, 0.1, MAT.white, { y: 0.42 }, 16));
  const raio = y => 0.13 - ((y - 0.03) / 0.62) * 0.11 + 0.003;
  const faixa = (y, h) => cyl(raio(y + h / 2), raio(y - h / 2), h, MAT.white, { y, cast: false }, 16);
  return group(chamferBox(0.32, 0.03, 0.32, 0.008, MAT.blackPlastic, { y: 0.015 }), corpo, faixa(0.43, 0.08), faixa(0.27, 0.07));
}

export function makeColumn(h, mat = MAT.steelGrey, w = 0.25) {
  return group(box(w, h, w, mat, { y: h / 2 }), box(w * 1.8, 0.04, w * 1.8, MAT.darkSteel, { y: 0.02 }));
}

export function makeCorrugatedRoof(w, d, waves = 40, amp = 0.035) {
  const geo = new THREE.PlaneGeometry(w, d, waves * 4, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / w) * waves * Math.PI * 2) * amp);
  geo.computeVertexNormals();
  return mesh(geo, MAT.roofOrange, { rx: -Math.PI / 2 });
}

export function makeBayRoof({ cx = 0, steel, trim }) {
  const W = 16.4, D = 27.5, ONDAS = 60, AMP = 0.04, Y = 6.82, CAIMENTO = 0.012;
  const VIGA_TOPO = 6.5, TERCA_H = 0.1, TERCAS = 19, Z = 13.2, VIGAS_X = [-7.6, 0, 7.6];
  const roof = makeCorrugatedRoof(W, D, ONDAS, AMP);
  roof.position.set(cx, Y, 0);
  roof.rotation.x = -Math.PI / 2 + CAIMENTO;
  roof.updateMatrixWorld(true);
  roof.geometry.computeBoundingBox();
  const amp = -roof.geometry.boundingBox.min.z;
  const baixo = z => Y - CAIMENTO * z - amp;

  const frame = new THREE.Group(), estrutura = new THREE.Group();
  const vigas = [];
  for (const x of VIGAS_X) {
    const geo = new THREE.BoxGeometry(0.2, 1, Z * 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? baixo(p.getZ(i)) - TERCA_H : VIGA_TOPO);
    geo.computeVertexNormals();
    vigas.push(geo.translate(cx + x, 0, 0));
  }
  for (let i = 0; i < TERCAS; i++) {
    const z = -Z + (i * Z * 2) / (TERCAS - 1);
    vigas.push(new THREE.BoxGeometry(16, TERCA_H, 0.06).translate(cx, baixo(z) - TERCA_H / 2, z));
  }
  estrutura.add(juntas(vigas, steel));

  const crista = z => Y - CAIMENTO * z + amp;
  const alto = 0.14, meio = z => crista(z) + 0.02 - alto / 2;
  const aba = [];
  for (const s of [-1, 1]) {
    aba.push(new THREE.BoxGeometry(0.02, alto, D).rotateX(CAIMENTO).translate(cx + s * W / 2, meio(0), 0));
    aba.push(new THREE.BoxGeometry(W, alto, 0.02).translate(cx, meio(s * D / 2), s * D / 2));
  }
  aba.push(new THREE.BoxGeometry(W + 0.2, 0.16, 0.22).translate(cx, meio(D / 2) - alto / 2 - 0.08, D / 2 + 0.05));
  const inverso = roof.matrixWorld.clone().invert();
  aba.forEach(g => g.applyMatrix4(inverso));
  roof.add(juntas(aba, trim));

  const topo = meio(D / 2) - alto / 2 - 0.12;
  for (const s of [-1, 1]) {
    const x = cx + s * 7.8, v = (y, z) => new THREE.Vector3(x, y, z);
    frame.add(pipePath([v(topo, D / 2 + 0.05), v(topo - 0.18, D / 2 + 0.05), v(topo - 0.42, 13.05), v(0.22, 13.05), v(0.1, 13.17)], 0.05, trim, { bend: 0.09, radial: 8 }));
  }

  let cacos = null;
  function quebrar() {
    if (!cacos) {
      cacos = [];
      const caco = (centro, quat) => {
        const g = new THREE.Group();
        g.position.copy(centro); if (quat) g.quaternion.copy(quat);
        g.visible = false;
        roof.parent.add(g); cacos.push(g);
        g.updateMatrix();
        return g;
      };
      const por = (g, geos, de) => {
        const inv = g.matrix.clone().invert();
        geos.forEach(x => x.applyMatrix4(inv));
        const m = juntas(geos, de.material); m.userData.de = de; g.add(m);
      };
      const telha = roof, rufo = roof.children[0], aco = estrutura.children[0];
      const w = W / 2, d = D / 3;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
        const px = -W / 2 + w * (i + 0.5), py = -D / 2 + d * (j + 0.5);
        const geo = new THREE.PlaneGeometry(w, d, (ONDAS / 2) * 4, 1), p = geo.attributes.position;
        for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(((p.getX(k) + px) / W) * ONDAS * Math.PI * 2) * AMP);
        geo.computeVertexNormals();
        const g = caco(new THREE.Vector3(px, py, 0).applyQuaternion(roof.quaternion).add(roof.position), roof.quaternion);
        const chapa = mesh(geo, telha.material); chapa.userData.de = telha; g.add(chapa);
        const z = -py, lado = i ? 1 : -1;
        const aba = [new THREE.BoxGeometry(0.02, alto, d).rotateX(CAIMENTO).translate(cx + lado * W / 2, meio(z), z)];
        if (j !== 1) { const zb = j ? -D / 2 : D / 2; aba.push(new THREE.BoxGeometry(w, alto, 0.02).translate(cx + px, meio(zb), zb)); }
        por(g, aba, rufo);
      }
      for (const s of [-1, 1]) {
        const c = new THREE.Vector3(cx + s * (W + 0.2) / 4, meio(D / 2) - alto / 2 - 0.08, D / 2 + 0.05);
        por(caco(c), [new THREE.BoxGeometry((W + 0.2) / 2, 0.16, 0.22).translate(c.x, c.y, c.z)], rufo);
      }
      for (let j = 0; j < 3; j++) {
        const z0 = -Z + (j * Z * 2) / 3, z1 = -Z + ((j + 1) * Z * 2) / 3, zc = (z0 + z1) / 2;
        const geos = VIGAS_X.map(x => {
          const geo = new THREE.BoxGeometry(0.2, 1, z1 - z0).translate(0, 0, zc), p = geo.attributes.position;
          for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) > 0 ? baixo(p.getZ(k)) - TERCA_H : VIGA_TOPO);
          geo.computeVertexNormals();
          return geo.translate(cx + x, 0, 0);
        });
        for (let i = 0; i < TERCAS; i++) {
          const z = -Z + (i * Z * 2) / (TERCAS - 1);
          if (z >= z0 && z < z1 + (j === 2 ? 0.01 : 0)) geos.push(new THREE.BoxGeometry(16, TERCA_H, 0.06).translate(cx, baixo(z) - TERCA_H / 2, z));
        }
        por(caco(new THREE.Vector3(cx, VIGA_TOPO + 0.15, zc)), geos, aco);
      }
    }
    for (const g of cacos) for (const m of g.children) m.material = m.userData.de.material;
    return cacos;
  }
  return { roof, frame, estrutura, quebrar };
}

export function makeStorageTank({ r, h, mat, label, sub, lineColor = '#e8701c', detalhado = false }) {
  const g = new THREE.Group();
  g.add(cyl(r, r, h, mat, { y: h / 2 }, 48));
  g.add(cyl(0.3, r, 0.6, mat, { y: h + 0.3 }, 48));
  g.add(cyl(r + 0.12, r + 0.12, 0.25, MAT.concreteWall, { y: 0.12 }, 48));
  g.add(mesh(new THREE.TorusGeometry(r * 0.95, 0.025, 6, 48), MAT.safetyYellow, { y: h + 1.0, rx: Math.PI / 2 }));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(cyl(0.02, 0.02, 1.0, MAT.safetyYellow, { x: Math.cos(a) * r * 0.95, y: h + 0.5, z: Math.sin(a) * r * 0.95 }, 6)); }
  const lad = makeLadder(h + 0.8, 0.5).group; lad.position.set(-r - 0.12, 0, 0); lad.rotation.y = Math.PI / 2; g.add(lad);
  const tex = tankTexture(label, sub, lineColor);
  const arc = 2.4 / (r + 0.02);
  const sign = mesh(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 1.0, 24, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.2 }), { y: h * 0.62, cast: false });
  g.add(sign);
  if (detalhado) g.add(acessoriosDoTanque(r, h));
  return { group: g, parts: { sign } };
}

function acessoriosDoTanque(r, h) {
  const g = new THREE.Group(), mat = MAT.galvanized;
  const frente = (ang, y, raio, sai) => {
    const p = new THREE.Group();
    p.position.set(Math.sin(ang) * r, y, Math.cos(ang) * r); p.rotation.y = ang;
    p.add(cyl(raio, raio, sai + 0.05, mat, { z: (sai - 0.05) / 2, rx: Math.PI / 2 }));
    const f = flangeBolted(raio, { mat, bolts: raio > 0.1 ? 12 : 8 }); f.position.z = sai; p.add(f);
    g.add(p);
  };
  frente(0, 1.35, 0.16, 0.035);
  g.add(mesh(new THREE.TorusGeometry(0.27, 0.022, 8, 36), mat, { y: 1.35, z: r + 0.05 }));
  g.add(pipePath([[-0.08, 1.35, r + 0.05], [-0.08, 1.35, r + 0.09], [0.08, 1.35, r + 0.09], [0.08, 1.35, r + 0.05]].map(p => new THREE.Vector3(...p)), 0.012, mat, { bend: 0.025 }));
  g.add(box(0.05, 0.16, 0.04, mat, { x: -0.31, y: 1.35, z: r + 0.015 }));
  for (const a of [-0.5, 0.5]) frente(a, 0.6, 0.045, 0.065);
  const x = r * 0.4, z = -r * 0.35, y = h + (0.6 * (r - Math.hypot(x, z))) / (r - 0.3);
  g.add(pipePath([[x, y - 0.05, z], [x, y + 0.45, z], [x + 0.25, y + 0.45, z], [x + 0.25, y + 0.22, z]].map(p => new THREE.Vector3(...p)), 0.045, mat, { bend: 0.12 }));
  const porcas = boltRing(16, r + 0.07, { r: 0.025, h: 0.06 }); porcas.position.y = 0.27; g.add(porcas);
  const R = 0.36, xe = -r - 0.12, topo = h + 0.8;
  for (let a = 2.2; a <= topo; a += 0.9) {
    g.add(mesh(new THREE.TorusGeometry(R, 0.02, 6, 20, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2), MAT.galvanized, { x: xe, y: a }));
    for (const s of [-1, 1]) g.add(box(0.035, 0.02, R - 0.24, MAT.galvanized, { x: xe, y: a, z: s * (R + 0.24) / 2 }));
  }
  const ultima = 2.2 + Math.floor((topo - 2.2) / 0.9) * 0.9;
  for (let i = 0; i < 5; i++) {
    const a = (-60 + i * 30) * (Math.PI / 180);
    g.add(box(0.035, ultima - 2.2, 0.018, MAT.galvanized, { x: xe - Math.cos(a) * R, y: (ultima + 2.2) / 2, z: Math.sin(a) * R, ry: a }));
  }
  g.updateMatrixWorld(true);
  const geos = [];
  g.traverse(o => { if (o.isMesh) { geos.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); o.geometry.dispose(); } });
  return juntas(geos, MAT.galvanized);
}

export function makePump(color = '#2f5f9e', { detalhado = false } = {}) {
  if (detalhado) return makePumpDetalhada(color);
  const g = new THREE.Group();
  g.add(box(1.4, 0.12, 0.6, MAT.darkSteel, { y: 0.06 }));
  for (const x of [-0.5, -0.1]) g.add(box(0.14, 0.1, 0.24, MAT.darkSteel, { x, y: 0.17 }));
  g.add(box(0.16, 0.07, 0.24, MAT.darkSteel, { x: 0.25, y: 0.155 }));
  g.add(cyl(0.18, 0.18, 0.6, paint(color, 0.4, 0.5), { x: -0.3, y: 0.38, rz: Math.PI / 2 }, 20));
  for (let i = 0; i < 8; i++) g.add(box(0.5, 0.02, 0.4, paint(color, 0.45, 0.5), { x: -0.3, y: 0.38, rx: (i * Math.PI) / 8 }));
  g.add(cyl(0.22, 0.22, 0.18, MAT.galvanized, { x: 0.25, y: 0.38, rz: Math.PI / 2 }, 24));
  g.add(cyl(0.07, 0.07, 0.3, MAT.darkSteel, { x: 0.25, y: 0.38, z: 0.2, rx: Math.PI / 2 }, 14));
  g.add(cyl(0.06, 0.06, 0.3, MAT.darkSteel, { x: 0.25, y: 0.68 }, 14));
  return { group: g, parts: {} };
}

function makePumpDetalhada(color) {
  const g = new THREE.Group();
  const tinta = propMat(paint(color, 0.4, 0.5)), ferro = MAT.darkSteel, zinco = MAT.galvanized;
  const X = -0.3, Y = 0.38;
  g.add(chamferBox(1.4, 0.12, 0.6, 0.015, ferro, { y: 0.06 }));
  for (const x of [-0.63, 0.63]) for (const z of [-0.23, 0.23]) g.add(cyl(0.025, 0.025, 0.025, zinco, { x, y: 0.13, z }, 6));
  for (const x of [-0.5, -0.1]) g.add(chamferBox(0.14, 0.1, 0.24, 0.008, ferro, { x, y: 0.17 }));
  g.add(box(0.16, 0.07, 0.24, ferro, { x: 0.25, y: 0.155 }));
  g.add(cyl(0.17, 0.17, 0.56, tinta, { x: X, y: Y, rz: Math.PI / 2 }, 24));
  for (const x of [-0.27, 0.27]) g.add(cyl(0.182, 0.182, 0.04, tinta, { x: X + x, y: Y, rz: Math.PI / 2 }, 24));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    g.add(box(0.46, 0.012, 0.032, tinta, { x: X, y: Y + Math.sin(a) * 0.178, z: Math.cos(a) * 0.178, rx: -a }));
  }
  g.add(cyl(0.188, 0.188, 0.07, ferro, { x: -0.62, y: Y, rz: Math.PI / 2 }, 24));
  for (const r of [0.05, 0.1, 0.15]) g.add(mesh(new THREE.TorusGeometry(r, 0.006, 6, 28), zinco, { x: -0.658, y: Y, ry: Math.PI / 2 }));
  for (let i = 0; i < 4; i++) g.add(box(0.006, 0.34, 0.01, zinco, { x: -0.66, y: Y, rx: (i * Math.PI) / 4 }));
  g.add(chamferBox(0.17, 0.08, 0.15, 0.012, tinta, { x: X, y: Y + 0.215 }));
  g.add(cyl(0.022, 0.022, 0.04, zinco, { x: X - 0.1, y: Y + 0.215, rz: Math.PI / 2 }, 6));
  g.add(cyl(0.045, 0.045, 0.2, zinco, { x: 0.07, y: Y, rz: Math.PI / 2 }, 12));
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 18, 1, true, 0, Math.PI), zinco, { x: 0.08, y: Y, rz: Math.PI / 2 }));
  for (const x of [0.01, 0.15]) g.add(mesh(new THREE.TorusGeometry(0.1, 0.007, 6, 18, Math.PI), zinco, { x, y: Y, ry: Math.PI / 2 }));
  g.add(cyl(0.22, 0.22, 0.16, zinco, { x: 0.25, y: Y, rz: Math.PI / 2 }, 28));
  const tampa = boltRing(8, 0.15, { r: 0.012, h: 0.025, mat: ferro, axis: 'x' }); tampa.position.set(0.335, Y, 0); g.add(tampa);
  g.add(cyl(0.09, 0.09, 0.04, zinco, { x: 0.35, y: Y, rz: Math.PI / 2 }, 20));
  g.add(cyl(0.07, 0.07, 0.3, ferro, { x: 0.25, y: Y, z: 0.2, rx: Math.PI / 2 }, 14));
  g.add(cyl(0.06, 0.06, 0.3, ferro, { x: 0.25, y: 0.68 }, 14));
  const suc = flangeBolted(0.065, { mat: ferro, axis: 'z' }); suc.position.set(0.25, Y, 0.33); g.add(suc);
  const rec = flangeBolted(0.055, { mat: ferro, axis: 'y' }); rec.position.set(0.25, 0.74, 0); g.add(rec);
  g.add(box(0.15, 0.1, 0.012, zinco, { x: X, y: Y + 0.02, z: 0.2 }));
  const placa = createLabelAtlas().plane('motor', 0.135, 0.09, { x: X, y: Y + 0.02, z: 0.2075 });
  placa.userData.noGlow = true;
  g.add(placa);
  acabar(g);
  return { group: g, parts: {} };
}

export function makeControlPanel({ detalhado = false } = {}) {
  const g = new THREE.Group();
  for (const x of [-0.3, 0.3]) g.add(detalhado ? cyl(0.035, 0.035, 1.0, MAT.steelGrey, { x, y: 0.5 }) : box(0.06, 1.0, 0.06, MAT.steelGrey, { x, y: 0.5 }));
  if (detalhado) {
    g.add(juntas([-1, 1].flatMap(s => [1.1, 1.3, 1.5].map(y => new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8).translate(s * 0.455, y, 0.08))), MAT.steelGrey));
    g.add(box(0.01, 0.37, 0.008, MAT.steelGrey, { y: 1.2, z: 0.11 }));
    const v = (y, z) => new THREE.Vector3(0, y, z);
    g.add(pipePath([v(1.02, -0.04), v(0.1, -0.04), v(0.02, -0.12)], 0.02, MAT.steelGrey, { bend: 0.06, radial: 8 }));
  }
  g.add(rbox(0.9, 0.6, 0.22, 0.03, paint('#c9cfd3', 0.45, 0.4), { y: 1.3 }));
  const tex = panelTexture('BOMBAS · BAIA 02', 'TQ-01', 'TQ-02');
  g.add(mesh(new THREE.PlaneGeometry(0.84, 0.21), new THREE.MeshStandardMaterial({ map: tex }), { y: 1.5, z: 0.111, cast: false }));
  const lamps = {}, buttons = {};
  for (const [i, line] of [['-0.22', 'TQ01'], ['0.22', 'TQ02']].map(([x, l]) => [+x, l])) {
    const on = cyl(0.03, 0.03, 0.03, paint('#1f9d55', 0.4, 0), { x: i - 0.06, y: 1.28, z: 0.12, rx: Math.PI / 2 }, 16);
    const off = cyl(0.03, 0.03, 0.03, paint('#c41e24', 0.4, 0), { x: i + 0.06, y: 1.28, z: 0.12, rx: Math.PI / 2 }, 16);
    const lamp = mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ color: '#203020', emissive: '#000000' }), { x: i, y: 1.18, z: 0.115, cast: false });
    lamp.material.userData.detalhe = 'nao';
    g.add(on, off, lamp);
    lamps[line] = lamp; buttons[line] = { on, off };
  }
  const setLamp = (line, running) => {
    lamps[line].material.emissive.set(running ? '#25ff6a' : '#000000');
    lamps[line].material.emissiveIntensity = running ? 2 : 0;
  };
  return { group: g, parts: { lamps, buttons }, setLamp };
}

export function makeRadio({ detalhado = false } = {}) {
  const g = new THREE.Group();
  g.add(rbox(0.24, 0.16, 0.12, 0.015, MAT.blackPlastic, { y: 1.45 }));
  g.add(cyl(0.006, 0.006, 0.25, MAT.blackPlastic, { x: 0.09, y: 1.65 }, 6));
  g.add(box(0.12, 0.06, 0.005, paint('#4aa3ff', 0.3, 0), { y: 1.47, z: 0.062, cast: false }));
  const mic = rbox(0.05, 0.08, 0.03, 0.01, MAT.blackPlastic, { x: -0.145, y: 1.38, z: 0.04 });
  g.add(mic);
  if (detalhado) {
    g.add(juntas([...[0, 1, 2, 3, 4].map(i => new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8).rotateX(Math.PI / 2).translate(-0.064 + i * 0.032, 1.514, 0.062)),
      ...[0, 1, 2].map(i => new THREE.BoxGeometry(0.14, 0.007, 0.008).translate(0, 1.388 + i * 0.015, 0.062)),
      new THREE.BoxGeometry(0.28, 0.2, 0.01).translate(0, 1.45, -0.053)], MAT.blackPlastic));
    const fio = helix({ R: 0.015, pitch: 0.018, turns: 5, r: 0.004, mat: MAT.blackPlastic, segs: 90 });
    fio.position.set(-0.16, 1.25, 0.04);
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    g.add(fio, pipePath([v(-0.145, 1.25, 0.04), v(-0.07, 1.24, 0.04), v(-0.07, 1.375, 0.02)], 0.004, MAT.blackPlastic, { bend: 0.03, radial: 6 }));
  }
  return { group: g, parts: { mic } };
}

export function makeTimeClock() {
  const g = new THREE.Group();
  const corpo = paint('#2b343c', 0.45, 0.4), preto = paint('#05080a', 0.8, 0);
  g.add(rbox(0.34, 0.42, 0.09, 0.02, corpo, {}));
  g.add(box(0.42, 0.48, 0.008, preto, { y: -0.01, z: -0.046, cast: false }));
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 341;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const telaGeo = new THREE.PlaneGeometry(0.3, 0.2), telaUv = telaGeo.attributes.uv;
  for (let i = 0; i < telaUv.count; i++) telaUv.setY(i, telaUv.getY(i) * (1 - 8 / cv.height));
  const telaMat = new THREE.MeshBasicMaterial({ map: tex });
  g.add(mesh(telaGeo, telaMat, { y: 0.1, z: 0.047, cast: false }));
  const reader = mesh(new THREE.BoxGeometry(0.12, 0.09, 0.015), paint('#0d4f9c', 0.4, 0.3), { x: 0.075, y: -0.06, z: 0.05, cast: false });
  g.add(reader);
  const luzGeo = new THREE.BoxGeometry(0.016, 0.016, 0.006), luzUv = luzGeo.attributes.uv;
  for (let i = 0; i < luzUv.count; i++) luzUv.setXY(i, 4 / cv.width, 1 - 4 / cv.height);
  g.add(mesh(luzGeo, telaMat, { x: 0.118, y: -0.03, z: 0.0585, cast: false }));
  const teclas = [];
  for (let l = 0; l < 4; l++) for (let c = 0; c < 3; c++) teclas.push(new THREE.BoxGeometry(0.03, 0.02, 0.01).translate(-0.12 + c * 0.04, -0.027 - l * 0.027, 0.047));
  g.add(juntas(teclas, preto, { cast: false }));
  g.add(box(0.15, 0.012, 0.012, preto, { y: -0.17, z: 0.047, cast: false }));
  g.add(box(0.4, 0.11, 0.008, preto, { y: 0.29, z: -0.046, cast: false }));
  const nome = createLabelAtlas().plane('relogio', 0.38, 0.095, { y: 0.29, z: -0.0415 });
  nome.userData.noGlow = true;
  g.add(nome);
  const paperGeo = new THREE.PlaneGeometry(0.1, 0.16); paperGeo.translate(0, -0.08, 0);
  const paper = mesh(paperGeo, new THREE.MeshStandardMaterial({ color: '#fbfaf4', roughness: 0.9, side: THREE.DoubleSide }), { y: -0.17, z: 0.056, cast: false });
  paper.userData.noBatch = true; paper.userData.noGlow = true; paper.visible = false;
  g.add(paper);
  const show = (lines, alerta = null) => {
    const x = cv.getContext('2d'), H = cv.height;
    x.fillStyle = '#061a12'; x.fillRect(0, 0, 512, H);
    x.fillStyle = '#7dffb0'; x.fillRect(0, 0, 8, 8);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const all = alerta ? [...lines, alerta] : lines;
    const step = H / (all.length + 1);
    all.forEach((line, i) => {
      const isAlert = alerta && i === all.length - 1;
      let size = isAlert ? 64 : i === lines.length - 1 && lines.length > 2 ? (alerta ? 52 : lines.length > 3 ? 70 : 78) : 44;
      x.fillStyle = isAlert ? '#ff6b4a' : '#7dffb0';
      do { x.font = `800 ${size}px RobotoV, Arial`; size -= 2; } while (x.measureText(line).width > 480 && size > 18);
      const y = !alerta && lines.length === 4 ? [36, 86, 132, 208][i] * H / 256 : step * (i + 1);
      x.fillText(line, 256, y);
    });
    tex.needsUpdate = true;
  };
  return { group: g, reader, paper, show };
}

function portaDeArmario(mat) {
  const partes = [new THREE.BoxGeometry(0.58, 1.68, 0.03).translate(-0.29, 0, 0)];
  for (let i = 0; i < 5; i++) partes.push(new THREE.BoxGeometry(0.34, 0.022, 0.012).rotateX(0.6).translate(-0.29, 0.66 - i * 0.045, 0.018));
  partes.push(new THREE.BoxGeometry(0.022, 0.15, 0.026).translate(-0.5, -0.02, 0.027));
  partes.push(new THREE.BoxGeometry(0.116, 0.084, 0.006).translate(-0.29, 0.34, 0.017));
  return juntas(partes, mat);
}

export function makeLockers({ bodyMat, doorMat }) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) g.add(box(0.6, 1.7, 0.5, bodyMat, { x: -0.62 + i * 0.62, y: 0.95 }));
  g.add(box(1.84, 0.1, 0.46, MAT.darkSteel, { y: 0.05, z: -0.02 }));
  const topo = new THREE.BoxGeometry(1.84, 0.1, 0.5), pos = topo.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setY(i, -0.035);
  topo.computeVertexNormals();
  g.add(mesh(topo, bodyMat, { y: 1.85 }));
  const etiqueta = (n, x, y, z) => {
    const e = createLabelAtlas().plane('armario_0' + n, 0.096, 0.064, { x, y, z });
    e.userData.noGlow = true; e.userData.lote = 'vestiario';
    return e;
  };
  let door = null;
  for (let i = 0; i < 3; i++) {
    const dobradica = -0.32 + i * 0.62, folha = portaDeArmario(doorMat);
    if (i === 1) {
      door = new THREE.Group(); door.position.set(dobradica, 0.95, 0.26);
      door.add(folha, etiqueta(i + 1, -0.29, 0.34, 0.0215));
      g.add(door);
    } else {
      folha.position.set(dobradica, 0.95, 0.26); folha.castShadow = false;
      g.add(folha, etiqueta(i + 1, dobradica - 0.29, 1.29, 0.2815));
    }
  }
  return { group: g, door };
}

export function makeSlatBench({ w = 0.45, d = 1.5, topo = 0.51 } = {}) {
  const g = new THREE.Group();
  const ripa = (w - 3 * 0.016) / 4;
  for (let i = 0; i < 4; i++) g.add(box(ripa, 0.035, d, MAT.wood, { x: -w / 2 + ripa / 2 + i * (ripa + 0.016), y: topo - 0.0175 }));
  const barras = [];
  for (const z of [-(d / 2 - 0.1), d / 2 - 0.1]) {
    for (const x of [-(w / 2 - 0.05), w / 2 - 0.05]) barras.push(new THREE.BoxGeometry(0.03, topo - 0.035, 0.03).translate(x, (topo - 0.035) / 2, z));
    for (const y of [0.1, topo - 0.05]) barras.push(new THREE.BoxGeometry(w - 0.1, 0.03, 0.03).translate(0, y, z));
  }
  g.add(juntas(barras, MAT.darkSteel));
  return g;
}

export function makeHangerRod({ x, y, z0, z1, parede, ganchos }) {
  const g = new THREE.Group(), r = 0.025, mat = MAT.galvanized;
  g.add(cyl(r, r, z1 - z0, mat, { x, y, z: (z0 + z1) / 2, rx: Math.PI / 2 }, 12));
  for (const z of [z0 + 0.04, z1 - 0.04]) {
    g.add(pipePath([V3(parede, y, z), V3(x, y, z)], 0.014, mat));
    g.add(cyl(0.045, 0.045, 0.012, mat, { x: parede + 0.006, y, z, rz: Math.PI / 2 }, 12));
  }
  for (const z of ganchos) g.add(pipePath([V3(x, y - r + 0.005, z), V3(x, y - 0.07, z), V3(x + 0.045, y - 0.07, z), V3(x + 0.045, y - 0.035, z)], 0.006, mat, { bend: 0.015, radial: 6 }));
  return g;
}

export function colliderFrom(objs, { margin = 0.02, ground = true, ...extra } = {}) {
  const b = new THREE.Box3();
  for (const o of [].concat(objs)) { if (o.isBox3) { b.union(o); continue; } o.updateWorldMatrix(true, true); b.expandByObject(o); }
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const y0 = ground ? 0 : Math.max(0, b.min.y);
  return { type: 'box', cx: c.x, cz: c.z, hx: s.x / 2 + margin, hz: s.z / 2 + margin, rot: 0, y0, h: b.max.y - y0, ...extra };
}

export function circleFrom(obj, { margin = 0.02, ...extra } = {}) {
  obj.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  return { type: 'circle', cx: c.x, cz: c.z, r: Math.max(s.x, s.z) / 2 + margin, y0: 0, h: b.max.y, ...extra };
}

export function makeLabBench() {
  const dark = paint('#1d2429', 0.5, 0.3), light = paint('#cfd6da', 0.55, 0.2);
  const pc = new THREE.Group();
  pc.add(box(0.2, 0.02, 0.22, dark, { y: 0.01 }), box(0.03, 0.11, 0.05, dark, { y: 0.075 }), box(0.035, 0.26, 0.42, dark, { y: 0.26 }));
  pc.add(mesh(new THREE.PlaneGeometry(0.39, 0.23), paint('#070b0e', 0.25, 0.1), { x: 0.0185, y: 0.26, ry: Math.PI / 2, cast: false }));
  pc.add(box(0.14, 0.012, 0.38, dark, { x: 0.3, y: 0.006 }), box(0.06, 0.02, 0.04, dark, { x: 0.3, y: 0.012, z: 0.3 }));
  for (let r = 0; r < 4; r++) pc.add(box(0.025, 0.006, 0.34, paint('#3a454c', 0.6, 0.1), { x: 0.255 + r * 0.03, y: 0.015 }));
  pc.userData.noBatch = true;
  const an = new THREE.Group();
  an.add(rbox(0.34, 0.2, 0.3, 0.02, light, { y: 0.1 }));
  an.add(box(0.345, 0.03, 0.305, dark, { y: 0.015 }));
  const dc = document.createElement('canvas'); dc.width = 160; dc.height = 60;
  const dx = dc.getContext('2d'), dtex = new THREE.CanvasTexture(dc); dtex.colorSpace = THREE.SRGBColorSpace;
  an.add(mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: dtex, toneMapped: false }), { x: 0.171, y: 0.12, z: 0.0, ry: Math.PI / 2, cast: false }));
  const led = mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshStandardMaterial({ color: '#1b242c', emissive: '#223038', emissiveIntensity: 0.3 }), { x: 0.172, y: 0.05, z: 0.1, cast: false });
  led.userData.noGlow = true; an.add(led);
  const carousel = new THREE.Group(); carousel.position.set(0.04, 0.205, -0.06);
  carousel.add(cyl(0.085, 0.085, 0.015, MAT.galvanized, {}, 24));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; carousel.add(cyl(0.012, 0.012, 0.05, paint('#7fb7d9', 0.2, 0), { x: Math.cos(a) * 0.06, y: 0.032, z: Math.sin(a) * 0.06 }, 8)); }
  an.add(carousel);
  an.add(cyl(0.045, 0.045, 0.012, dark, { x: -0.06, y: 0.206, z: 0.07 }, 16));
  an.userData.noBatch = true;
  let spin = 0, lastD = -1;
  const update = (running, dt, t, prog) => {
    spin += dt * (running ? 3.5 : 0); carousel.rotation.y = spin;
    led.material.emissive.set(running ? '#ffb000' : '#223038'); led.material.emissiveIntensity = running ? 1.2 + Math.sin(t * 8) * 0.8 : 0.3;
    const key = Math.floor(t * 8);
    if (key === lastD && !running) return;
    lastD = key;
    dx.fillStyle = '#071018'; dx.fillRect(0, 0, 160, 60);
    if (running) {
      for (let i = 0; i < 12; i++) { const h = 8 + 36 * Math.abs(Math.sin(t * 5 + i * 0.9)) * (0.4 + prog * 0.6); dx.fillStyle = i < prog * 12 ? '#f2b01e' : '#38e07a'; dx.fillRect(8 + i * 12, 54 - h, 8, h); }
    } else { dx.fillStyle = '#6f8796'; dx.font = '600 16px sans-serif'; dx.textBaseline = 'middle'; dx.fillText('PRONTO', 46, 30); }
    dtex.needsUpdate = true;
  };
  return { pc, analyzer: an, carousel, led, parts: { update } };
}

export function makeBundGate({ w = 1.0, h = 1.0, t = 0.25 } = {}) {
  const bx = (bw, bh, bd, x, y, z = 0) => new THREE.BoxGeometry(bw, bh, bd).translate(x, y, z);
  const cy = (r, alt, x, y, z, seg = 10) => new THREE.CylinderGeometry(r, r, alt, seg).translate(x, y, z);
  const eixoZ = (r, comp, x, y, z, seg = 6) => new THREE.CylinderGeometry(r, r, comp, seg).rotateX(Math.PI / 2).translate(x, y, z);
  const listra = x => {
    const s = new THREE.Shape([new THREE.Vector2(x, 0.09), new THREE.Vector2(x + 0.055, 0.09), new THREE.Vector2(x + 0.145, 0.18), new THREE.Vector2(x + 0.09, 0.18)]);
    return new THREE.ShapeGeometry(s).translate(0, 0, 0.0315);
  };
  const borda = t / 2;
  const amarelo = [
    bx(0.92, 0.92, 0.04, 0, 0.52, 0.01),
    ...[-0.435, 0.435].map(x => bx(0.05, 0.92, 0.025, x, 0.52, 0.042)),
    bx(0.82, 0.05, 0.025, 0, 0.955, 0.042), bx(0.82, 0.03, 0.025, 0, 0.075, 0.042),
    ...[0.205, 0.44, 0.70].map(y => bx(0.82, 0.035, 0.022, 0, y, 0.041)),
  ];
  const escuro = [
    ...[-0.47, 0.47].map(x => bx(0.018, 0.94, 0.055, x, 0.52, 0.012)),
    bx(0.958, 0.014, 0.055, 0, 0.055, 0.012), bx(0.958, 0.014, 0.055, 0, 0.987, 0.012),
    ...[-w / 2, w / 2].map(x => bx(0.04, h + 0.02, t + 0.02, x, (h + 0.02) / 2)),
    ...[-0.555, 0.555].map(x => bx(0.07, h + 0.02, 0.012, x, (h + 0.02) / 2, borda + 0.006)),
    ...[-0.36, -0.27, -0.18, -0.09, 0, 0.09, 0.18, 0.27].map(x => listra(x - 0.035)),
    ...[0.24, 0.57, 0.84].flatMap(y => [bx(0.21, 0.042, 0.012, -0.37, y, 0.061), bx(0.045, 0.06, 0.06, -0.502, y, 0.055)]),
    ...[0.32, 0.80].flatMap(y => [bx(0.04, 0.075, 0.06, 0.505, y, 0.07)]),
    bx(0.085, 0.032, 0.008, 0.425, 0.575, 0.058),
  ];
  const metal = [
    ...[0.24, 0.57, 0.84].flatMap(y => [cy(0.024, 0.11, -0.474, y, 0.072), cy(0.013, 0.022, -0.474, y + 0.064, 0.072),
      ...[-0.33, -0.43].map(x => eixoZ(0.009, 0.012, x, y, 0.07))]),
    ...[0.32, 0.80].flatMap(y => [eixoZ(0.032, 0.03, 0.39, y, 0.068, 16), bx(0.145, 0.028, 0.018, 0.455, y, 0.092),
      cy(0.017, 0.085, 0.40, y - 0.045, 0.092), eixoZ(0.012, 0.014, 0.39, y, 0.089)]),
    ...[-0.555, 0.555].flatMap(x => [0.1, 0.38, 0.66, 0.94].flatMap(y => [eixoZ(0.021, 0.005, x, y, borda + 0.014, 12), eixoZ(0.013, 0.018, x, y, borda + 0.023)])),
    bx(0.052, 0.058, 0.028, 0.425, 0.52, 0.076),
    new THREE.TorusGeometry(0.019, 0.0055, 6, 12, Math.PI).translate(0.425, 0.549, 0.076),
    ...[-0.09, 0.09].map(x => eixoZ(0.008, 0.045, x, 0.89, 0.07, 8)),
    cy(0.011, 0.2, 0, 0, 0, 8).rotateZ(Math.PI / 2).translate(0, 0.89, 0.092),
  ];
  const g = new THREE.Group(); g.name = 'comporta';
  for (const [mat, partes] of [[MAT.concreteWall, [bx(w, 0.05, t, 0, 0.025)]], [MAT.safetyYellow, amarelo], [MAT.darkSteel, escuro], [MAT.galvanized, metal]]) {
    g.add(mesh(mergeGeometries(partes), mat));
    partes.forEach(p => p.dispose());
  }
  return g;
}
