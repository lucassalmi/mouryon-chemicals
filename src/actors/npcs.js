import * as THREE from 'three';
import { NOMES } from '../textos.js';
import { createCharacter } from './operator.js';

const LOOKS = {
  valdemar: { skin: '#c99a6e', helmet: '#f4f4f2', vest: '#ff7a1a', mustache: true, brows: '#3b2a1a', bg: '#2b343c' },
  jurandir: { skin: '#a87452', cap: '#c41e24', beard: true, brows: '#2a1d12', shirt: '#3c6ea6', bg: '#2b343c' },
  cris: { female: true, skin: '#f0c9a2', hair: '#d8b45a', coat: '#f2f4f5', brows: '#a8822f', lips: '#c4485c', bg: '#2b343c' },
  operador: { skin: '#b7825a', hair: '#2a1d12', shirt: '#8a9299', mustache: true, brows: '#2a1d12', bg: '#2b343c' },
  diretoria: { skin: '#d9a77f', hair: '#9aa1a6', tie: '#0c4a7a', shirt: '#ffffff', brows: '#6b6b6b', bg: '#1d2329' },
};
const cache = new Map();

export function portrait(who, mood = 'neutral') {
  const key = who + mood;
  if (cache.has(key)) return cache.get(key);
  const L = LOOKS[who] || LOOKS.operador;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = mood === 'angry' ? '#5a1d1d' : mood === 'happy' ? '#1d4a2e' : L.bg; x.fillRect(0, 0, 128, 128);
  x.fillStyle = L.vest || L.coat || L.shirt || '#555'; x.beginPath(); x.ellipse(64, 132, 54, 34, 0, Math.PI, 0); x.fill();
  if (L.tie) { x.fillStyle = L.tie; x.beginPath(); x.moveTo(60, 100); x.lineTo(68, 100); x.lineTo(70, 128); x.lineTo(58, 128); x.fill(); }
  const face = mood === 'angry' ? shade(L.skin, 1.12, 0.9) : L.skin;
  if (L.female) womanHead(x, L.hair, face);
  else {
    x.fillStyle = face; x.beginPath(); x.roundRect(36, 34, 56, 66, 22); x.fill();
    x.beginPath(); x.ellipse(36, 68, 6, 9, 0, 0, 7); x.ellipse(92, 68, 6, 9, 0, 0, 7); x.fill();
    if (L.hair) { x.fillStyle = L.hair; x.beginPath(); x.ellipse(64, 38, 30, 14, 0, Math.PI, 0); x.fill(); }
  }
  if (L.helmet) { x.fillStyle = L.helmet; x.beginPath(); x.ellipse(64, 38, 33, 22, 0, Math.PI, 0); x.fill(); x.fillRect(26, 36, 76, 7); }
  if (L.cap) { x.fillStyle = L.cap; x.beginPath(); x.ellipse(64, 38, 31, 16, 0, Math.PI, 0); x.fill(); x.fillRect(58, 34, 46, 6); }
  x.strokeStyle = L.brows; x.lineWidth = L.female ? 2.6 : 5; x.lineCap = 'round';
  const b = mood === 'angry' ? 7 : mood === 'happy' ? -3 : 0;
  const arch = L.female ? 4 : 0;
  x.beginPath(); x.moveTo(46, 56 - b); x.quadraticCurveTo(52, 56 - arch, 58, 56 + b);
  x.moveTo(70, 56 + b); x.quadraticCurveTo(76, 56 - arch, 82, 56 - b); x.stroke();
  x.fillStyle = '#1b1b1b'; x.beginPath(); x.arc(52, 66, 3.6, 0, 7); x.arc(76, 66, 3.6, 0, 7); x.fill();
  if (L.glasses) { x.strokeStyle = '#222'; x.lineWidth = 2.5; x.strokeRect(43, 59, 18, 14); x.strokeRect(67, 59, 18, 14); x.beginPath(); x.moveTo(61, 66); x.lineTo(67, 66); x.stroke(); }
  if (L.female) {
    x.strokeStyle = '#1b1b1b'; x.lineWidth = 2; x.beginPath();
    for (const [eye, side] of [[52, -1], [76, 1]]) { x.moveTo(eye + side * 3, 64); x.lineTo(eye + side * 8, 61); x.moveTo(eye + side, 62); x.lineTo(eye + side * 4, 58); }
    x.stroke();
  }
  if (L.mustache) { x.fillStyle = '#3b2412'; x.beginPath(); x.ellipse(64, 82, 13, 5, 0, 0, 7); x.fill(); }
  if (L.beard) { x.fillStyle = 'rgba(40,25,15,.75)'; x.beginPath(); x.roundRect(40, 78, 48, 22, 12); x.fill(); }
  x.strokeStyle = '#2a0f0f'; x.lineWidth = 4;
  x.beginPath();
  if (L.lips) womanMouth(x, L.lips, mood);
  else if (mood === 'angry') { x.fillStyle = '#3a0c0c'; x.ellipse(64, 91, 9, 6, 0, 0, 7); x.fill(); }
  else if (mood === 'happy') { x.arc(64, 84, 11, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); }
  else { x.moveTo(56, 91); x.lineTo(72, 91); x.stroke(); }
  if (mood === 'angry') {
    const vx = L.female ? 69 : 78;
    x.strokeStyle = '#7a1d1d'; x.lineWidth = 2; x.beginPath(); x.moveTo(vx, 44); x.lineTo(vx + 4, 49); x.lineTo(vx, 52); x.stroke();
  }
  cache.set(key, c);
  return c;
}

