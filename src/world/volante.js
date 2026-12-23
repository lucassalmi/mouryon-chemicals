import * as THREE from 'three';

export const VOLANTE_MAX = THREE.MathUtils.degToRad(125);

export const anguloVolante = (esterco, razao) => THREE.MathUtils.clamp(esterco * razao, -VOLANTE_MAX, VOLANTE_MAX);

export const girarVolante = (obj, eixo, ang) => obj.quaternion.setFromAxisAngle(eixo, ang);

export function montarVolante({ r, x, y, z, inclinacao }) {
  const mat = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.7 });
  const peca = (geo, pos, rz = 0, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.rotation.set(rx, 0, rz); return m; };
  const suporte = new THREE.Group(), volante = new THREE.Group();
  suporte.position.set(x, y, z); suporte.rotation.x = inclinacao;
  volante.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 28), mat));
  for (const a of [0, Math.PI, 1.5 * Math.PI]) volante.add(peca(new THREE.CylinderGeometry(0.012, 0.012, r, 6), new THREE.Vector3(Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0), a - Math.PI / 2));
  volante.add(peca(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), new THREE.Vector3(), 0, Math.PI / 2));
  suporte.add(volante, peca(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), new THREE.Vector3(0, 0, 0.15), 0, Math.PI / 2));
  return { suporte, volante, rim: a => new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0) };
}
