import * as THREE from 'three';
import { logo } from '../ui/board.js';
import { CRACHA } from '../textos.js';

const rc = new THREE.Raycaster();

export function placeDecal({ frame, target, tex, at, normal, size, w = size, h = size, opaque = false, wrap = false }) {
  frame.updateMatrixWorld(true);
  const n0 = normal.clone().normalize();
  const o = frame.localToWorld(at.clone().addScaledVector(n0, 5));
  const d = n0.clone().negate().transformDirection(frame.matrixWorld);
  rc.set(o, d); rc.far = 20;
  const hit = rc.intersectObject(target, true)[0];
  if (!hit) return null;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (n.dot(d) > 0) n.negate();
  const mat = new THREE.MeshStandardMaterial({ side: wrap ? THREE.DoubleSide : THREE.FrontSide, map: tex, transparent: !opaque, roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: opaque });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  plane.position.copy(hit.point).addScaledVector(n, 0.004);
  const up = Math.abs(n.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  plane.up.copy(up);
  plane.lookAt(hit.point.clone().add(n));
  plane.updateMatrix();
  plane.frustumCulled = false;
  return wrap ? wrapOnSurface(plane, target, hit, n, Math.max(w, h)) : plane;
}

function wrapOnSurface(plane, target, hit, n, size) {
  const src = hit.object, geo = new THREE.PlaneGeometry(plane.geometry.parameters.width, plane.geometry.parameters.height, 8, 8);
  const pos = src.geometry.attributes.position, index = src.geometry.index;
  src.updateMatrixWorld(true);
  const vert = i => src.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(src.matrixWorld);
  const tris = [], count = index ? index.count : pos.count;
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k);
    const p = ids.map(vert);
    if (p.some(v => v.distanceTo(hit.point) < size * 1.5)) tris.push({ ids, p });
  }
  const ray = new THREE.Ray(), down = n.clone().negate(), x = new THREE.Vector3();
  const P = geo.attributes.position, world = [], near = [];
  for (let i = 0; i < P.count; i++) {
    const flat = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(plane.matrix);
    ray.set(flat.clone().addScaledVector(n, size), down);
    let best = null, bd = Infinity, tri = null;
    for (const t of tris) {
      if (!ray.intersectTriangle(t.p[0], t.p[1], t.p[2], false, x)) continue;
      const d = x.distanceTo(ray.origin);
      if (d < bd) { bd = d; best = x.clone(); tri = t; }
    }
    const depth = best ? THREE.MathUtils.clamp(best.sub(flat).dot(n) + 0.004, -0.45 * size, 0.1 * size) : -0.1 * size;
    const w = flat.addScaledVector(n, depth);
    world.push(w);
    const t = tri || tris[0];
    near.push(t.ids[t.p.map(v => v.distanceTo(w)).reduce((m, d, k, a) => d < a[m] ? k : m, 0)]);
  }
  const mesh = src.isSkinnedMesh ? new THREE.SkinnedMesh(geo, plane.material) : new THREE.Mesh(geo, plane.material);
  mesh.frustumCulled = false; mesh.raycast = () => {};
  if (!src.isSkinnedMesh) {
    const inv = plane.matrix.clone().invert();
    world.forEach((w, i) => { w.applyMatrix4(inv); P.setXYZ(i, w.x, w.y, w.z); });
    geo.computeVertexNormals();
    mesh.position.copy(plane.position); mesh.quaternion.copy(plane.quaternion);
    return mesh;
  }
  const si = src.geometry.attributes.skinIndex, sw = src.geometry.attributes.skinWeight, sk = src.skeleton;
  const idx = [], wts = [], toLocal = src.matrixWorld.clone().invert(), m = new THREE.Matrix4(), bm = new THREE.Matrix4();
  world.forEach((w, i) => {
    const v = near[i], sum = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const b = si.getComponent(v, k), wt = sw.getComponent(v, k);
      idx.push(b); wts.push(wt);
      if (!wt) continue;
      bm.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]);
      for (let e = 0; e < 16; e++) sum.elements[e] += bm.elements[e] * wt;
    }
    m.copy(src.bindMatrixInverse).multiply(sum).multiply(src.bindMatrix).invert();
    w.applyMatrix4(toLocal).applyMatrix4(m);
    P.setXYZ(i, w.x, w.y, w.z);
  });
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4));
  geo.computeVertexNormals();
  mesh.position.copy(src.position); mesh.quaternion.copy(src.quaternion); mesh.scale.copy(src.scale);
  src.parent.add(mesh);
  mesh.bind(sk, src.bindMatrix);
  return mesh;
}

