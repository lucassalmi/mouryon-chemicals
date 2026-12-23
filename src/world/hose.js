import * as THREE from 'three';
import { MAT } from './materials.js';

export const PULSO = { amp: 0.011, passo: 0.7, vel: 1.6, tremor: 0.006, hz: 5, rampa: 0.4 };

let material = null;
export function hoseMaterial() {
  if (material) return material;
  const U = { uForca: { value: 0 }, uFase: { value: 0 }, uTempo: { value: 0 }, uComp: { value: 1 }, uLado: { value: new THREE.Vector3(1, 0, 0) },
    uAmp: { value: PULSO.amp }, uTremor: { value: PULSO.tremor }, uHz: { value: PULSO.hz }, uPasso: { value: PULSO.passo } };
  material = MAT.hoseRubber.clone();
  material.userData.pulso = U;
  material.customProgramCacheKey = () => 'mangote-pulso';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uForca, uFase, uTempo, uComp, uAmp, uTremor, uHz, uPasso;
uniform vec3 uLado;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float uu = uv.x;
float ponta = sin(3.14159265 * uu);
float k = fract(uu * uComp / uPasso - uFase);
float gomo = smoothstep(0.0, 0.25, k) * (1.0 - smoothstep(0.25, 0.6, k));
transformed += objectNormal * (uAmp * uForca * gomo * ponta);
transformed += uLado * (uTremor * uForca * ponta * ponta * sin(6.2831853 * uHz * uTempo));`);
  };
  return material;
}

export function createHose(scene, { radius = 0.045, length = 5.5 } = {}) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), hoseMaterial());
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false;
  scene.add(mesh);
  const fittings = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.5, radius * 1.5, 0.16, 12), MAT.galvanized);
    m.castShadow = true; m.visible = false; scene.add(m); return m;
  });
  let lastA = new THREE.Vector3(1e9), lastB = new THREE.Vector3(1e9);
  const hose = { mesh, sag: 0 };
  let curve = null, forca = 0;
  const U = mesh.material.userData.pulso;
  hose.flow = (on, dt) => {
    if (!(dt > 0)) return;
    forca = THREE.MathUtils.clamp(forca + (on && curve && mesh.visible ? dt : -dt) / PULSO.rampa, 0, 1);
    U.uForca.value = forca;
    U.uFase.value += dt * PULSO.vel / PULSO.passo;
    U.uTempo.value += dt;
  };

  hose.set = (a, b, { dirA, dirB } = {}) => {
    mesh.visible = true;
    if (a.distanceTo(lastA) < 0.02 && b.distanceTo(lastB) < 0.02) return;
    lastA.copy(a); lastB.copy(b);
    const span = a.distanceTo(b);
    const slack = Math.max(0, length - span);
    const floor = 0.08;
    const da = (dirA || new THREE.Vector3(0, -1, 0)).clone().normalize();
    const db = (dirB || new THREE.Vector3(0, -1, 0)).clone().normalize();
    const mid = a.clone().lerp(b, 0.5);
    const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(Math.min(1.2, slack * 0.35));
    const pts = [
      a.clone(),
      a.clone().addScaledVector(da, 0.25),
      new THREE.Vector3(THREE.MathUtils.lerp(a.x, mid.x, 0.4), Math.max(floor, Math.min(a.y, b.y) - 0.4 - slack * 0.3), THREE.MathUtils.lerp(a.z, mid.z, 0.4)).add(side.clone().multiplyScalar(0.6)),
      new THREE.Vector3(mid.x, floor, mid.z).add(side),
      new THREE.Vector3(THREE.MathUtils.lerp(b.x, mid.x, 0.4), Math.max(floor, Math.min(a.y, b.y) - 0.4 - slack * 0.3), THREE.MathUtils.lerp(b.z, mid.z, 0.4)).add(side.clone().multiplyScalar(0.6)),
      b.clone().addScaledVector(db, 0.25),
      b.clone(),
    ];
    for (const p of pts) p.y = Math.max(floor, p.y);
    curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    mesh.geometry.dispose();
    mesh.geometry = new THREE.TubeGeometry(curve, 96, radius, 8, false);
    U.uComp.value = curve.getLength();
    U.uLado.value.set(b.z - a.z, 0, a.x - b.x).normalize();
    hose.sag = Math.max(0, Math.min(a.y, b.y) - pts[3].y);
    fittings[0].position.copy(a); fittings[0].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), da.clone().negate()); fittings[0].visible = true;
    fittings[1].position.copy(b); fittings[1].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), db.clone().negate()); fittings[1].visible = true;
  };
  hose.hide = () => { mesh.visible = false; forca = U.uForca.value = 0; fittings.forEach(f => (f.visible = false)); lastA.set(1e9, 0, 0); };
  hose.dispose = () => { U.uForca.value = 0; scene.remove(mesh); fittings.forEach(f => { scene.remove(f); f.geometry.dispose(); }); mesh.geometry.dispose(); };
  return hose;
}
