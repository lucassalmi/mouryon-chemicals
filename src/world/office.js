import * as THREE from 'three';
import { MAT, paint } from './materials.js';
import * as P from './props.js';
import { boardTexture, EMBLEMA } from './letreiros.js';

export const OFFICE = { x: -40, z: 50 };

export function buildOffice() {
  const g = new THREE.Group();
  const wall = paint('#e3e6e8', 0.6, 0), frame = MAT.darkSteel;
  const glass = paint('#bcd8ea', 0.15, 0.3, { emissive: '#8fb4d0', emissiveIntensity: 0.35 });
  for (const s of [-1, 1]) g.add(P.box(2.45, 3.2, 0.12, wall, { x: s * 1.775, y: 1.6, z: -1.94 }));
  g.add(P.box(1.1, 1.0, 0.12, wall, { y: 2.7, z: -1.94 }));
  g.add(P.box(6, 3.2, 0.12, wall, { y: 1.6, z: 1.94 }));
  for (const s of [-1, 1]) g.add(P.box(0.12, 3.2, 3.76, wall, { x: s * 2.94, y: 1.6 }));
  g.add(P.box(6.4, 0.18, 4.4, frame, { y: 3.29 }), P.box(5.76, 0.05, 3.76, paint('#9aa5ad', 0.7, 0.1), { y: 0.025, cast: false }));
  g.add(P.box(5.7, 2.9, 0.02, paint('#c9d6e0', 0.9, 0, { emissive: '#9db6c9', emissiveIntensity: 0.3 }), { y: 1.6, z: 1.86, cast: false }));
  for (const x of [-1.8, 1.8]) {
    g.add(P.box(1.5, 1.0, 0.03, glass, { x, y: 1.6, z: -2.01, cast: false }));
    for (const y of [1.08, 2.12]) g.add(P.box(1.62, 0.07, 0.07, frame, { x, y, z: -2.02 }));
    for (const dx of [-0.78, 0, 0.78]) g.add(P.box(0.06, 1.0, 0.07, frame, { x: x + dx, y: 1.6, z: -2.02 }));
  }
  for (const s of [-1, 1]) g.add(P.box(0.08, 2.24, 0.08, frame, { x: s * 0.59, y: 1.12, z: -2.0 }));
  g.add(P.box(1.26, 0.08, 0.08, frame, { y: 2.24, z: -2.0 }), P.box(1.8, 0.06, 0.8, MAT.concrete, { y: 0.03, z: -2.38, cast: false }));
  g.add(P.box(1.9, 0.08, 0.7, frame, { y: 2.42, z: -2.34 }));
  for (const x of [-0.85, 0.85]) g.add(P.box(0.05, 0.05, 0.69, frame, { x, y: 2.17, z: -2.27, rx: Math.atan2(0.38, 0.55) }));
  const board = P.makeSign(boardTexture('ESCRITÓRIO · SUPERVISÃO', null, { w: 1024, h: 150, emblem: EMBLEMA.controle }), 3.4, 0.5, { glow: 0.35 });
  board.position.set(0, 2.82, -2.04); board.rotation.y = Math.PI; g.add(board);
  g.add(P.box(0.9, 0.55, 0.35, paint('#eef0f1', 0.5, 0.1), { x: 3.17, y: 2.3, z: 0.4 }));
  const door = new THREE.Group(); door.position.set(0.55, 0, -1.97);
  door.add(P.box(1.08, 2.18, 0.05, paint('#3c4a55', 0.5, 0.3), { x: -0.55, y: 1.1 }), P.box(0.55, 0.65, 0.06, glass, { x: -0.55, y: 1.6, cast: false }),
    P.box(0.05, 0.18, 0.06, MAT.galvanized, { x: -0.97, y: 1.05, z: -0.05 }));
  g.add(door);
  g.position.set(OFFICE.x, 0, OFFICE.z);
  return { group: g, door };
}

export function buildBusStop() {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#bcd8ea', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false });
  const blue = paint('#12457f', 0.5, 0.3);
  blue.userData.detalhe = 'chapa';
  g.add(P.box(4.4, 0.04, 2.2, MAT.concrete, { y: 0.02, cast: false }));
  g.add(P.box(4.3, 0.12, 1.9, blue, { y: 2.62 }), P.box(4.1, 0.04, 1.7, MAT.galvanized, { y: 2.54 }));
  for (const x of [-1.95, 0, 1.95]) g.add(P.box(0.08, 2.54, 0.08, MAT.galvanized, { x, y: 1.27, z: -0.75 }));
  for (const x of [-1.95, 1.95]) {
    g.add(P.box(0.08, 2.54, 0.08, MAT.galvanized, { x, y: 1.27, z: 0.55 }), P.box(0.03, 1.7, 1.22, glass, { x, y: 1.35, z: -0.1, cast: false }));
  }
  for (const x of [-0.975, 0.975]) g.add(P.box(1.87, 1.7, 0.03, glass, { x, y: 1.35, z: -0.75, cast: false }));
  for (const z of [-0.55, -0.4, -0.25]) g.add(P.box(3.5, 0.05, 0.12, MAT.wood, { y: 0.48, z }));
  for (const x of [-1.4, 0, 1.4]) g.add(P.box(0.06, 0.455, 0.38, MAT.darkSteel, { x, y: 0.2275, z: -0.4 }));
  g.add(P.box(0.08, 2.9, 0.08, MAT.galvanized, { x: 2.5, y: 1.45, z: 0.6 }));
  const sign = P.makeSign(boardTexture('PONTO', 'Fretado Mouryon', { w: 512, h: 320 }), 0.8, 0.5, { glow: 0.3 });
  sign.position.set(2.5, 2.65, 0.66); g.add(sign);
  g.add(P.cyl(0.22, 0.19, 0.8, paint('#2f7d4f', 0.6, 0.2), { x: -2.5, y: 0.4, z: -0.3 }, 14), P.cyl(0.24, 0.24, 0.06, MAT.darkSteel, { x: -2.5, y: 0.83, z: -0.3 }, 14));
  return g;
}

export function tankTop(r, h) {
  const metal = paint('#a9b3bb', 0.32, 0.75), D = 2.2;
  const g = new THREE.Group();
  const dome = P.mesh(new THREE.SphereGeometry(r, 48, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal, { y: h });
  dome.scale.y = D / r;
  g.add(dome, P.mesh(new THREE.TorusGeometry(r + 0.02, 0.14, 8, 64), metal, { y: h, rx: Math.PI / 2 }));
  g.add(P.cyl(0.8, 0.8, 0.5, MAT.galvanized, { y: h + D + 0.1 }, 20));
  for (const a of [0.6, 2.7, 4.8]) {
    const rr = r * 0.55, y = h + D * Math.sqrt(1 - 0.55 * 0.55), x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const p = (dx, dy) => new THREE.Vector3(x + Math.cos(a) * dx, y + dy, z + Math.sin(a) * dx);
    g.add(P.pipe([p(0, -0.15), p(0, 1.0), p(0.55, 1.0), p(0.55, 0.65)], 0.16, MAT.galvanized, { seg: 8 }));
  }
  return g;
}
