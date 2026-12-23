import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const worldOf = o => (o?.isObject3D ? o : o?.group);
export const posOf = o => { const w = worldOf(o); w.updateWorldMatrix(true, false); return w.getWorldPosition(V(0, 0, 0)); };
