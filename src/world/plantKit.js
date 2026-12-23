import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, paint, placardTexture } from './materials.js';
import * as P from './props.js';
import { boardTexture, EMBLEMA } from './letreiros.js';
import { flattenStatic } from './mergeStatic.js';
import { tierAt, rackSupports } from './plantGeom.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const isLowQuality = () => document.documentElement.dataset.quality === 'baixa';

function ctex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function speckle(g, size, n, color, a, r = 1.2) {
  g.fillStyle = color; g.globalAlpha = a;
  for (let i = 0; i < n; i++) g.fillRect(rnd() * size, rnd() * size, r, r);
  g.globalAlpha = 1;
}

let palCache = null;
export function makePalette() {
  if (palCache) return palCache;
  const std = (map, rough, metal) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal });
  const plate = ctex(512, (g, s) => {
    g.fillStyle = '#8f969c'; g.fillRect(0, 0, s, s); speckle(g, s, 2500, '#5b6268', 0.25);
    g.fillStyle = '#3d4348'; g.globalAlpha = 0.55; g.fillRect(0, s / 2 - 2, s, 4); g.fillRect(0, 0, 3, s); g.globalAlpha = 1;
    for (let i = 0; i < 14; i++) { g.fillStyle = '#8a5a35'; g.globalAlpha = 0.12; g.beginPath(); g.arc(rnd() * s, rnd() * s, 10 + rnd() * 26, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  });
  const tankAcid = ctex(512, (g, s) => {
    g.fillStyle = '#e4e7e9'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) { const x = rnd() * s, h = 60 + rnd() * 300, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(196,170,70,0.55)'); gr.addColorStop(1, 'rgba(196,170,70,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + rnd() * 6, h); }
  });
  const frp = ctex(512, (g, s) => {
    g.fillStyle = '#cfc79f'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(120,108,70,0.25)'; g.lineWidth = 1;
    for (let i = 0; i < s; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
  });
  const alu = ctex(512, (g, s) => {
    g.fillStyle = '#c3c8cc'; g.fillRect(0, 0, s, s); speckle(g, s, 1500, '#8d9398', 0.2);
    g.fillStyle = '#4a5157'; g.fillRect(0, s / 2 - 5, s, 10); g.fillRect(0, s - 5, s, 5);
  });
  const grate = ctex(256, (g, s) => {
    g.fillStyle = '#2d3135'; g.fillRect(0, 0, s, s); g.fillStyle = '#4d5258';
    for (let i = 0; i < s; i += 16) { g.fillRect(i, 0, 8, s); g.fillRect(0, i, s, 4); }
  });
  const sulfur = ctex(512, (g, s) => { g.fillStyle = '#e3c62f'; g.fillRect(0, 0, s, s); speckle(g, s, 4000, '#b89a14', 0.35, 2); speckle(g, s, 2500, '#f4e27a', 0.3, 2); });
  palCache = {
    concrete: MAT.concreteWall, asphalt: paint('#45484b', 0.92, 0), light: paint('#dfe3e6', 0.65, 0.05), wall: paint('#b8c0c6', 0.6, 0.35),
    roof: paint('#8d969d', 0.5, 0.5, { side: THREE.DoubleSide }), dark: paint('#4d565e', 0.6, 0.4), blue: paint('#3e6fa3', 0.55, 0.35), glass: paint('#1b3550', 0.15, 0.6),
    red: MAT.fireRed, white: MAT.white, yellow: MAT.safetyYellow, galv: MAT.galvanized, steel: MAT.steelGrey, inox: MAT.inox, rubber: MAT.rubber,
    acid: MAT.acidOrange, greenPipe: paint('#1f8f4a', 0.45, 0.25), bluePipe: paint('#2f6fb6', 0.45, 0.25), water: paint('#4f6b57', 0.2, 0.1),
    refractory: paint('#c9c2b5', 0.8, 0),
    stripe: paint('#f2c200', 0.5, 0.1, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    plate: std(plate, 0.6, 0.45), tankAcid: std(tankAcid, 0.38, 0.35), frp: std(frp, 0.4, 0), alu: std(alu, 0.4, 0.8), grate: std(grate, 0.5, 0.7), sulfur: std(sulfur, 0.85, 0),
  };
  for (const k of ['wall', 'roof']) palCache[k].userData.detalhe = 'chapa';
  for (const k of ['plate', 'tankAcid', 'frp', 'alu', 'grate', 'sulfur']) palCache[k].userData.detalhe = 'tinta';
  return palCache;
}

export function meterUV(geo, tile = 2) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  if (!n || !uv) return geo;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile);
    else if (ay >= az) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
  }
  uv.needsUpdate = true;
  return geo;
}
const noShadow = m => { m.castShadow = false; m.receiveShadow = false; return m; };
export const kbox = (w, h, d, mat, o) => noShadow(P.mesh(meterUV(new THREE.BoxGeometry(w, h, d)), mat, o));
export function kcyl(rTop, rBot, h, mat, o, seg = 20) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), uv = g.attributes.uv, k = 2 * Math.PI * Math.max(rTop, rBot) / 2;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * h / 2);
  return noShadow(P.mesh(g, mat, o));
}