function womanHead(x, hair, face) {
  x.fillStyle = hair; x.beginPath(); x.moveTo(64, 20);
  x.bezierCurveTo(98, 18, 108, 46, 101, 72); x.bezierCurveTo(96, 94, 114, 104, 101, 116); x.bezierCurveTo(92, 123, 80, 112, 80, 101);
  x.lineTo(48, 101); x.bezierCurveTo(48, 112, 36, 123, 27, 116); x.bezierCurveTo(14, 104, 32, 94, 27, 72); x.bezierCurveTo(20, 46, 30, 18, 64, 20); x.fill();
  x.fillStyle = face; x.beginPath(); x.moveTo(37, 58); x.bezierCurveTo(37, 30, 91, 30, 91, 58);
  x.bezierCurveTo(91, 84, 78, 101, 64, 101); x.bezierCurveTo(50, 101, 37, 84, 37, 58); x.fill();
  x.fillStyle = 'rgba(226,100,112,.3)'; x.beginPath(); x.ellipse(46, 80, 6, 4, 0, 0, 7); x.ellipse(82, 80, 6, 4, 0, 0, 7); x.fill();
  x.fillStyle = hair; x.beginPath(); x.moveTo(34, 60);
  x.bezierCurveTo(30, 30, 46, 23, 68, 24); x.bezierCurveTo(90, 26, 99, 40, 95, 66); x.bezierCurveTo(90, 50, 84, 42, 76, 37);
  x.bezierCurveTo(64, 47, 42, 43, 34, 60); x.fill();
}

function womanMouth(x, lips, mood) {
  x.fillStyle = lips; x.beginPath();
  if (mood === 'angry') {
    x.ellipse(64, 91, 9, 6.5, 0, 0, 7); x.fill();
    x.fillStyle = '#3a0c0c'; x.beginPath(); x.ellipse(64, 91, 6, 3.8, 0, 0, 7); x.fill();
    return;
  }
  if (mood === 'happy') { x.moveTo(53, 87); x.quadraticCurveTo(64, 92, 75, 87); x.quadraticCurveTo(64, 101, 53, 87); }
  else { x.moveTo(55, 90); x.quadraticCurveTo(60, 85, 64, 88); x.quadraticCurveTo(68, 85, 73, 90); x.quadraticCurveTo(64, 97, 55, 90); }
  x.fill();
}

function shade(hex, r, g) {
  const n = parseInt(hex.slice(1), 16);
  const R = Math.min(255, ((n >> 16) & 255) * r) | 0, G = Math.min(255, ((n >> 8) & 255) * g) | 0, B = (n & 255) * g | 0;
  return `rgb(${R},${G},${B})`;
}

export const WHO = {
  operador: { name: '', face: 'operador' },
  valdemar: { name: NOMES.nome1, radio: NOMES.nome2, face: 'valdemar' },
  jurandir: { name: NOMES.nome3, face: 'jurandir' },
  motorista: { name: NOMES.nome4, face: 'jurandir' },
  cris: { name: NOMES.nome5, face: 'cris' },
};

export function createNPC(gltf, colors = {}) {
  const ch = createCharacter(gltf, { colors });
  ch.walkTo = (target, speed = 1.4) => new Promise(res => { ch._walk = { target: target.clone(), speed, res }; });
  ch.tick = dt => {
    ch.update(dt);
    const w = ch._walk;
    if (!w) return;
    const p = ch.root.position, d = w.target.clone().sub(p); d.y = 0;
    const len = d.length();
    if (len < 0.05) { ch._walk = null; ch.playBase('Idle'); w.res(); return; }
    ch.playBase('Walk', w.speed / 1.4);
    p.addScaledVector(d.normalize(), Math.min(len, w.speed * dt));
    ch.root.rotation.y = Math.atan2(d.x, d.z);
  };
  return ch;
}

export function createCris(gltf) {
  const c = createCharacter(gltf, { height: 1.68, colors: { Hair_Blond: '#d8b45a', Hair_Brown: '#b8923f' } });
  c.recolor('Black', '#f4f6f7', { meshName: '034' });
  c.recolor('White', '#7fb8f0', { meshName: '034' });
  c.recolor('Black', '#1f2b45', { meshName: '053' });
  c.model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = false;
    for (const m of [].concat(o.material)) { m.emissive.copy(m.color); m.emissiveIntensity = 0.18; }
  });
  c.playBase('Idle');
  return c;
}

export function createValdemar(gltf) {
  const v = createNPC(gltf, { Worker_Yellow: '#7f8a93', Worker_Vest: '#ff7a1a', Grey: '#141414', Brown: '#2a3550', Brown2: '#1f2a44', LightBrown: '#222' });
  for (const { mesh, mat } of v.mats.Worker_Yellow || []) if (/Head/.test(mesh.name + mesh.parent?.name)) mat.color.set('#f4f4f2');
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.02), new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.8 }));
  const wr = v.boneWorld('WristL');
  clip.position.set(wr.x + 0.05, wr.y - 0.05, wr.z + 0.1);
  v.attach('WristL', clip);
  return v;
}
