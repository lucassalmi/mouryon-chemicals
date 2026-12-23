import * as THREE from 'three';

export const COR_DESTAQUE = 0xff2ec8;

export function rimOf(material) {
  if (material.rim || !material.emissive) return material.rim;
  const rim = (material.rim = { color: { value: new THREE.Color() }, power: { value: 0 }, tint: { value: 0 } });
  material.onBeforeCompile = shader => {
    shader.uniforms.uRimColor = rim.color;
    shader.uniforms.uRimPower = rim.power;
    shader.uniforms.uTint = rim.tint;
    shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uTint;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  float rimEdge = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));\n  float rimK = clamp(uTint + uRimPower * pow(rimEdge, 2.0), 0.0, 1.0);\n  diffuseColor.rgb = mix(diffuseColor.rgb, uRimColor, rimK);\n  totalEmissiveRadiance += uRimColor * rimK * 0.35;');
  };
  material.customProgramCacheKey = () => 'alvo-rim';
  material.needsUpdate = true;
  return rim;
}
let haloTex = null;
function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,0.7)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return (haloTex = new THREE.CanvasTexture(c));
}
let anelTex = null;
function anelTexture() {
  if (anelTex) return anelTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.shadowColor = '#fff'; g.shadowBlur = 9;
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
  return (anelTex = new THREE.CanvasTexture(c));
}
const FAISCAS = 24, PULSO = 1.4, SUBIDA = 0.5;
const brilho = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false };
const visivel = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
const contaNoMeio = o => o.material.emissive && visivel(o) && !o.userData.foraDoCentro;
const caixa = new THREE.Box3(), parcial = new THREE.Box3(), meio = new THREE.Vector3();
const PERTO = 1.5;
function centroAceso(t) {
  caixa.makeEmpty();
  for (const o of t.meshes) if (contaNoMeio(o)) {
    o.updateWorldMatrix(true, false);
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    caixa.union(parcial.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  }
  if (caixa.isEmpty() || caixa.getCenter(meio).distanceTo(t.point) > PERTO) { meio.copy(t.point); return null; }
  return caixa;
}

const pontas = new WeakMap();
const DIRECOES = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) DIRECOES.push([x, y, z]);
function pontasDe(geo) {
  let lista = pontas.get(geo);
  if (lista) return lista;
  const p = geo.attributes.position, escolhidos = new Set();
  for (const [x, y, z] of DIRECOES) {
    let melhor = 0, maior = -Infinity;
    for (let i = 0; i < p.count; i++) { const d = p.getX(i) * x + p.getY(i) * y + p.getZ(i) * z; if (d > maior) { maior = d; melhor = i; } }
    escolhidos.add(melhor);
  }
  lista = [...escolhidos].map(i => new THREE.Vector3().fromBufferAttribute(p, i));
  pontas.set(geo, lista);
  return lista;
}
const ponta = new THREE.Vector3(), tela = new THREE.Box2(), xy = new THREE.Vector2();
function meioNaTela(t, c0, camera) {
  tela.makeEmpty();
  for (const o of t.meshes) if (contaNoMeio(o)) for (const v of pontasDe(o.geometry)) {
    ponta.copy(v).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    if (ponta.z > -camera.near) return c0.clone();
    ponta.applyMatrix4(camera.projectionMatrix);
    tela.expandByPoint(xy.set(ponta.x, ponta.y));
  }
  if (tela.isEmpty()) return c0.clone();
  tela.getCenter(xy);
  const fundo = c0.clone().project(camera).z;
  return new THREE.Vector3(xy.x, xy.y, fundo).unproject(camera);
}
const CHAO = 0.07, RAIO = 0.48;
function acimaDoChao(anel, olho, cimaY) {
  const desce = RAIO * anel.scale.x * cimaY;
  if (anel.position.y - desce >= CHAO || olho.y <= CHAO) return;
  const f = THREE.MathUtils.clamp((olho.y - CHAO) / (olho.y - anel.position.y + desce), 0.15, 1);
  anel.position.sub(olho).multiplyScalar(f).add(olho);
  anel.scale.multiplyScalar(f);
}

export class Targets {
  constructor() { this.map = new Map(); this.t = 0; this.focusId = null; this.vezId = null; this.destaque = null; this.semBrilho = false; }