export function createBuilder(pal) {
  const root = new THREE.Group(), layers = { base: new THREE.Group(), detalhe: new THREE.Group(), vidaLonge: new THREE.Group() };
  for (const [k, g] of Object.entries(layers)) { g.name = k; root.add(g); }
  return {
    pal, root, tierAt, layers, anchors: { beacons: [], fire: [], vapor: [], giroflex: [] }, report: {},
    add(obj, layer = 'base') { layers[layer].add(obj); return obj; },
  };
}

const vcMats = new Map(), baseCompile = THREE.Material.prototype.onBeforeCompile;
function toVertexColors(root) {
  root.traverse(o => {
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(m) || !m || m.type !== 'MeshStandardMaterial' || o.geometry.attributes.color) return;
    if (m.map || m.emissiveMap || m.normalMap || m.roughnessMap || m.metalnessMap || m.aoMap || m.transparent || m.side !== THREE.FrontSide || m.polygonOffset || m.alphaTest || m.emissive.getHex() || m.onBeforeCompile !== baseCompile) return;
    const rough = m.roughness < 0.45 ? 0.35 : m.roughness < 0.7 ? 0.55 : 0.85, metal = m.metalness < 0.2 ? 0 : m.metalness < 0.6 ? 0.4 : 0.85, key = rough + '|' + metal;
    let vm = vcMats.get(key); if (!vm) vcMats.set(key, vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }));
    const g = o.geometry.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = m.color.r; c[i * 3 + 1] = m.color.g; c[i * 3 + 2] = m.color.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.geometry = g; o.material = vm;
  });
}

export function finishLayers(K, scene) {
  toVertexColors(K.layers.base); toVertexColors(K.layers.detalhe);
  for (const k of ['base', 'detalhe']) {
    K.layers[k].traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const { group } = flattenStatic(K.layers[k], K.root);
    group.name = k; K.layers[k] = group;
  }
  K.layers.vidaLonge.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
}

function atlasMesh(n, W, H, draw, geos, extra = {}) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H * n;
  const x = cv.getContext('2d');
  for (let i = 0; i < n; i++) x.drawImage(draw(i), 0, i * H);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const set = geos(n);
  return new THREE.Mesh(mergeGeometries(set), new THREE.MeshStandardMaterial({ map, roughness: 0.65, ...extra(map) }));
}
const stripUV = (g, i, n) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / n); return g; };

export function signAtlas(signs) {
  const W = 1024, H = 128;
  return atlasMesh(signs.length, W, H,
    i => { const s = signs[i], em = typeof s.emblem === 'string' ? EMBLEMA[s.emblem] : s.emblem; return boardTexture(s.title, null, { w: W, h: H, emblem: em }).image; },
    n => signs.map((s, i) => stripUV(new THREE.PlaneGeometry(s.w, s.w / 8), i, n).rotateY(s.ry).translate(s.x, s.y, s.z)),
    map => ({ emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 }));
}