const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
};
export const logoTexture = () => canvasTex(128, 128, (x, w) => {
  x.save(); x.scale(w / 100, w / 100);
  x.strokeStyle = '#0d4f9c'; x.fillStyle = '#0d4f9c'; x.lineJoin = 'round';
  x.lineWidth = 11; x.stroke(new Path2D('M24,82 V40 A13,13 0 0 1 50,40 V58 M50,40 A13,13 0 0 1 76,40 V82'));
  x.lineCap = 'round'; x.lineWidth = 6; x.stroke(new Path2D('M15,85 H33 M67,85 H85'));
  x.lineWidth = 5; x.stroke(new Path2D('M44,61 H56'));
  x.fill(new Path2D('M50,67 C53,72 56,75 56,79 a6 6 0 0 1 -12,0 C44,75 47,72 50,67 Z'));
  x.restore();
});
export function badgeTexture(inicial = {}) {
  let dados = inicial;
  const c = document.createElement('canvas'); c.width = 512; c.height = 672;
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const forma = (px, py, w, h, r, cor) => { x.fillStyle = cor; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
  const caber = (texto, peso, de, ate, larg) => {
    let t = de;
    do x.font = `${peso} ${t}px RobotoV, Arial, sans-serif`; while (x.measureText(texto).width > larg && (t -= 2) >= ate);
  };
  const desenhar = () => {
    const { nome, foto } = dados;
    x.clearRect(0, 0, 512, 672);
    forma(4, 4, 504, 664, 40, '#f2f4f5');
    x.strokeStyle = '#cfd7de'; x.lineWidth = 3; x.beginPath(); x.roundRect(4, 4, 504, 664, 40); x.stroke();
    forma(4, 4, 504, 150, [40, 40, 0, 0], '#0d4f9c');
    logo(x, 30, 24, 108);
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = '#fff';
    caber('MOURYON', '900 condensed', 78, 40, 314);
    x.fillText('MOURYON', 164, 80);
    x.save();
    x.beginPath(); x.rect(131, 186, 250, 300); x.clip();
    x.fillStyle = '#b9c4cc'; x.fillRect(131, 186, 250, 300);
    if (foto) {
      const lw = foto.height * 5 / 6;
      x.drawImage(foto, (foto.width - lw) / 2, 0, lw, foto.height, 131, 186, 250, 300);
    } else {
      x.fillStyle = '#8795a1'; x.beginPath(); x.arc(256, 291, 52, 0, Math.PI * 2); x.fill();
      forma(174, 366, 164, 130, [70, 70, 0, 0], '#8795a1');
    }
    x.restore();
    x.strokeStyle = '#9aa7b2'; x.lineWidth = 2; x.strokeRect(131, 186, 250, 300);
    x.textAlign = 'center';
    if (nome) {
      x.fillStyle = '#26313b'; caber(nome, '800', 52, 26, 440); x.fillText(nome, 256, 548);
      x.fillStyle = '#4a5a6a'; x.font = '700 30px RobotoV, Arial, sans-serif';
      x.letterSpacing = '4px'; x.fillText(CRACHA.cargo, 258, 600); x.letterSpacing = '0px';
    } else {
      x.fillStyle = '#3a4650'; x.fillRect(96, 532, 320, 16); x.fillRect(136, 578, 240, 14);
    }
    tex.needsUpdate = true;
  };
  tex.redesenhar = novos => { dados = novos || {}; desenhar(); };
  desenhar();
  Promise.all(['900 condensed 78px RobotoV', '800 52px RobotoV', '700 30px RobotoV'].map(f => document.fonts.load(f))).then(desenhar).catch(() => {});
  return tex;
}

export function cartaoCracha(tex) {
  const W = 0.06, H = 0.08, R = 0.0048, E = 0.003, C = 0.0005;
  const f = new THREE.Shape(), a = W / 2, b = H / 2;
  f.moveTo(-a + R, -b);
  f.lineTo(a - R, -b); f.quadraticCurveTo(a, -b, a, -b + R);
  f.lineTo(a, b - R); f.quadraticCurveTo(a, b, a - R, b);
  f.lineTo(-a + R, b); f.quadraticCurveTo(-a, b, -a, b - R);
  f.lineTo(-a, -b + R); f.quadraticCurveTo(-a, -b, -a + R, -b);
  const corpo = new THREE.ExtrudeGeometry(f, { depth: E - 2 * C, bevelThickness: C, bevelSize: C, bevelOffset: -C, bevelSegments: 1 });
  corpo.translate(0, 0, C - E / 2);
  const frente = new THREE.ShapeGeometry(f);
  const pos = frente.attributes.position, uv = frente.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + a) / W, (pos.getY(i) + b) / H);
  frente.translate(0, 0, E / 2 + 0.0001);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(corpo, new THREE.MeshStandardMaterial({ color: '#f2f4f5', roughness: 0.5 })));
  g.add(new THREE.Mesh(frente, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })));
  return g;
}

export function suitDecals({ frame, target, bio, badgeTex, chestY, chestX = 0.085, cx = 0, shoulderL, shoulderR, parent, k = 1 }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const put = (pl, p) => { if (pl && !pl.isSkinnedMesh) p.attach(pl); return pl; };
  const out = {};
  out.badge = put(placeDecal({ frame, target, tex: badgeTex || badgeTexture(), at: V(cx + chestX, chestY, 0), normal: V(0, 0, 1), w: 0.055 * k, h: 0.072 * k, opaque: true }), parent.chest);
  out.logo = put(placeDecal({ frame, target, tex: logoTexture(), at: V(cx - chestX, chestY + 0.02 * k, 0), normal: V(0, 0, 1), size: 0.07 * k }), parent.chest);
  out.back = put(placeDecal({ frame, target, tex: bio, at: V(cx, chestY + 0.02 * k, 0), normal: V(0, 0, -1), size: 0.13 * k }), parent.chest);
  out.shL = put(placeDecal({ frame, target, tex: bio, at: shoulderL, normal: V(0.55, 0.83, 0), size: 0.08 * k, wrap: true }), parent.shoulderL);
  out.shR = put(placeDecal({ frame, target, tex: bio, at: shoulderR, normal: V(-0.55, 0.83, 0), size: 0.08 * k, wrap: true }), parent.shoulderR);
  return out;
}
