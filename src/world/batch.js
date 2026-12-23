import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function testPoints(o) {
  const g = o.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()), h = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const ins = v => Math.max(0, v - 0.05);
  return [[0, 0, 0], [ins(h.x), 0, 0], [-ins(h.x), 0, 0], [0, ins(h.y), 0], [0, -ins(h.y), 0], [0, 0, ins(h.z)], [0, 0, -ins(h.z)]]
    .map(([x, y, z]) => new THREE.Vector3(c.x + x, c.y + y, c.z + z).applyMatrix4(o.matrixWorld));
}

export function collectObjects(value, out = new Set(), depth = 0) {
  if (!value || depth > 6) return out;
  if (value.isObject3D) { out.add(value); return out; }
  if (value.group?.isObject3D) { out.add(value.group); return out; }
  if (Array.isArray(value)) { value.forEach(v => collectObjects(v, out, depth + 1)); return out; }
  if (typeof value === 'object' && !value.isMaterial && !value.isTexture) for (const v of Object.values(value)) collectObjects(v, out, depth + 1);
  return out;
}

export function staticBatch(root, { exclude = new Set(), minGroup = 2, onMerge = null } = {}) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const blocked = o => { for (let p = o; p && p !== root; p = p.parent) if (exclude.has(p) || !p.visible || p.userData.noBatch) return true; return false; };
  const m4 = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || o.morphTargetInfluences) return;
    if (o.material.transparent || o.userData.targetId || blocked(o)) return;
    if (o.matrixWorld.determinant() < 0) return;
    const g = o.geometry;
    if (!g?.attributes?.position) return;
    const attrs = Object.keys(g.attributes).sort().join(',');
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${attrs}|${!!g.index}|${o.renderOrder}|${o.userData.lote ?? ''}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  let merged = 0, removed = 0;
  for (const list of buckets.values()) {
    if (list.length < minGroup) continue;
    const geos = list.map(o => {
      const c = o.geometry.clone();
      c.morphAttributes = {};
      c.clearGroups();
      c.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      return c;
    });
    const geo = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    if (!geo) continue;
    geo.computeBoundingSphere();
    const ref = list[0];
    const m = new THREE.Mesh(geo, ref.material);
    m.castShadow = ref.castShadow; m.receiveShadow = ref.receiveShadow; m.renderOrder = ref.renderOrder;
    m.name = 'lote-estatico';
    if (list.some(o => o.userData.origem)) m.userData.pecas = list.map(o => ({ origem: o.userData.origem, tipo: o.geometry.type, caixa: new THREE.Box3().setFromObject(o), pontos: testPoints(o) }));
    root.add(m);
    merged++;
    onMerge?.(list, m);
    for (const o of list) { o.parent.remove(o); removed++; }
  }
  return { merged, removed };
}

export function trimSmallShadows(root, minRadius = 0.1) {
  root.updateMatrixWorld(true);
  const s = new THREE.Vector3();
  let trimmed = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.castShadow || o.isSkinnedMesh) return;
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    o.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    const r = g.boundingSphere.radius * Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
    if (r < minRadius) { o.castShadow = false; trimmed++; }
  });
  return trimmed;
}

export function batchInsideKept(keep, targets = []) {
  const targetOf = new Map([...targets].map(t => [t.object3d, t]));
  const ownerTarget = o => { for (let p = o; p; p = p.parent) { const t = targetOf.get(p); if (t) return t; } return null; };
  let merged = 0, removed = 0;
  for (const k of keep) {
    if (k.isMesh) continue;
    const exclude = new Set(keep); exclude.delete(k);
    const t = ownerTarget(k);
    const onMerge = t ? (list, m) => {
      const glowed = list.filter(o => t.meshes.includes(o));
      if (!glowed.length) return;
      t.meshes = t.meshes.filter(o => !glowed.includes(o));
      m.userData.baseEmissive = glowed[0].userData.baseEmissive;
      m.userData.baseEmissiveI = glowed[0].userData.baseEmissiveI;
      t.meshes.push(m);
    } : null;
    const res = staticBatch(k, { exclude, onMerge });
    merged += res.merged; removed += res.removed;
  }
  return { merged, removed };
}
