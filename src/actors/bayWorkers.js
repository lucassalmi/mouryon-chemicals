import * as THREE from 'three';
import { createOperator } from './operator.js';

export function createBayWorkers(scene, assets, slots) {
  const colliders = [];
  const workers = slots.map((slot, i) => {
    const cx = slot.pos.x;
    const man = createOperator(assets.workerGltf, assets.hazmatGltf, assets.biohazard, assets.hazmatAnims);
    man.setOutfit(5);
    scene.add(man.root);
    man.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const path = [
      { x: cx + 2.4, z: -3, look: -Math.PI / 2 },
      { x: cx + 2.4, z: -11 },
      { x: cx + 1.5, z: -13.6, look: -2.35 },
      { x: cx + 2.4, z: -11 },
    ];
    man.root.position.set(path[0].x, 0.06, path[0].z);
    const col = { type: 'circle', cx: path[0].x, cz: path[0].z, r: 0.35, h: 1.85, y0: 0 };
    colliders.push(col);
    let at = 1, rest = 2 + i * 3, moving = false;
    man.playBase('Idle');
    return (dt, player) => {
      const p = man.root.position;
      const blocked = player && Math.hypot(player.x - p.x, player.z - p.z) < 1.1;
      if (blocked) { if (moving) { man.playBase('Idle'); moving = false; } }
      else if (rest > 0) rest -= dt;
      else {
        const t = path[at], d = new THREE.Vector3(t.x - p.x, 0, t.z - p.z), len = d.length();
        if (len < 0.05) {
          if (t.look !== undefined) { man.root.rotation.y = t.look; rest = 4; man.playBase('Idle'); moving = false; }
          at = (at + 1) % path.length;
        } else {
          if (!moving) { man.playBase('Walk', 0.75); moving = true; }
          p.addScaledVector(d.normalize(), Math.min(len, 1.0 * dt));
          man.root.rotation.y = Math.atan2(d.x, d.z);
        }
      }
      col.cx = p.x; col.cz = p.z;
      man.update(dt);
    };
  });
  return { colliders, update: (dt, player) => { if (dt > 0) for (const w of workers) w(dt, player); } };
}
