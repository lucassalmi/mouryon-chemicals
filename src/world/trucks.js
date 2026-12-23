import { montarVolante } from './volante.js';
import { montarTampa } from './tampa.js';
import * as THREE from 'three';
import * as P from './props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeStatic } from './mergeStatic.js';
import { firstHit } from './fastRay.js';
import { MAT, paint, placardTexture, diamondTexture, signTexture } from './materials.js';
import { ESCADA, CORRIMAO, PASSARELA, TOP_ANCHORS, truckTop, POSTES } from './truckTop.js';

export const DIM = {
  ground: 2.31, frontAxle: 31.93, rearAxle: 28.36, kingpin: 29.07, trailerAxle: 22.19, rear: 18.43, front: 33.23,
  wheelR: 0.535,
};
DIM.L1 = DIM.frontAxle - DIM.rearAxle;
DIM.h = DIM.kingpin - DIM.rearAxle;
DIM.L2 = DIM.kingpin - DIM.trailerAxle;
DIM.trailerRearOffset = DIM.trailerAxle - DIM.rear;

const TRACTOR_WHEELS = { steer: ['Circle001', 'Circle017'], rear: ['Circle000', 'Circle002', 'Circle015', 'Circle016'] };

function splitComponents(geo) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const index = geo.index ? geo.index.array : Array.from({ length: n }, (_, i) => i);
  const key = i => `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
  const id = new Map(), parent = [];
  const vid = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = key(i); if (!id.has(k)) { id.set(k, parent.length); parent.push(parent.length); } vid[i] = id.get(k); }
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (let t = 0; t < index.length; t += 3) {
    const a = find(vid[index[t]]), b = find(vid[index[t + 1]]), c = find(vid[index[t + 2]]);
    parent[b] = a; parent[find(c)] = a;
  }
  const comps = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const r = find(vid[index[t]]);
    if (!comps.has(r)) comps.set(r, { tris: [], zsum: 0, cnt: 0 });
    const c = comps.get(r);
    c.tris.push(t);
    for (let k = 0; k < 3; k++) { c.zsum += pos.getZ(index[t + k]); c.cnt++; }
  }
  return { index, comps: [...comps.values()].map(c => ({ ...c, cz: c.zsum / c.cnt })) };
}

function subGeometry(geo, index, triStarts) {
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) out.setAttribute(name, attr);
  const idx = new Uint32Array(triStarts.length * 3);
  triStarts.forEach((t, i) => { idx[i * 3] = index[t]; idx[i * 3 + 1] = index[t + 1]; idx[i * 3 + 2] = index[t + 2]; });
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

function cullInsideTank(mesh, zShift, kind) {
  const R = 1.12, r = R - 0.03, cy = 2.0, cz = 2.55, half = 4.6, h = (kind === 'frp' ? 0.35 : 0.55) * R;
  const inside = (x, y, z) => {
    const dz = Math.abs(z + zShift - cz);
    const rr = dz <= half ? r : dz < half + h ? r * Math.sqrt(1 - ((dz - half) / h) ** 2) : -1;
    return rr > 0 && Math.hypot(x, y - cy) < rr;
  };
  const geo = mesh.geometry, pos = geo.attributes.position;
  const { index, comps } = splitComponents(geo);
  const keep = [];
  for (const c of comps) {
    let n = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const t of c.tris) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const px = pos.getX(index[t + k]), py = pos.getY(index[t + k]);
        x += px; y += py; z += pos.getZ(index[t + k]);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      if (inside(x / 3, y / 3, z / 3)) n++;
    }
    const frac = n / c.tris.length, fin = frac >= 0.3 && y1 - y0 > 0.8 && x1 - x0 < 0.4;
    if (frac < 0.5 && !fin) keep.push(...c.tris);
  }
  if (keep.length * 3 !== index.length) mesh.geometry = subGeometry(geo, index, keep);
}

function cullInBox(mesh, [x0, y0, z0, x1, y1, z1]) {
  const geo = mesh.geometry, pos = geo.attributes.position;
  const { index, comps } = splitComponents(geo);
  const keep = [];
  for (const c of comps) {
    let out = false;
    for (const t of c.tris) for (let k = 0; k < 3 && !out; k++) {
      const x = pos.getX(index[t + k]), y = pos.getY(index[t + k]), z = pos.getZ(index[t + k]);
      out = x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1;
    }
    if (out) keep.push(...c.tris);
  }
  if (keep.length * 3 !== index.length) mesh.geometry = subGeometry(geo, index, keep);
}

function takeInBox(mesh, [x0, y0, z0, x1, y1, z1]) {
  const geo = mesh.geometry, pos = geo.attributes.position;
  const { index, comps } = splitComponents(geo);
  const keep = [], take = [];
  for (const c of comps) {
    const inside = c.tris.every(t => [0, 1, 2].every(k => {
      const x = pos.getX(index[t + k]), y = pos.getY(index[t + k]), z = pos.getZ(index[t + k]);
      return x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
    }));
    (inside ? take : keep).push(...c.tris);
  }
  if (!take.length) return null;
  mesh.geometry = subGeometry(geo, index, keep);
  return subGeometry(geo, index, take).clone();
}

const ESCADINHA = [-0.3, 1.4, 1.8, 0.3, 3.1, 2.4];
const DO_CAVALO = [-0.95, 0.2, 8.45, 1.15, 1.85, 9.0];

const SPLIT_CACHE = new WeakMap();
function prepareParts(gltf) {
  if (SPLIT_CACHE.has(gltf)) return SPLIT_CACHE.get(gltf);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const parts = { tractor: [], trailer: [], wheels: {}, tank: null };
  const lift = new THREE.Matrix4().makeTranslation(0, DIM.ground, 0);
  scene.traverse(o => {
    if (!o.isMesh) return;
    const name = o.name.replace(/_.*/, '').replace('.', '');
    const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(lift, o.matrixWorld));
    const item = { name, geo, material: o.material };
    if (name === 'Cube004') {
      const { index, comps } = splitComponents(geo);
      const front = comps.filter(c => c.cz >= 27.0).flatMap(c => c.tris);
      const back = comps.filter(c => c.cz < 27.0).flatMap(c => c.tris);
      parts.tractor.push({ name: 'cab', geo: subGeometry(geo, index, front), material: o.material });
      parts.trailer.push({ name: 'chassis', geo: subGeometry(geo, index, back), material: o.material });
    } else if (name.startsWith('Circle') && name !== 'Circle003' && name !== 'Circle010') {
      parts.wheels[name] = item;
    } else if (name === 'Circle010') {
      const { index, comps } = splitComponents(geo);
      const pos = geo.attributes.position;
      const isLamp = c => c.cz > 27.5 && c.cz < 28 && c.tris.every(t => pos.getY(index[t]) < 0.8);
      const lamps = comps.filter(isLamp).flatMap(c => c.tris);
      if (lamps.length) parts.tractor.push({ name: 'lamps', geo: subGeometry(geo, index, lamps), material: o.material });
      parts.tank = { name, geo: subGeometry(geo, index, comps.filter(c => !isLamp(c)).flatMap(c => c.tris)), material: o.material };
      parts.trailer.push(parts.tank);
    }
    else if (name === 'Cube071') parts.tractor.push(item);
    else parts.trailer.push(item);
  });
  SPLIT_CACHE.set(gltf, parts);
  return parts;
}

function placardPlane(p, w = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.7), new THREE.MeshStandardMaterial({ map: placardTexture(p.risco, p.onu), roughness: 0.6, side: THREE.DoubleSide }));
  m.castShadow = false;
  return m;
}
const DIAMOND = { H2SO4: 'corrosive', HCl: 'corrosive', NAOH: 'corrosive', HIPO: 'corrosive', GASOLINA: 'flammable', GLP: 'gas', AMONIA: 'toxic' };
function diamondPlane(p, s = 0.42) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: diamondTexture(DIAMOND[p.code]), transparent: true, roughness: 0.6, side: THREE.DoubleSide }));
  return m;
}

function makeTank(kind) {
  const g = new THREE.Group();
  const len = 9.2, r = 1.12, cz = 2.55, cy = 2.0;
  const mat = kind === 'frp' ? MAT.frp : MAT.tankWhite;
  const body = P.cyl(r, r, len, mat, { y: cy, z: cz, rx: Math.PI / 2 }, 40);
  body.userData.tank = true;
  g.add(body);
  const capGeo = kind === 'frp' ? new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    const cap = P.mesh(capGeo, mat, { y: cy, z: cz + s * len / 2, rx: s * Math.PI / 2 });
    cap.scale.set(1, kind === 'frp' ? 0.35 : 0.55, 1);
    g.add(cap);
  }
  for (const z of [-2.6, 0.5, 4.2, 7.2]) g.add(P.box(2.2, 0.35, 0.25, MAT.darkSteel, { y: cy - r + 0.05, z }));
  g.add(P.box(1.0, 0.25, 11, MAT.darkSteel, { y: 0.95, z: cz }));
  if (kind === 'frp') for (const z of [-1.5, 2.5, 6.5]) g.add(P.cyl(r + 0.01, r + 0.01, 0.12, paint('#9c946c', 0.5, 0), { y: cy, z, rx: Math.PI / 2 }, 40));
  if (kind === 'ammonia') g.add(P.cyl(r + 0.01, r + 0.01, 0.6, paint('#2f6fb0', 0.4, 0.2), { y: cy, z: cz, rx: Math.PI / 2 }, 40));
  if (kind === 'gas') g.add(P.cyl(r + 0.01, r + 0.01, 0.35, paint('#d7262f', 0.4, 0.2), { y: cy, z: cz, rx: Math.PI / 2 }, 40));
  if (kind !== 'frp') g.add(P.rbox(0.8, 0.35, 0.8, 0.05, MAT.galvanized, { y: cy + r, z: cz + 1.5 }));
  const label = { frp: 'QUIMITEK', gas: 'GASLIQ', ammonia: 'FRIGOGÁS' }[kind];
  const tex = signTexture([{ text: label, size: 170, color: kind === 'frp' ? '#16604a' : '#123a66' }], { w: 1024, h: 256, border: null, bg: kind === 'frp' ? '#cfc79f' : '#e4e7e9' });
  for (const s of [-1, 1]) {
    const m = P.mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 }), { x: s * (r + 0.015), y: cy + 0.2, z: cz, ry: s * Math.PI / 2, cast: false });
    g.add(m);
  }
  return g;
}

export function buildTruck(product, assets, { detalhado = false } = {}) {
  const parts = prepareParts(assets.fuelSemiGltf);
  const root = new THREE.Group(); root.name = 'caminhao';
  const tractor = new THREE.Group(), trailer = new THREE.Group();
  root.add(tractor, trailer);
  const addTo = (grp, item, pivotZ, matOverride) => {
    const m = new THREE.Mesh(item.geo, matOverride || item.material);
    m.geometry = item.geo.clone().translate(0, 0, -pivotZ);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.glb = true;
    grp.add(m);
    return m;
  };
  const visual = product.visual;
  const cleanMats = new Map();
  const matFor = m => {
    if (visual === 'semiFuel' || m.name !== 'final3' || !assets.tex4Clean) return m;
    if (!cleanMats.has(m)) { const c = m.clone(); c.map = assets.tex4Clean; cleanMats.set(m, c); }
    return cleanMats.get(m);
  };
  for (const it of parts.tractor) addTo(tractor, it, DIM.rearAxle, matFor(it.material));
  let driverWindow = null;
  const glassMesh = tractor.children.find(o => o.isMesh && o.material?.name === 'glass');
  if (glassMesh) {
    const g0 = glassMesh.geometry, ix = g0.index, px = g0.attributes.position, py = g0.attributes.position;
    const side = [], rest = [];
    for (let k = 0; k < ix.count; k += 3) {
      const a = ix.getX(k), b = ix.getX(k + 1), c = ix.getX(k + 2);
      (px.getX(a) > 0.9 && px.getX(b) > 0.9 && px.getX(c) > 0.9 ? side : rest).push(a, b, c);
    }
    if (side.length) {
      let yb = 1e9; for (const i of side) yb = Math.min(yb, py.getY(i));
      const sg = g0.clone(); sg.setIndex(side); sg.translate(0, -yb, 0);
      glassMesh.geometry = g0.clone(); glassMesh.geometry.setIndex(rest);
      glassMesh.material = glassMesh.material.clone(); glassMesh.material.opacity = 0.72;
      driverWindow = new THREE.Mesh(sg, glassMesh.material);
      driverWindow.position.y = yb; driverWindow.userData.glb = true;
      tractor.add(driverWindow);
    }
  }
  let tankMat = null;
  for (const it of parts.trailer) {
    if (it === parts.tank) {
      if (visual === 'semiQuimitek' || visual === 'semiFuel') {
        tankMat = it.material.clone();
        if (visual === 'semiQuimitek') { tankMat.map = assets.tankQuimitek; tankMat.metalness = 0.55; tankMat.roughness = 0.35; }
        addTo(trailer, it, DIM.trailerAxle, tankMat).userData.tank = true;
      }
      continue;
    }
    addTo(trailer, it, DIM.trailerAxle, matFor(it.material));
  }
  const escadinha = [];
  if (visual === 'semiQuimitek' || visual === 'semiFuel') {
    for (const o of tractor.children.filter(m => m.userData.glb)) {
      const g = takeInBox(o, ESCADINHA);
      if (!g) continue;
      g.translate(0, 0, DIM.rearAxle - DIM.trailerAxle);
      escadinha.push(g);
      const alvo = trailer.children.find(m => m.userData.glb && !m.userData.tank && m.material === o.material);
      const junto = alvo && mergeGeometries([alvo.geometry, g]);
      if (junto) alvo.geometry = junto;
      else { const m = new THREE.Mesh(g, o.material); m.castShadow = m.receiveShadow = true; m.userData.glb = true; trailer.add(m); }
    }
  }
  const tanque = trailer.children.find(m => m.userData.tank);
  const doCavalo = tanque && takeInBox(tanque, DO_CAVALO);
  if (doCavalo) {
    doCavalo.translate(0, 0, DIM.trailerAxle - DIM.rearAxle);
    const original = parts.tank.material;
    const alvo = tractor.children.find(m => m.userData.glb && m.material === original);
    const junto = alvo && mergeGeometries([alvo.geometry, doCavalo]);
    if (junto) alvo.geometry = junto;
    else { const m = new THREE.Mesh(doCavalo, original); m.castShadow = m.receiveShadow = true; m.userData.glb = true; tractor.add(m); }
  }
  if (visual === 'semiQuimitek' || visual === 'semiFuel') {
    const g = parts.tank.geo.clone().translate(0, 0, -DIM.trailerAxle);
    g.computeBoundingBox();
    const bb = g.boundingBox, r = (bb.max.y - bb.min.y) / 2, cy = (bb.max.y + bb.min.y) / 2, cz = (bb.max.z + bb.min.z) / 2;
    const fuel = visual === 'semiFuel';
    const tex = signTexture([{ text: fuel ? 'COMBUSTRA' : 'QUIMITEK', size: 170, color: fuel ? '#ffffff' : '#16604a' }], { w: 1024, h: 220, border: null, bg: 'rgba(0,0,0,0)' });
    for (const s of [-1, 1]) {
      const y = fuel ? cy - r * 0.16 : cy + r * 0.12;
      const m = P.mesh(new THREE.PlaneGeometry(3.0, 0.62), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, depthWrite: false }),
        { x: s * Math.sqrt(Math.max(0.01, r * r - (y - cy) ** 2)) + s * 0.04, y, z: cz - 0.8, ry: s * Math.PI / 2, cast: false });
      m.userData.noAO = true;
      trailer.add(m);
    }
  }
  if (visual === 'rigidFiber') trailer.add(makeTank('frp'));
  if (visual === 'rigidGas') trailer.add(makeTank('gas'));
  if (visual === 'rigidAmmonia') trailer.add(makeTank('ammonia'));
  if (visual.startsWith('rigid')) {
    const kind = visual === 'rigidFiber' ? 'frp' : 'gas';
    tractor.traverse(o => { if (o.userData.glb) cullInsideTank(o, DIM.rearAxle - DIM.trailerAxle, kind); });
    tractor.traverse(o => { if (o.userData.glb) cullInBox(o, ESCADINHA); });
    trailer.traverse(o => { if (o.userData.glb) cullInsideTank(o, 0, kind); });
  }

  const wheels = { steer: [], drive: [], trailer: [] };
  for (const [name, it] of Object.entries(parts.wheels)) {
    const box = new THREE.Box3().setFromBufferAttribute(it.geo.attributes.position);
    const c = box.getCenter(new THREE.Vector3());
    const isSteer = TRACTOR_WHEELS.steer.includes(name), isDrive = TRACTOR_WHEELS.rear.includes(name);
    const grp = isSteer || isDrive ? tractor : trailer;
    const pivotZ = isSteer || isDrive ? DIM.rearAxle : DIM.trailerAxle;
    const spin = new THREE.Group(); spin.position.set(c.x, c.y, c.z - pivotZ);
    const m = new THREE.Mesh(it.geo.clone().translate(-c.x, -c.y, -c.z), it.material);
    m.castShadow = true;
    spin.add(m);
    if (isSteer) {
      const steer = new THREE.Group(); steer.position.copy(spin.position); spin.position.set(0, 0, 0);
      steer.add(spin); grp.add(steer);
      wheels.steer.push({ steer, spin });
    } else {
      grp.add(spin);
      (isDrive ? wheels.drive : wheels.trailer).push({ spin });
    }
  }

  root.updateMatrixWorld(true);
  const trailerMeshes = [], tractorMeshes = [];
  trailer.traverse(o => { if (o.isMesh) trailerMeshes.push(o); });
  tractor.traverse(o => { if (o.isMesh) tractorMeshes.push(o); });
  const hitAt = (list, from, dir) => firstHit(list, from, dir)?.point || null;
  const wallX = (y, z, sx, fallback) => { const p = hitAt(trailerMeshes, new THREE.Vector3(sx * 4, y, z), new THREE.Vector3(-sx, 0, 0)); return p ? p.x + sx * 0.006 : fallback; };
  const rearFace = (cx, cy, w, h) => {
    let zNear = Infinity, zFar = -Infinity;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const p = hitAt(trailerMeshes, new THREE.Vector3(cx - w / 2 + (w * i) / 4, cy - h / 2 + (h * j) / 4, -9), new THREE.Vector3(0, 0, 1));
      if (p) { zNear = Math.min(zNear, p.z); zFar = Math.max(zFar, p.z); }
    }
    return Number.isFinite(zNear) ? { zNear, zFar } : null;
  };
  const frontZ = (y, fallback) => { const p = hitAt(tractorMeshes, new THREE.Vector3(0, y, 9), new THREE.Vector3(0, 0, -1)); return p ? p.z + 0.006 : fallback; };

  if (escadinha.length) {
    const pts = [];
    for (const g of escadinha) { const p = g.attributes.position; for (let i = 0; i < g.index.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(p, g.index.getX(i))); }
    const vaos = [];
    const dupla = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const varoes = escadinha.map(g => new THREE.Mesh(g, dupla));
    for (const sx of [-1, 1]) {
      const lado = pts.filter(p => p.x * sx > 0);
      if (!lado.length) continue;
      const xMax = Math.max(...lado.map(p => Math.abs(p.x)));
      const xs = lado.map(p => Math.abs(p.x)).filter(v => xMax - v < 0.035);
      const x = sx * (Math.min(...xs) + xMax) / 2;
      for (const y of [1.7, 2.4]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 9), new THREE.Vector3(0, 0, -1));
        const toques = ray.intersectObjects(varoes, false);
        if (!toques.length) continue;
        const zTras = toques[toques.length - 1].point.z;
        const h = hitAt(trailerMeshes, new THREE.Vector3(x, y, zTras - 0.005), new THREE.Vector3(0, 0, -1));
        if (!h || zTras - h.z >= 0.3) continue;
        const len = zTras - h.z;
        trailer.add(P.box(0.03, 0.03, len + 0.01, MAT.galvanized, { x, y, z: zTras - len / 2 - 0.005 }));
        vaos.push(+len.toFixed(3));
      }
    }
    root.userData.escadinha = { suportes: vaos.length, vaos };
  }

  const R = -DIM.trailerRearOffset;
  const kit = {};
  const outlet = P.group();
  const fundo = { y: 1.05, z: R + 0.07 };
  const cano = P.pipe([new THREE.Vector3(0, fundo.y - 0.01, fundo.z), new THREE.Vector3(0, 0.62, fundo.z), new THREE.Vector3(0, 0.62, R - 0.18)], 0.06, MAT.inox);
  cano.children[0].userData.noGlow = true;
  outlet.add(cano);
  const cam = P.makeCamlock(0.06, { detalhado }); cam.group.position.set(0, 0.62, R - 0.24); outlet.add(cam.group);
  const cap = P.makeCap(0.07, MAT.darkSteel, { detalhado }); cap.group.position.set(0, 0.62, R - 0.33); cap.group.rotation.y = Math.PI; outlet.add(cap.group);
  trailer.add(outlet);
  const exhaustLocal = new THREE.Vector3(0.98, 0.38, 1.3);
  tractor.add(P.cyl(0.085, 0.085, 0.56, MAT.galvanized, { x: 0.98, y: 0.86, z: 1.7, rx: Math.PI / 2 }, 20));
  for (const z of [1.42, 1.98]) tractor.add(P.cyl(0.09, 0.09, 0.025, MAT.darkSteel, { x: 0.98, y: 0.86, z, rx: Math.PI / 2 }, 20));
  tractor.add(P.pipe([new THREE.Vector3(0.98, 0.86, 1.98), new THREE.Vector3(0.92, 0.86, 2.12), new THREE.Vector3(0.92, 1.04, 2.12)], 0.035, MAT.darkSteel));
  tractor.add(P.pipe([new THREE.Vector3(0.98, 0.86, 1.42), new THREE.Vector3(0.98, 0.86, 1.33), new THREE.Vector3(0.98, 0.78, 1.28), new THREE.Vector3(0.98, 0.5, 1.28), new THREE.Vector3(0.98, 0.4, 1.3)], 0.04, MAT.darkSteel));
  const bottom = P.makeValve({ size: 0.05, kind: 'lever', body: MAT.inox, detalhado });
  bottom.group.position.set(0, fundo.y, fundo.z); bottom.group.rotation.y = Math.PI / 2;
  bottom.parts.lever.traverse(o => { o.userData.foraDoCentro = true; });
  trailer.add(bottom.group);
  const entradaFundo = P.pipe([new THREE.Vector3(0, fundo.y, fundo.z + 0.04), new THREE.Vector3(0, fundo.y, R + 0.3), new THREE.Vector3(0, 0.93, R + 0.3)], 0.05, MAT.inox);
  trailer.add(entradaFundo);
  const TIP = 1.12, PY = TIP + 0.07, zBico = R - 0.075;
  const frente = hitAt(trailerMeshes, new THREE.Vector3(-0.5, PY, R - 1), new THREE.Vector3(0, 0, 1));
  const z0 = frente && frente.z < R + 0.6 ? frente.z + 0.01 : R + 0.3;
  const rota = [new THREE.Vector3(-0.5, PY, z0), new THREE.Vector3(-0.5, PY, zBico), new THREE.Vector3(-0.5, TIP, zBico)];
  if (!frente || frente.z >= R + 0.6) {
    const teto = hitAt(trailerMeshes, new THREE.Vector3(-0.5, PY, z0), new THREE.Vector3(0, 1, 0));
    rota.unshift(new THREE.Vector3(-0.5, (teto ? teto.y : PY) + 0.01, z0));
  }
  const sample = P.group(P.pipe(rota, 0.02, MAT.inox));
  const sampleV = P.makeValve({ size: 0.025, kind: 'lever', body: MAT.inox, wheelMat: MAT.safetyYellow, detalhado });
  sampleV.group.position.set(-0.5, PY, R - 0.02); sampleV.group.rotation.y = -Math.PI / 2; sample.add(sampleV.group);
  const sampleTip = new THREE.Object3D(); sampleTip.position.set(-0.5, TIP, zBico); sample.add(sampleTip);
  const sampleFio = P.cyl(0.004, 0.004, 1, MAT.sampleGreen, { cast: false }); sampleFio.geometry.translate(0, -0.5, 0);
  sampleFio.position.copy(sampleTip.position); sampleFio.scale.y = 0.01; sampleFio.visible = false; sample.add(sampleFio);
  trailer.add(sample);
  trailer.updateMatrixWorld(true);
  const corpo = []; sampleV.group.traverse(o => { if (o.isMesh) corpo.push(o); });
  const lado = hitAt(corpo, new THREE.Vector3(0, PY, R - 0.02), new THREE.Vector3(-1, 0, 0));
  const lacreX = (lado ? lado.x : -0.47) + 0.005;
  const sealMat = paint('#ff3a2f', 0.5, 0);
  const lacreFundo = new THREE.Vector3(0, fundo.y - 0.06, fundo.z - 0.074);
  const sealBottom = P.box(0.03, 0.05, 0.015, sealMat, lacreFundo);
  const sealSample = P.box(0.012, 0.04, 0.025, sealMat, { x: lacreX, y: PY, z: R - 0.02 });
  trailer.add(sealBottom, sealSample);
  const tray = P.box(0.6, 0.06, 0.4, paint('#3f4a52', 0.5, 0.6), { y: 0.05, z: R - 0.35 }); tray.visible = false;
  trailer.add(tray);
  const top = visual === 'semiQuimitek' || visual === 'semiFuel' ? 3.06 : 3.12;
  const lad = P.makeLadder(top + 0.15, 0.42, ESCADA.pe); lad.group
  lad.group.position.set(ESCADA.x, 0, R + ESCADA.z); trailer.add(lad.group);
  trailer.add(P.cyl(ESCADA.raioDegrau, ESCADA.raioDegrau, 2 * ESCADA.meia, MAT.galvanized, { x: ESCADA.x, y: ESCADA.pe, z: R + ESCADA.z, rz: Math.PI / 2 }, 6));
  for (const sx of [-1, 1]) for (const by of [1.2, 2.0, 2.65]) {
    const rx = 0.85 + sx * 0.21, p = hitAt(trailerMeshes, new THREE.Vector3(rx, by, R - 0.06), new THREE.Vector3(0, 0, 1));
    if (p && p.z - (R - 0.06) < 1.2 && p.z - (R - 0.06) > 0.03) trailer.add(P.box(0.03, 0.03, p.z - (R - 0.06) + 0.01, MAT.galvanized, { x: rx, y: by, z: (R - 0.06 + p.z) / 2 + 0.005 }));
  }
  const topo = truckTop(top, R);
  for (const r of topo.rails) trailer.add(P.box(CORRIMAO.secao, CORRIMAO.secao, r.z1 - r.z0, MAT.safetyYellow, { x: r.x, y: r.y, z: (r.z0 + r.z1) / 2 }));
  for (const p of topo.posts) trailer.add(P.box(CORRIMAO.secao, p.y1 - p.y0, CORRIMAO.secao, MAT.safetyYellow, { x: p.x, y: (p.y0 + p.y1) / 2, z: p.z }));
  trailer.add(P.box(PASSARELA.w, PASSARELA.esp, PASSARELA.d, MAT.grate, { x: PASSARELA.x, y: top + PASSARELA.esp / 2, z: R + PASSARELA.z }));
  for (const sz of [R + 0.15, R + 1.32, R + 2.5]) for (const sx of [-0.72, 0.98]) {
    const q = hitAt(trailerMeshes, new THREE.Vector3(sx, top, sz), new THREE.Vector3(0, -1, 0));
    if (q && top - q.y > 0.03 && top - q.y < 1.5) {
      const len = top - q.y + 0.02;
      trailer.add(P.box(0.06, len, 0.06, MAT.galvanized, { x: sx, y: q.y - 0.01 + len / 2, z: sz }));
      trailer.add(P.box(0.14, 0.03, 0.14, MAT.galvanized, { x: sx, y: q.y + 0.005, z: sz }));
    }
  }
  const { group: ventG, comp, vent } = montarTampa({ detalhado });
  ventG.position.set(0, top + 0.02, R + 1.6); trailer.add(ventG);
  const gauge = P.makeGauge(2, 'bar', 1.35, { detalhado }); gauge.group.position.set(-0.3, top + 0.35, R + 1.3); gauge.group.rotation.y = Math.PI; trailer.add(gauge.group);
  gauge.setValue(0.8);
  trailer.add(P.box(0.03, 0.155, 0.03, MAT.galvanized, { x: -0.3, y: top + 0.1075, z: R + 1.3 }));
  const groundPt = P.box(0.08, 0.08, 0.05, MAT.galvanized, { x: -1.32, y: 0.95, z: 1.2 });
  trailer.add(groundPt);
  const clamp = P.group(P.box(0.05, 0.12, 0.04, paint('#c41e24', 0.5, 0.3)));
  clamp.position.set(-1.38, 0.95, 1.2); clamp.visible = false; trailer.add(clamp);
  const chocks = { L: P.makeChock().group, R: P.makeChock().group };
  chocks.L.position.set(1.0, 0, -0.97); chocks.R.position.set(-1.0, 0, -0.97);
  chocks.L.rotation.y = chocks.R.rotation.y = -Math.PI / 2;
  chocks.L.visible = chocks.R.visible = false;
  trailer.add(chocks.L, chocks.R);

  const front = placardPlane(product); front.position.set(0, 0.95, frontZ(0.95, DIM.front - DIM.rearAxle + 0.03)); tractor.add(front);
  const rearMount = (plane, cx, cy, w, h) => {
    const f = rearFace(cx, cy, w, h);
    const zNear = f ? f.zNear : R + 0.55;
    plane.position.set(cx, cy, zNear - 0.006); plane.rotation.y = Math.PI; trailer.add(plane);
    if (f && f.zFar - f.zNear > 0.012) trailer.add(P.box(w + 0.03, h + 0.03, f.zFar - f.zNear + 0.02, MAT.darkSteel, { x: cx, y: cy, z: (f.zNear + f.zFar) / 2 + 0.01 }));
    return plane;
  };
  const back = rearMount(placardPlane(product), 0.1, 1.5, 0.5, 0.35);
  const mountSide = (plane, y, z, sx, fallback) => {
    const h = firstHit(trailerMeshes, new THREE.Vector3(sx * 4, y, z), new THREE.Vector3(-sx, 0, 0));
    if (h) {
      const n = h.normal.clone().transformDirection(h.object.matrixWorld); if (n.x * sx < 0) n.negate();
      plane.position.copy(h.point).addScaledVector(n, 0.018);
      const xa = new THREE.Vector3(0, 1, 0).cross(n).normalize(), ya = n.clone().cross(xa);
      plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, ya, n));
    } else { plane.position.set(fallback, y, z); plane.rotation.y = sx * Math.PI / 2; }
    trailer.add(plane); return plane;
  };
  const sideL = mountSide(placardPlane(product), 1.8, -0.2, 1, 1.43);
  const sideR = mountSide(placardPlane(product), 1.8, -0.2, -1, -1.43);
  const dL = mountSide(diamondPlane(product), 1.8, -0.85, 1, 1.43);
  const dB = rearMount(diamondPlane(product), -0.5, 1.5, 0.42, 0.42);
  const lampMat = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.8, roughness: 0.4 });
  const redM = lampMat('#d41a1a'), amberM = lampMat('#ff9a1a'), whiteLamp = lampMat('#f2f2f2');
  whiteLamp.emissiveIntensity = 0.05;
  const rearFixture = (cx, cy, w, h, segs) => {
    const f = rearFace(cx, cy, w + 0.06, h + 0.06);
    if (!f || f.zFar - f.zNear > 0.5) return false;
    trailer.add(P.box(w + 0.04, h + 0.04, f.zFar - f.zNear + 0.04, MAT.blackPlastic, { x: cx, y: cy, z: (f.zNear - 0.02 + f.zFar + 0.02) / 2 }));
    const sx = Math.sign(cx) || 1;
    let x = Math.abs(cx) - w / 2;
    for (const [sw, mat] of segs) { trailer.add(P.box(sw, h, 0.03, mat, { x: sx * (x + sw / 2), y: cy, z: f.zNear - 0.035 })); x += sw; }
    return true;
  };
  const sideLamp = (grp, list, y, z, sx, mat, len = 0.16) => {
    const h = firstHit(list, new THREE.Vector3(sx * 4, y, z), new THREE.Vector3(-sx, 0, 0));
    if (!h) return;
    const n = h.normal.clone().transformDirection(h.object.matrixWorld);
    if (n.x * sx < 0) n.negate();
    const lamp = P.box(0.03, 0.07, len, mat, { x: h.point.x + n.x * 0.014, y: h.point.y + n.y * 0.014, z });
    lamp.rotation.z = Math.atan2(n.y, n.x);
    grp.add(lamp);
  };
  const rearY = visual.startsWith('rigid') ? 0.725 : 0.76;
  for (const sx of [-1, 1]) rearFixture(sx * 0.855, rearY,0.44, 0.15, [[0.06, redM], [0.08, amberM], [0.22, redM], [0.08, whiteLamp]]);
  if (visual.startsWith('rigid')) {
    for (const cx of [-0.4, 0, 0.4]) rearFixture(cx, 2.3, 0.12, 0.07, [[0.12, redM]]);
    for (const sx of [-1, 1]) {
      sideLamp(trailer, trailerMeshes, 1.55, -2.3, sx, redM); sideLamp(trailer, trailerMeshes, 1.55, 2.0, sx, amberM); sideLamp(trailer, trailerMeshes, 1.55, 4.6, sx, amberM);
    }
  }
  for (const sx of [-1, 1]) sideLamp(tractor, tractorMeshes, 1.05, 4.45, sx, amberM, 0.14);
  for (const x of [-0.4, 0, 0.4]) {
    const p = hitAt(tractorMeshes, new THREE.Vector3(x, 6, 4.35), new THREE.Vector3(0, -1, 0));
    if (p) tractor.add(P.box(0.14, 0.06, 0.07, amberM, { x, y: p.y + 0.025, z: 4.35 }));
  }

  Object.assign(kit, { outlet, cam, cap, bottom, entradaFundo, sample, sampleV, sampleTip, sampleFio, sealBottom, sealSample, tray, ladder: lad.group, vent, ventG, comp, gauge, groundPt, clamp, chocks, sideL, front, back });
  trailer.updateMatrixWorld(true);
  const toTrailer = trailer.matrixWorld.clone().invert();
  const outletLocal = new THREE.Box3().setFromObject(outlet).applyMatrix4(toTrailer);
  const sampleLocal = new THREE.Box3().setFromObject(sample).applyMatrix4(toTrailer);
  const ladderBoxLocal = new THREE.Box3().setFromObject(lad.group).applyMatrix4(toTrailer);

  const localAnchors = {
    'truck.panel': ['trailer', new THREE.Vector3(1.4, 1.8, -0.2), new THREE.Vector3(2.6, 0, -0.2)],
    'truck.cab': ['tractor', new THREE.Vector3(1.3, 2.0, 3.55), new THREE.Vector3(2.3, 0, 3.4)],
    'truck.chockL': ['trailer', new THREE.Vector3(1.0, 0.3, -1.35), new THREE.Vector3(1.9, 0, -1.9)],
    'truck.chockR': ['trailer', new THREE.Vector3(-1.0, 0.3, -1.35), new THREE.Vector3(-1.9, 0, -1.9)],
    'truck.ground': ['trailer', new THREE.Vector3(-1.34, 0.95, 1.2), new THREE.Vector3(-2.3, 0, 1.2)],
    'truck.sealBottom': ['trailer', lacreFundo, new THREE.Vector3(0.3, 0, R - 1.0)],
    'truck.sealSample': ['trailer', new THREE.Vector3(lacreX, PY, R - 0.02), new THREE.Vector3(-0.5, 0, R - 1.0)],
    'truck.sampleValve': ['trailer', new THREE.Vector3(-0.5, PY, R - 0.02), new THREE.Vector3(-0.66, 0, R - 0.47)],
    'truck.ladder': ['trailer', new THREE.Vector3(0.85, 1.2, R - 0.06), new THREE.Vector3(0.85, 0, R - 0.75)],
    'truck.gauge': ['trailer', new THREE.Vector3(-0.3, top + 0.35, R + 1.3), new THREE.Vector3(TOP_ANCHORS.gauge[0], top, R + TOP_ANCHORS.gauge[1])],
    'truck.vent': ['trailer', new THREE.Vector3(0, top + 0.22, R + 1.6), new THREE.Vector3(TOP_ANCHORS.vent[0], top, R + TOP_ANCHORS.vent[1])],
    'truck.comp': ['trailer', new THREE.Vector3(0, top + 0.22, R + 1.6), new THREE.Vector3(TOP_ANCHORS.vent[0], top, R + TOP_ANCHORS.vent[1])],
    'truck.tray': ['trailer', new THREE.Vector3(0, 0.1, R - 0.35), new THREE.Vector3(0.4, 0, R - 1.1)],
    'truck.cap': ['trailer', new THREE.Vector3(0, 0.62, R - 0.33), new THREE.Vector3(0.0, 0, R - 1.0)],
    'truck.outlet': ['trailer', new THREE.Vector3(0, 0.62, R - 0.24), new THREE.Vector3(0.0, 0, R - 1.0)],
    'truck.bottomValve': ['trailer', new THREE.Vector3(0, fundo.y, fundo.z), new THREE.Vector3(0.45, 0, R - 0.95)],
  };
  const topoEsc = truckTop(top, R);
  const ladderLocal = { base: new THREE.Vector3(0.85, 0, R - 0.5), top: top, walkY: topoEsc.walkY, handTop: top + POSTES[0].y1 - 0.06, exit: new THREE.Vector3(topoEsc.exit.x, top, topoEsc.exit.z), corredor: topoEsc.corredor, walk: topoEsc.walk,
    platform: { minX: -0.55, maxX: topoEsc.walk[1].maxX, minZ: topoEsc.walk[0].minZ, maxZ: topoEsc.walk[1].maxZ } };

  const volante = montarVolante({ r: 0.2, x: 0.62, y: 1.82, z: 4.24, inclinacao: 0.98 });
  tractor.add(volante.suporte);

  {
    const keep = new Set([driverWindow, ...Object.values(kit).flatMap(v => (v ? (v.isObject3D ? [v] : [v.group, ...Object.values(v).filter(x => x && x.isObject3D)]) : [])), ...[...tractor.children, ...trailer.children].filter(o => o.userData.glb || o.userData.tank)]);
    root.userData.merged = mergeStatic(tractor, keep) + mergeStatic(trailer, keep);
  }
  return { root, tractor, trailer, wheels, kit, reverseLamp: whiteLamp, product, driverWindow, exhaustLocal, localAnchors, ladderLocal, top, outletLocal, sampleLocal, ladderBoxLocal, volante };
}
