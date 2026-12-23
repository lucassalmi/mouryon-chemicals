import * as THREE from 'three';
import * as P from './props.js';
import { MAT } from './materials.js';
import { drawWordmark } from '../ui/brand.js';
import { suave } from '../engine/tempo.js';

function brandTexture({ w, h, bg, color, sub, subColor, subRight = false }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  const capH = h * (subRight ? 0.5 : 0.36);
  const mw = drawWordmark(x, w * 0.06, subRight ? h * 0.7 : h * 0.55, capH, color);
  x.fillStyle = subColor; x.textBaseline = 'alphabetic';
  if (subRight) { x.font = `600 ${capH * 0.62}px RobotoV, Arial, sans-serif`; x.fillText(sub, w * 0.06 + mw + w * 0.03, h * 0.7); }
  else { x.font = `600 ${h * 0.2}px RobotoV, Arial, sans-serif`; x.fillText(sub, w * 0.06, h * 0.86); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildBus(model) {
  const root = new THREE.Group(); root.name = 'onibus';
  const body = new THREE.Group(); root.add(body);
  const L = 12, W = 2.55;
  const src = model.scene.clone(true);
  const wheels = [];
  src.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    if (/^roda\d$/.test(o.name)) wheels.push(o);
  });
  body.add(src);
  for (const w of wheels) root.add(w);
  const tex = brandTexture({ w: 1024, h: 300, color: '#ffffff', sub: 'transporte de colaboradores', subColor: '#c9d6e8' });
  for (const s of [-1, 1]) body.add(P.mesh(new THREE.PlaneGeometry(2.7, 0.79), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4 }),
    { x: s * (W / 2 + 0.014), y: 1.35, z: -0.1, ry: s * Math.PI / 2, cast: false }));
  const rear = brandTexture({ w: 1024, h: 300, bg: '#eef1f3', color: '#0c4a7a', sub: 'transporte de colaboradores', subColor: '#33414d' });
  body.add(P.mesh(new THREE.PlaneGeometry(1.5, 0.44), new THREE.MeshStandardMaterial({ map: rear, roughness: 0.45 }), { y: 1.98, z: -L / 2 - 0.016, ry: Math.PI, cast: false }));
  const dest = brandTexture({ w: 1024, h: 180, bg: '#111', color: '#ffb000', sub: '· TURNO A', subColor: '#ffb000', subRight: true });
  body.add(P.mesh(new THREE.PlaneGeometry(1.6, 0.26), new THREE.MeshBasicMaterial({ map: dest }), { y: 2.82, z: 5.66, rx: -0.57, cast: false }));
  const exhaustLocal = new THREE.Vector3(0.85, 0.42, -L / 2 - 0.14);
  body.add(P.cyl(0.05, 0.05, 0.4, MAT.galvanized, { x: 0.85, y: 0.42, z: -L / 2 + 0.06, rx: Math.PI / 2 }, 10));
  const doorLocal = new THREE.Vector3(-W / 2 - 0.45, 0, 4.72);
  const bus = { root, wheels, length: L, speed: 0, path: null, exhaustLocal, puff: null };
  bus.doorAt = (out = new THREE.Vector3(), fora = 0) => {
    root.updateMatrixWorld();
    return out.set(doorLocal.x - fora, doorLocal.y, doorLocal.z).applyMatrix4(root.matrixWorld);
  };
  const pw = new THREE.Vector3(), pv = new THREE.Vector3(), pq = new THREE.Quaternion();
  let acc = 0;

  bus.drive = (points, maxSpeed = 9) => new Promise(res => {
    const pts = points.map(p => p.clone());
    const s = [0];
    for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1]));
    bus.path = { pts, s, len: s[s.length - 1], d: 0, maxSpeed, res };
    root.position.copy(pts[0]);
  });
  const at = (p, d) => {
    let i = 1; while (i < p.s.length - 1 && p.s[i] < d) i++;
    const t = (d - p.s[i - 1]) / (p.s[i] - p.s[i - 1] || 1);
    return p.pts[i - 1].clone().lerp(p.pts[i], Math.min(1, Math.max(0, t)));
  };
  bus.update = dt => {
    if (bus.puff && root.visible) {
      acc += dt * (bus.path ? 12 : 6);
      while (acc >= 1) { acc -= 1; root.updateMatrixWorld(true); root.getWorldQuaternion(pq); bus.puff(pw.copy(exhaustLocal).applyMatrix4(root.matrixWorld), pv.set(0, 0.1, -0.7).applyQuaternion(pq)); }
    }
    const p = bus.path;
    if (!p) return;
    const left = p.len - p.d;
    bus.speed = Math.min(p.maxSpeed, Math.max(0.8, left * 0.6), bus.speed + 3 * dt);
    p.d = Math.min(p.len, p.d + bus.speed * dt);
    const pos = at(p, p.d), ahead = at(p, Math.min(p.len, p.d + 2.5));
    root.position.copy(pos);
    if (ahead.distanceToSquared(pos) > 1e-4) {
      const want = Math.atan2(ahead.x - pos.x, ahead.z - pos.z);
      let dy = want - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      root.rotation.y += dy * suave(4, dt);
    }
    for (const w of wheels) w.rotation.x += (bus.speed * dt) / 0.5;
    if (p.d >= p.len - 1e-3) { bus.speed = 0; bus.path = null; p.res(); }
  };
  bus.place = (pos, yaw) => { root.position.copy(pos); root.rotation.y = yaw; bus.path = null; bus.speed = 0; };
  return bus;
}