export function placardAtlas(items) {
  return atlasMesh(items.length, 400, 280,
    i => placardTexture(items[i].risco, items[i].onu).image,
    n => items.map((s, i) => stripUV(new THREE.PlaneGeometry(1.0, 0.7), i, n).rotateY(s.ry).translate(s.x, s.y, s.z)),
    () => ({}));
}

export function createBeacons(points) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false }), Math.max(1, points.length));
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false;
  const m = new THREE.Matrix4(), on = new Array(points.length).fill(null);
  let t = 0;
  const apply = lit => { if (lit === on[0]) return; points.forEach((p, i) => { on[i] = lit; mesh.setMatrixAt(i, m.makeScale(lit ? 1 : 0, lit ? 1 : 0, lit ? 1 : 0).setPosition(p)); }); mesh.instanceMatrix.needsUpdate = true; };
  apply(true);
  return { mesh, update(dt) { t += dt; apply(t % 2 < 1); } };
}

export function buildRack(K, runs, avoid) {
  const Y = 6.5, mats = [K.pal.acid, K.pal.greenPipe, K.pal.bluePipe];
  for (const pts of runs) {
    const normal = s => { const [ax, az] = pts[s], [bx, bz] = pts[s + 1], l = Math.hypot(bx - ax, bz - az); return [-(bz - az) / l, (bx - ax) / l]; };
    mats.forEach((m, i) => {
      const o = (i - 1) * 0.45;
      const line = pts.map(([x, z], k) => {
        const a = normal(Math.max(0, k - 1)), b = normal(Math.min(pts.length - 2, k)), d = 1 + a[0] * b[0] + a[1] * b[1];
        return V(x + (a[0] + b[0]) * o / d, Y, z + (a[1] + b[1]) * o / d);
      });
      K.add(P.pipe(line, 0.14, m, { seg: 8 }));
    });
    const sup = rackSupports(pts, avoid);
    for (const [x, z] of sup) {
      let seg = 0, best = 1e9;
      for (let s = 0; s < pts.length - 1; s++) { const d = Math.hypot((pts[s][0] + pts[s + 1][0]) / 2 - x, (pts[s][1] + pts[s + 1][1]) / 2 - z); if (d < best) { best = d; seg = s; } }
      const ry = Math.atan2(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]);
      const g = P.group(kbox(0.25, Y - 0.15, 0.25, K.pal.steel, { x: -0.75, y: (Y - 0.15) / 2 }), kbox(0.25, Y - 0.15, 0.25, K.pal.steel, { x: 0.75, y: (Y - 0.15) / 2 }), kbox(1.9, 0.16, 0.25, K.pal.steel, { y: Y - 0.21 }));
      g.position.set(x, 0, z); g.rotation.y = ry; K.add(g);
    }
  }
}

export function createFlame(point) {
  const group = new THREE.Group(); group.position.copy(point);
  const mat = new THREE.MeshBasicMaterial({ color: '#ff8a2a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false });
  const geo = new THREE.PlaneGeometry(1.2, 3).translate(0, 1.5, 0);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, mat); m.rotation.y = i * Math.PI / 3; m.castShadow = m.receiveShadow = false; group.add(m); }
  let t = 0;
  return {
    group,
    update(dt) {
      t += dt;
      const k = 0.5 + 0.25 * (Math.sin(t * 2 * Math.PI * 0.7) + Math.sin(t * 2 * Math.PI * 1.3 + 1.7)) * 0.5 + 0.25;
      group.scale.set(1, 0.7 + 0.6 * k, 1); mat.opacity = 0.55 + 0.45 * k;
    },
  };
}

export function createBeltMaterial() {
  const t = ctex(256, (g, s) => {
    g.fillStyle = '#d9bb22'; g.fillRect(0, 0, s, s); speckle(g, s, 2500, '#a88b0e', 0.4, 2); speckle(g, s, 1800, '#f4e27a', 0.35, 2);
    g.fillStyle = '#4a4310'; g.globalAlpha = 0.75; for (let i = 0; i < 4; i++) g.fillRect(0, i * s / 4, s, 10); g.globalAlpha = 1;
  });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0 });
}
