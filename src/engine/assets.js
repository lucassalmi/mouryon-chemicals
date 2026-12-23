import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { boardTexture } from '../world/letreiros.js';

const BASE = new URL('../../assets/', import.meta.url).href;

async function loadBinary(name) {
  const packed = typeof window !== 'undefined' && window.MORUYON_PACKED;
  const res = await fetch(BASE + name + (packed ? '.b64.txt' : ''));
  if (!res.ok) throw new Error(`não carregou ${name}: ${res.status}`);
  if (!packed) return res.arrayBuffer();
  const bin = atob((await res.text()).trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

function parseGltf(loader, buffer) {
  const cib = globalThis.createImageBitmap;
  globalThis.createImageBitmap = undefined;
  const marcar = g => { g.scene.traverse(o => { for (const m of [].concat(o.material || [])) m.userData.glb = true; }); return g; };
  try { return loader.parseAsync(buffer, BASE).then(marcar); } finally { globalThis.createImageBitmap = cib; }
}

function vestirBau(g) {
  const adesivo = boardTexture('Mouryon', 'Expedição', { w: 1024, h: 292, brand: true });
  adesivo.flipY = false;
  g.scene.traverse(o => { if (o.material?.name === 'Bau_Adesivo') { o.material.map = adesivo; } });
  return g;
}

function hdrTexture(buffer) {
  const d = new RGBELoader().parse(buffer);
  const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false; t.flipY = true;
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.needsUpdate = true;
  return t;
}

export function loadAssets(onProgress = () => {}) {
  const parts = {};
  const gltf = new GLTFLoader();
  const tex = new THREE.TextureLoader();
  let done = 0;
  const jobs = [
    loadBinary('worker.glb').then(b => parseGltf(gltf, b)).then(g => (parts.workerGltf = g)),
    loadBinary('hazmat_rigged.glb').then(b => parseGltf(gltf, b)).then(g => (parts.hazmatGltf = g)),
    loadBinary('hazmat_props.glb').then(b => parseGltf(gltf, b)).then(g => (parts.hazmatProps = g)),
    loadBinary('hazmat_anims.glb').then(b => parseGltf(gltf, b)).then(g => (parts.hazmatAnims = g)),
    loadBinary('casual.glb').then(b => parseGltf(gltf, b)).then(g => (parts.casualGltf = g)),
    loadBinary('cris.glb').then(b => parseGltf(gltf, b)).then(g => (parts.crisGltf = g)),
    loadBinary('fuel_semi.glb').then(b => parseGltf(gltf, b)).then(g => (parts.fuelSemiGltf = g)),
    loadBinary('bus.glb').then(b => parseGltf(gltf, b)).then(g => (parts.busGltf = g)),
    loadBinary('forklift.glb').then(b => parseGltf(gltf, b)).then(g => (parts.forkliftGltf = g)),
    loadBinary('bau.glb').then(b => parseGltf(gltf, b)).then(g => (parts.bauGltf = vestirBau(g))),
    loadBinary('sky_2k.hdr').then(b => (parts.sky = hdrTexture(b))),
    tex.loadAsync(BASE + 'tank_quimitek.jpg').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; parts.tankQuimitek = t; }),
    tex.loadAsync(BASE + 'tex4_clean.jpg').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; parts.tex4Clean = t; }),
    tex.loadAsync(BASE + 'biohazard.png').then(t => { t.colorSpace = THREE.SRGBColorSpace; parts.biohazard = t; }),
    fetch(BASE + 'music/gains.json').then(r => r.json()).then(j => (parts.musicGains = j)),
  ].map(p => p.then(() => onProgress(++done / 15)));
  return Promise.all(jobs).then(() => { onProgress(1); return parts; });
}

export const MUSIC_URLS = {
  'never_give_up.mp3': BASE + 'music/never_give_up.mp3',
  'dont_count_on_me.mp3': BASE + 'music/dont_count_on_me.mp3',
};
