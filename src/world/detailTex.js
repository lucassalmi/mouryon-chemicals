import * as THREE from 'three';
import { MAT } from './materials.js';
import { rimOf } from './targets.js';

export const DETAIL = {
  escala: { concreto: 2.0, metal: 1.5, chapa: 1.0, sujeira: 14.0, prop: 1.5 },
  forca: { concreto: 0.6, metal: 0.6, chapa: 0.7, sujeira: 0.25, chao: 0.25, prop: 0.3 },
  metalMin: 0.5,
  canalProp: [0, 0, 0, 1],
  excecoes: [],
  ondas: ['chao', 'paredes', 'metal'],
};

const NADA = 0, SUJEIRA = 1, METAL = 2, CHAPA = 3, GERAL = 4, PROP = 5;
const baseCompile = THREE.Material.prototype.onBeforeCompile;
const comTextura = m => m === MAT.concrete || m === MAT.concreteWall || m === MAT.cobble;

export function modeOf(m) {
  if (!m.isMeshStandardMaterial || m.transparent || m.emissive.getHex() || m.userData.glb || m.userData.detalhe === 'nao' || (m.onBeforeCompile !== baseCompile && !m.rim)) return NADA;
  if (comTextura(m)) return SUJEIRA;
  if (m.map && m.userData.detalhe !== 'tinta') return NADA;
  if (m.userData.detalhe === 'chapa') return CHAPA;
  if (m.userData.detalhe === 'prop') return PROP;
  if (m.metalness >= DETAIL.metalMin) return METAL;
  return m.vertexColors || m.map ? SUJEIRA : GERAL;
}

const ondaDe = (m, mode) => mode === METAL || mode === PROP ? 'metal'
  : mode === GERAL || (mode === SUJEIRA && (m === MAT.concrete || m === MAT.cobble)) ? 'chao' : 'paredes';

export function staticRoots(world) {
  const parques = [world.acidPark, world.westPlant, world.eastPlant, world.phosPlant, world.backPlant];
  return [world.root, world.factory.root, world.distant.group, ...(world.yard ? [world.yard.root] : []),
    ...parques.flatMap(p => p ? [p.layers.base, p.layers.detalhe] : [])];
}

const modoDe = (m, usada) => {
  const mode = modeOf(m);
  return usada && (mode === SUJEIRA || mode === GERAL) && !comTextura(m) ? PROP : mode;
};

export function eachStaticMesh(world, fn) {
  const skip = world.detailSkip || new Set();
  const walk = o => {
    if (skip.has(o)) return;
    if (o.isMesh && !o.isSkinnedMesh && !Array.isArray(o.material)) fn(o);
    o.children.forEach(walk);
  };
  staticRoots(world).forEach(walk);
}

const VERT_DECL = 'varying vec3 vDetPos;\nvarying vec3 vDetN;\n';
const VERT = `
  vec4 detW = vec4(transformed, 1.0);
  vec3 detN = objectNormal;
  #ifdef USE_INSTANCING
    detW = instanceMatrix * detW;
    detN = mat3(instanceMatrix) * detN;
  #endif
  vDetPos = (modelMatrix * detW).xyz;
  vDetN = mat3(modelMatrix) * detN;`;

function fragment(mode, triplanar) {
  let s = `
  if (any(lessThan(vDetPos, uForaMin)) || any(greaterThan(vDetPos, uForaMax))) {
    vec3 detNn = normalize(vDetN), detA = abs(detNn);
    vec2 detP = detA.y >= detA.x && detA.y >= detA.z ? vDetPos.xz : (detA.x >= detA.z ? vDetPos.zy : vDetPos.xy);`;
  if (mode === GERAL) s += `
    float detUp = smoothstep(0.6, 0.9, detNn.y);
    diffuseColor.rgb *= mix(1.0, texture2D(uDet, vDetPos.xz / uEsc.x).r * 2.0, uForca.x * detUp);`;
  if (mode === METAL || mode === CHAPA || mode === PROP) s += triplanar ? `
    vec3 detB = pow(detA, vec3(4.0)); detB /= detB.x + detB.y + detB.z;
    float detD = dot(texture2D(uDet, vDetPos.zy / uEscM), uCanal) * detB.x
      + dot(texture2D(uDet, vDetPos.xz / uEscM), uCanal) * detB.y
      + dot(texture2D(uDet, vDetPos.xy / uEscM), uCanal) * detB.z;
    diffuseColor.rgb *= mix(1.0, detD * 2.0, uForcaM);` : `
    diffuseColor.rgb *= mix(1.0, dot(texture2D(uDet, detP / uEscM), uCanal) * 2.0, uForcaM);`;
  return s + `
    diffuseColor.rgb *= mix(1.0, texture2D(uDet, detP / uEsc.w).a * 2.0, uForca.w);
    diffuseColor.rgb *= mix(1.0 - uChao, 1.0, smoothstep(0.0, 1.2, vDetPos.y));
  }`;
}