  setSemBrilho(on) { this.semBrilho = !!on; }
  forca(opacidade) { return this.semBrilho ? Math.min(1, opacidade * 1.6) : opacidade; }

  montarDestaque(scene) {
    const aneis = [0, 1].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: anelTexture(), color: COR_DESTAQUE, ...brilho })));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FAISCAS * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(FAISCAS * 3), 3));
    const faiscas = new THREE.Points(geo, new THREE.PointsMaterial({ map: haloTexture(), size: 0.07, sizeAttenuation: true, vertexColors: true, ...brilho }));
    faiscas.frustumCulled = false;
    const vaga = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: COR_DESTAQUE, ...brilho }));
    vaga.scale.setScalar(0.32);
    for (const o of [...aneis, faiscas, vaga]) { o.visible = false; o.raycast = () => {}; o.userData.noAO = true; o.userData.noGlow = true; scene.add(o); }
    const pontos = Array.from({ length: FAISCAS }, (_, i) => ({ fase: i / FAISCAS, dur: 1.2 + Math.random() * 0.6, x: 0, z: 0 }));
    this.destaque = { aneis, faiscas, vaga, pontos, alvo: null, s: 0.35, base: 0, mx: 0.2, mz: 0.2 };
  }

  apagarDestaque() {
    const d = this.destaque;
    if (!d) return;
    for (const o of [...d.aneis, d.faiscas, d.vaga]) o.visible = false;
    d.alvo = null;
  }

  moverDestaque(dt, camera) {
    const d = this.destaque;
    if (!d) return;
    const t = this.vezId && this.map.get(this.vezId);
    if (!t) return this.apagarDestaque();
    if (d.alvo !== t) {
      const box = new THREE.Box3();
      for (const o of t.meshes) { o.updateWorldMatrix(true, false); box.expandByObject(o); }
      if (box.isEmpty()) box.setFromCenterAndSize(t.point, new THREE.Vector3(0.3, 0.3, 0.3));
      const tam = box.getSize(new THREE.Vector3());
      d.alvo = t;
      d.s = THREE.MathUtils.clamp(Math.max(tam.x, tam.y, tam.z), 0.35, 2.0);
      d.base = box.min.y - t.point.y;
      d.mx = THREE.MathUtils.clamp(tam.x / 2, 0.08, 1); d.mz = THREE.MathUtils.clamp(tam.z / 2, 0.08, 1);
    }
    const p = t.point;
    const aceso = centroAceso(t), c0 = meio.clone(), piso = aceso ? aceso.min.y : p.y + d.base;
    const olho = camera.getWorldPosition(new THREE.Vector3()), cimaY = Math.abs(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).y);
    const centro = aceso ? meioNaTela(t, c0, camera) : c0;
    const frente = olho.clone().sub(centro).normalize();
    d.vaga.visible = !t.meshes.some(m => m.material.emissive && visivel(m)) && !t.object3d.userData.seta?.visible;
    if (d.vaga.visible) {
      d.vaga.position.copy(p).addScaledVector(frente, 0.1);
      d.vaga.material.opacity = this.forca(0.4 + 0.5 * (0.5 + 0.5 * Math.sin(this.t * 5)));
    }
    d.aneis.forEach((anel, i) => {
      const k = (this.t / PULSO + i / 2) % 1, solta = 1 - (1 - k) ** 2;
      anel.visible = true;
      anel.position.copy(centro).addScaledVector(frente, 0.5 * d.s);
      anel.scale.setScalar(d.s * (0.6 + 1.2 * solta));
      acimaDoChao(anel, olho, cimaY);
      anel.material.opacity = this.forca(0.6 * (1 - k));
    });
    const pos = d.faiscas.geometry.attributes.position, cor = d.faiscas.geometry.attributes.color;
    const c = new THREE.Color(COR_DESTAQUE);
    d.pontos.forEach((f, i) => {
      const antes = f.fase;
      f.fase = (f.fase + dt / f.dur) % 1;
      if (f.fase < antes || (!f.x && !f.z)) { f.x = (Math.random() * 2 - 1) * d.mx; f.z = (Math.random() * 2 - 1) * d.mz; }
      pos.setXYZ(i, c0.x + f.x, piso + f.fase * SUBIDA, c0.z + f.z);
      const a = Math.sin(Math.PI * f.fase);
      cor.setXYZ(i, c.r * a, c.g * a, c.b * a);
    });
    pos.needsUpdate = true; cor.needsUpdate = true;
    d.faiscas.visible = true;
  }

  setFocus(id) { this.focusId = id; }

  add(id, object3d, { point, anchor, yaw, radius = 1.6, label, side = null } = {}) {
    object3d.updateWorldMatrix(true, true);
    const p = point ? point.clone() : new THREE.Box3().setFromObject(object3d).getCenter(new THREE.Vector3());
    const meshes = [];
    const copies = new Map();
    object3d.traverse(o => {
      if (o.isMesh && o.material && !o.userData.noGlow) {
        if (!copies.has(o.material)) copies.set(o.material, o.material.clone());
        o.material = copies.get(o.material);
        rimOf(o.material);
        o.userData.baseEmissive = o.material.emissive ? o.material.emissive.clone() : null;
        o.userData.baseEmissiveI = o.material.emissiveIntensity ?? 1;
        meshes.push(o);
      }
    });
    const target = {
      id, object3d, point: p, radius, label, side,
      anchor: anchor ? anchor.clone() : null, yaw: yaw ?? null,
      meshes, glowing: false, state: {},
    };
    const size = new THREE.Box3().setFromObject(object3d).getSize(new THREE.Vector3());
    if (meshes.length && Math.max(size.x, size.y, size.z) < 0.2) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: COR_DESTAQUE, transparent: true, opacity: 0, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.renderOrder = 999; halo.userData.noGlow = true;
      halo.scale.setScalar(0.32 / (object3d.getWorldScale(new THREE.Vector3()).x || 1));
      object3d.add(halo);
      target.halo = halo;
    }
    object3d.userData.targetId = id;
    this.map.set(id, target);
    return target;
  }

  get(id) { return this.map.get(id); }
  ids() { return [...this.map.keys()]; }

  remove(id) {
    const t = this.map.get(id);
    if (!t) return;
    if (t.halo) t.halo.material.opacity = 0;
    for (const o of t.meshes) if (o.material.rim) { o.material.rim.tint.value = 0; o.material.rim.power.value = 0; }
    if (this.focusId === id) this.focusId = null;
    if (this.vezId === id) { this.vezId = null; this.apagarDestaque(); }
    this.map.delete(id);
  }

  refresh(id) {
    const t = this.map.get(id);
    if (!t || !t.follow) return;
    t.follow.getWorldPosition(t.point);
  }

  setGlow(id, mode) {
    this.vezId = mode === 'current' ? id : null;
    for (const t of this.map.values()) {
      const m = t.id === id ? mode : null;
      if (t.glowing === m) continue;
      t.glowing = m;
      for (const o of t.meshes) {
        if (!o.material.emissive) continue;
        if (!m) { o.material.emissive.copy(o.userData.baseEmissive); o.material.emissiveIntensity = o.userData.baseEmissiveI; }
      }
    }
  }

  update(dt, camera) {
    this.t += dt;
    const wave = 0.5 + 0.5 * Math.sin(this.t * 5);
    for (const t of this.map.values()) {
      const mode = t.glowing === 'current' ? 'current' : t.id === this.focusId ? 'focus' : null;
      if (!mode && !t.lit) continue;
      t.lit = !!mode;
      if (t.halo) {
        t.halo.material.opacity = mode === 'current' ? this.forca(0.4 + 0.5 * wave) : 0;
        if (mode === 'current' && camera) {
          centroAceso(t);
          const o = meio.clone();
          const frente = camera.getWorldPosition(new THREE.Vector3()).sub(o).normalize();
          t.halo.position.copy(t.halo.parent.worldToLocal(o.addScaledVector(frente, 0.1)));
        }
      }
      for (const o of t.meshes) {
        if (!o.material.emissive) continue;
        const rim = rimOf(o.material);
        if (mode === 'current') {
          rim.color.value.set(COR_DESTAQUE); rim.tint.value = 0.45 + (this.semBrilho ? 0.55 : 0.45) * wave; rim.power.value = 1.2;
        } else if (mode === 'focus') {
          rim.color.value.setRGB(0.8, 0.9, 1); rim.tint.value = 0.07; rim.power.value = 0.9;
        } else {
          rim.tint.value = 0; rim.power.value = 0;
        }
      }
    }
    if (camera) this.moverDestaque(dt, camera);
  }
}
