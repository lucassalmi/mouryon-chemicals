import * as THREE from 'three';

export const LIMBS = {
  braco: ['mixamorigLeftArm', 'UpperArmL'],
  perna: ['mixamorigRightUpLeg', 'UpperLegR', 'FootR'],
};

const shown = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };

export function cutLimb(scene, root, boneNames) {
  root.updateMatrixWorld(true);
  const roots = [];
  root.traverse(o => { if (o.isBone && boneNames.includes(o.name)) roots.push(o); });
  const set = new Set();
  for (const r of roots) r.traverse(b => set.add(b));
  if (!set.size) return null;

  const skinned = [], loose = [];
  root.traverse(o => {
    if (!o.isMesh || !shown(o, root)) return;
    if (o.isSkinnedMesh) skinned.push(o);
    else { for (let p = o.parent; p && p !== root; p = p.parent) if (set.has(p)) { loose.push(o); break; } }
  });

  const group = new THREE.Group(); group.name = 'membro';
  const undos = [], cut = [];
  const v = new THREE.Vector3();
  for (const mesh of skinned) {
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = mesh.skeleton.bones;
    const n = g.attributes.position.count;
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (set.has(bones[si.getComponent(i, k)])) w[i] += sw.getComponent(i, k);
    const index = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i);
    const groups = g.groups.length ? g.groups : [{ start: 0, count: index.length, materialIndex: 0 }];
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const keep = [], keepGroups = [], used = new Set(), left = new Set();
    for (const gr of groups) {
      const take = [], start = keep.length;
      for (let i = gr.start; i < Math.min(gr.start + gr.count, index.length); i += 3) {
        const t = [index[i], index[i + 1], index[i + 2]];
        if ((w[t[0]] + w[t[1]] + w[t[2]]) / 3 > 0.5) { take.push(...t); t.forEach(x => used.add(x)); }
        else { keep.push(...t); t.forEach(x => left.add(x)); }
      }
      keepGroups.push({ start, count: keep.length - start, materialIndex: gr.materialIndex });
      const src = mats[gr.materialIndex] || mats[0];
      if (!take.length || !src.visible) continue;
      const map = new Map(), pos = [], uv = [], ids = [];
      for (const i of take) {
        if (!map.has(i)) {
          map.set(i, map.size);
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          pos.push(v.x, v.y, v.z);
          if (g.attributes.uv) uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
        }
        ids.push(map.get(i));
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(ids);
      geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: src.color, map: src.map, roughness: src.roughness, metalness: src.metalness,
        transparent: src.transparent, depthWrite: src.depthWrite, polygonOffset: src.polygonOffset, polygonOffsetFactor: src.polygonOffsetFactor, side: THREE.DoubleSide })));
    }
    if (!used.size) continue;
    for (const i of used) if (left.has(i)) cut.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
    const rest = g.clone();
    rest.setIndex(keep);
    rest.clearGroups();
    if (g.groups.length) for (const gr of keepGroups) rest.addGroup(gr.start, gr.count, gr.materialIndex);
    mesh.geometry = rest;
    undos.push(() => { mesh.geometry = g; rest.dispose(); });
  }
  for (const m of loose) {
    const c = new THREE.Mesh(m.geometry.clone(), (Array.isArray(m.material) ? m.material[0] : m.material).clone());
    m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
    group.add(c);
    m.visible = false;
    undos.push(() => { m.visible = true; });
  }
  if (!group.children.length) return null;

  group.updateMatrixWorld(true);
  const center = new THREE.Box3().setFromObject(group, true).getCenter(new THREE.Vector3());
  for (const c of group.children) c.position.sub(center);
  group.position.copy(center);

  let stump = null;
  if (cut.length > 2) {
    const at = cut.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(cut.length);
    const r = THREE.MathUtils.clamp(cut.reduce((s, p) => s + p.distanceTo(at), 0) / cut.length, 0.04, 0.13);
    const axis = center.clone().sub(at).normalize();
    const cap = () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8), new THREE.MeshStandardMaterial({ color: '#4a0206', roughness: 0.35, metalness: 0 }));
      m.scale.y = 0.4;
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
      return m;
    };
    const a = cap(); a.position.copy(at).sub(center); group.add(a);
    stump = cap(); stump.position.copy(at);
    scene.add(stump);
    roots[0].parent.attach(stump);
  }
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.raycast = () => {}; } });
  scene.add(group);
  return { group, stump, undo: () => { for (const u of undos) u(); } };
}
