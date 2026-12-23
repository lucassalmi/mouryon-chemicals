import * as THREE from 'three';
import { buildTruck, DIM } from './trucks.js';
import { MAT, paint } from './materials.js';
import * as P from './props.js';
import { flattenStatic } from './mergeStatic.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NEIGHBOR_PRODUCTS = [
  { code: 'NAOH', risco: '80', onu: '1824', nome: 'Soda cáustica 50%', visual: 'semiQuimitek' },
  { code: 'HIPO', risco: '80', onu: '1791', nome: 'Hipoclorito de sódio 12%', visual: 'rigidFiber' },
];

export function createNeighborTrucks(scene, assets, slots) {
  const colliders = [], trucks = [];
  slots.forEach((slot, i) => {
    const product = NEIGHBOR_PRODUCTS[i % NEIGHBOR_PRODUCTS.length];
    const t = buildTruck(product, assets);
    scene.add(t.root);
    const dir = V(0, 0, 1);
    const kingpin = slot.pos.clone().addScaledVector(dir, DIM.L2);
    const R = kingpin.clone().addScaledVector(dir, -DIM.h);
    t.tractor.position.copy(R);
    t.trailer.position.copy(slot.pos);
    const k = t.kit;
    k.chocks.L.visible = k.chocks.R.visible = true;
    k.clamp.visible = true;
    k.tray.visible = true;
    k.cap.group.visible = false;
    k.sealBottom.visible = k.sealSample.visible = false;
    k.cam.parts.levers.forEach(l => (l.rotation.y = 0));
    k.cam.parts.pin.visible = true;
    k.bottom.parts.lever.rotation.y = -Math.PI / 2;
    k.vent.parts.wheel.rotation.y = 5;
    k.gauge.setValue(0.3);
    const rearZ = slot.pos.z + t.outletLocal.min.z;
    const px = slot.pos.x + 0.25;
    const hose = P.pipe([k.cam.group.getWorldPosition(V(0, 0, 0)), V(slot.pos.x + 0.04, 0.54, rearZ - 0.3), V(px - 0.06, 0.46, rearZ - 0.7), V(px, 0.44, -12.32)], 0.05, paint('#2a2f33', 0.7, 0.1));
    scene.add(hose);
    colliders.push(P.colliderFrom(hose, { kind: 'equipamento' }));
    const fc = R.clone().addScaledVector(dir, 2.0), tc = slot.pos.clone().addScaledVector(dir, 2.6);
    colliders.push({ type: 'box', cx: fc.x, cz: fc.z, hx: 1.32, hz: 2.95, rot: 0, h: 2.7, kind: 'caminhao' });
    colliders.push({ type: 'box', cx: tc.x, cz: tc.z, hx: 1.45, hz: 6.35, rot: 0, h: (t.top || 3.1) + 0.15, kind: 'caminhao' });
    for (const b of [t.outletLocal, t.sampleLocal, t.ladderBoxLocal].filter(Boolean)) {
      colliders.push({ type: 'box', cx: slot.pos.x + (b.min.x + b.max.x) / 2, cz: slot.pos.z + (b.min.z + b.max.z) / 2, hx: (b.max.x - b.min.x) / 2 + 0.02, hz: (b.max.z - b.min.z) / 2 + 0.02, rot: 0, y0: 0, h: b.max.y + 0.02, kind: 'caminhao' });
    }
    t.flat = flattenStatic(t.root, scene);
    trucks.push(t);
  });
  return { trucks, colliders };
}