const { escala: E, forca: F } = DETAIL;
const uniforms = {
  uDet: { value: null },
  uEsc: { value: new THREE.Vector4(E.concreto, 0, 0, E.sujeira) },
  uForca: { value: new THREE.Vector4(F.concreto, 0, 0, F.sujeira) },
  uChao: { value: F.chao },
  uForaMin: { value: new THREE.Vector3(1, 1, 1) },
  uForaMax: { value: new THREE.Vector3(-1, -1, -1) },
};

const proprios = mode => mode === CHAPA
  ? { uCanal: { value: new THREE.Vector4(0, 0, 1, 0) }, uEscM: { value: E.chapa }, uForcaM: { value: F.chapa } }
  : { uCanal: { value: new THREE.Vector4(...(mode === PROP ? DETAIL.canalProp : [0, 1, 0, 0])) }, uEscM: { value: mode === PROP ? E.prop : E.metal }, uForcaM: { value: mode === PROP ? F.prop : F.metal } };

const chave = (mode, q) => 'det' + (mode === CHAPA || mode === PROP ? METAL : mode) + q;

function inject(sh, mode, q) {
  Object.assign(sh.uniforms, uniforms, proprios(mode));
  sh.vertexShader = VERT_DECL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT);
  sh.fragmentShader = VERT_DECL + 'uniform sampler2D uDet;\nuniform vec4 uEsc;\nuniform vec4 uForca;\nuniform float uChao;\nuniform vec3 uForaMin;\nuniform vec3 uForaMax;\nuniform vec4 uCanal;\nuniform float uEscM;\nuniform float uForcaM;\n'
    + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>' + fragment(mode, q === 'alta'));
}

function detailCopy(orig, mode, q) {
  const m = orig.clone();
  m.userData.det = mode;
  m.onBeforeCompile = sh => inject(sh, mode, q);
  m.customProgramCacheKey = () => chave(mode, q);
  return m;
}

function detailOnRim(m, mode, q) {
  const { onBeforeCompile: antes, customProgramCacheKey: chaveAntes } = m;
  m.userData.det = mode;
  m.onBeforeCompile = (sh, r) => { antes.call(m, sh, r); inject(sh, mode, q); };
  m.customProgramCacheKey = () => 'alvo-rim|' + chave(mode, q);
  m.dispose();
  return () => { delete m.userData.det; m.onBeforeCompile = antes; m.customProgramCacheKey = chaveAntes; m.dispose(); };
}

const BASE = new URL('../../assets/tex/', import.meta.url).href;
async function loadAtlas(q) {
  const t = await new THREE.TextureLoader().loadAsync(BASE + (q === 'alta' ? 'detalhe_1024.png' : 'detalhe_512.png'));
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.premultiplyAlpha = false;
  t.anisotropy = q === 'alta' ? 4 : 2;
  return t;
}

export function createDetail(world) {
  let swapped = [], copies = new Map(), wanted = null, desfazer = [];
  function clear() {
    for (const [mesh, orig] of swapped) { mesh.material = orig; delete mesh.userData.semDetalhe; }
    for (const m of copies.values()) m.dispose();
    for (const f of desfazer) f();
    swapped = []; copies = new Map(); desfazer = [];
    uniforms.uDet.value?.dispose(); uniforms.uDet.value = null;
  }
  async function apply(q) {
    wanted = q;
    clear();
    if (q === 'baixa') return;
    let atlas;
    try { atlas = await loadAtlas(q); } catch (err) { console.warn('Texturas de detalhe indisponíveis.', err); return; }
    if (wanted !== q) { atlas.dispose(); return; }
    clear();
    uniforms.uDet.value = atlas;
    const fora = world.eastPlant?.semDetalhe;
    if (fora) { uniforms.uForaMin.value.copy(fora.min); uniforms.uForaMax.value.copy(fora.max); }
    const usadas = new Set();
    for (const o of world.detailKeep || []) o.traverse(c => usadas.add(c));
    for (const t of world.targets?.map.values() || []) for (const o of t.meshes) { usadas.add(o); if (!Array.isArray(o.material)) rimOf(o.material); }
    eachStaticMesh(world, mesh => {
      const orig = mesh.material;
      let mode = modoDe(orig, usadas.has(mesh));
      if (mode && DETAIL.excecoes.includes(mesh.name)) mode = SUJEIRA;
      if (!mode || !DETAIL.ondas.includes(ondaDe(orig, mode))) return;
      if (orig.rim) {
        if (!orig.userData.det) desfazer.push(detailOnRim(orig, mode, q));
        return;
      }
      const key = orig.uuid + mode;
      if (!copies.has(key)) copies.set(key, detailCopy(orig, mode, q));
      mesh.userData.semDetalhe = orig;
      mesh.material = copies.get(key);
      swapped.push([mesh, orig]);
    });
  }
  return { apply };
}
