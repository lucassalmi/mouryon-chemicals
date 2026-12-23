import * as THREE from 'three';

export function mergeStatic(group, keep = new Set()) {
  const list = group.children.filter(o => o.isMesh && !keep.has(o));
  const made = bakeBuckets(list, o => (o.updateMatrix(), o.matrix), 2);
  for (const { geo, src, material } of made) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = src[0].castShadow; m.receiveShadow = src[0].receiveShadow; m.renderOrder = src[0].renderOrder; m.userData.merged = src.length;
    group.add(m);
    for (const o of src) group.remove(o);
  }
  return made.reduce((a, b) => a + b.src.length - 1, 0);
}

export function flattenStatic(root, scene) {
  root.updateMatrixWorld(true);
  const list = [];
  root.traverse(o => { if (o.isMesh) { let on = true; for (let p = o; p; p = p.parent) if (!p.visible) on = false; if (on) list.push(o); } });
  const made = bakeBuckets(list, o => o.matrixWorld, 1);
  const out = new THREE.Group(); out.name = root.name;
  for (const { geo, src, material } of made) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = src[0].castShadow; m.receiveShadow = src[0].receiveShadow; m.renderOrder = src[0].renderOrder; m.userData.merged = src.length;
    if (src[0].userData.noAO) m.userData.noAO = true;
    m.userData.parts = src;
    out.add(m);
  }
  const before = list.length;
  scene.remove(root); scene.add(out);
  return { group: out, saved: before - out.children.length };
}

function bakeBuckets(meshes, getM, minCount) {
  const buckets = new Map();
  for (const o of meshes) {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.noMerge) continue;
    if (!o.visible || !o.geometry?.attributes.position || o.morphTargetInfluences?.length) continue;
    const sig = Object.keys(o.geometry.attributes).sort().join(',') + (o.geometry.index ? ':i' : ':n');
    const key = `${o.material.uuid}|${sig}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}|${o.userData.noAO ? 1 : 0}`;
    (buckets.get(key) || buckets.set(key, []).get(key)).push(o);
  }
  const made = [];
  for (const list of buckets.values()) {
    if (list.length < minCount) continue;
    const names = Object.keys(list[0].geometry.attributes), indexed = !!list[0].geometry.index;
    let vCount = 0, iCount = 0;
    for (const o of list) { vCount += o.geometry.attributes.position.count; iCount += o.geometry.index ? o.geometry.index.count : 0; }
    const arrs = Object.fromEntries(names.map(n => [n, new Float32Array(vCount * list[0].geometry.attributes[n].itemSize)]));
    const idx = indexed ? new Uint32Array(iCount) : null;
    const p = new THREE.Vector3(), nrm = new THREE.Matrix3(), n3 = new THREE.Vector3();
    let vo = 0, io = 0;
    for (const o of list) {
      const M = getM(o);
      const g = o.geometry, cnt = g.attributes.position.count;
      nrm.getNormalMatrix(M);
      for (const n of names) {
        const a = g.attributes[n], out = arrs[n], sz = a.itemSize;
        for (let i = 0; i < cnt; i++) {
          if (n === 'position') { p.fromBufferAttribute(a, i).applyMatrix4(M); out[(vo + i) * 3] = p.x; out[(vo + i) * 3 + 1] = p.y; out[(vo + i) * 3 + 2] = p.z; }
          else if (n === 'normal') { n3.fromBufferAttribute(a, i).applyMatrix3(nrm).normalize(); out[(vo + i) * 3] = n3.x; out[(vo + i) * 3 + 1] = n3.y; out[(vo + i) * 3 + 2] = n3.z; }
          else if (n === 'tangent') { n3.set(a.getX(i), a.getY(i), a.getZ(i)).transformDirection(M); out[(vo + i) * 4] = n3.x; out[(vo + i) * 4 + 1] = n3.y; out[(vo + i) * 4 + 2] = n3.z; out[(vo + i) * 4 + 3] = a.getW(i); }
          else for (let k = 0; k < sz; k++) out[(vo + i) * sz + k] = a.getComponent(i, k);
        }
      }
      if (indexed) { for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; io += g.index.count; }
      vo += cnt;
    }
    const geo = new THREE.BufferGeometry();
    for (const n of names) geo.setAttribute(n, new THREE.BufferAttribute(arrs[n], list[0].geometry.attributes[n].itemSize, list[0].geometry.attributes[n].normalized));
    if (indexed) geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    made.push({ geo, src: list, material: list[0].material });
  }
  return made;
}
