import * as THREE from 'three';

const MINIMO = 0.001;

export function createMoveu() {
  let ultimo = [];
  return pts => {
    if (ultimo.length === pts.length && pts.every((p, i) => p.distanceToSquared(ultimo[i]) <= MINIMO * MINIMO)) return false;
    ultimo = pts.map((p, i) => (ultimo[i] || new THREE.Vector3()).copy(p));
    return true;
  };
}

export function createTube(segments, radius, sides) {
  const aneis = segments + 1, volta = sides + 1;
  const pos = new THREE.BufferAttribute(new Float32Array(aneis * volta * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const nor = new THREE.BufferAttribute(new Float32Array(aneis * volta * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new Float32Array(aneis * volta * 2), index = [];
  for (let i = 0; i < aneis; i++) for (let j = 0; j < volta; j++) uv.set([i / segments, j / sides], (i * volta + j) * 2);
  for (let j = 1; j <= segments; j++) for (let i = 1; i <= sides; i++) {
    const a = volta * (j - 1) + (i - 1), b = volta * j + (i - 1), c = volta * j + i, d = volta * (j - 1) + i;
    index.push(a, b, d, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', pos).setAttribute('normal', nor);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);

  const curve = new THREE.CatmullRomCurve3(), moveu = createMoveu();
  const centro = new THREE.Vector3(), n = new THREE.Vector3();
  function set(pts) {
    if (!moveu(pts)) return false;
    curve.points = pts; curve.needsUpdate = true;
    const frames = curve.computeFrenetFrames(segments, false);
    for (let i = 0; i < aneis; i++) {
      curve.getPointAt(i / segments, centro);
      for (let j = 0; j < volta; j++) {
        const a = (j / sides) * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), k = i * volta + j;
        n.set(0, 0, 0).addScaledVector(frames.normals[i], c).addScaledVector(frames.binormals[i], s).normalize();
        nor.setXYZ(k, n.x, n.y, n.z);
        pos.setXYZ(k, centro.x + radius * n.x, centro.y + radius * n.y, centro.z + radius * n.z);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
    geometry.computeBoundingSphere();
    return true;
  }
  return { geometry, set };
}
