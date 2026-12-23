import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as P from './props.js';
import { MAT } from './materials.js';

const junta = caixas => mergeGeometries(caixas.map(([w, h, d, x, z]) => new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z)));

export function perfilI(comp, { b, d, tf, tw }, mat) {
  return P.mesh(junta([[b, comp, tf, 0, (d - tf) / 2], [b, comp, tf, 0, -(d - tf) / 2], [tw, comp, d - 2 * tf, 0, 0]]), mat);
}

export function cantoneira(comp, aba, esp, mat) {
  return P.mesh(junta([[aba, comp, esp, 0, -(aba - esp) / 2], [esp, comp, aba - esp, -(aba - esp) / 2, esp / 2]]), mat);
}

export function eletrocalha(comp) {
  const lados = [-0.144, 0.144].map(z => new THREE.BoxGeometry(comp, 0.08, 0.012).translate(0, -0.04, z));
  const n = Math.floor(comp / 0.3), travessas = Array.from({ length: n + 1 }, (_, i) => new THREE.BoxGeometry(0.03, 0.012, 0.29).translate((i - n / 2) * 0.3, -0.068, 0));
  return P.mesh(mergeGeometries([...lados, ...travessas]), MAT.galvanized);
}

export function luminariaRedonda(luz) {
  const g = new THREE.Group();
  g.add(P.cyl(0.05, 0.12, 0.08, MAT.darkSteel, { y: -0.04 }, 16), P.mesh(new THREE.SphereGeometry(0.09, 12, 8), luz, { y: -0.1, cast: false }));
  return g;
}

export function luminariaCalha(luz) {
  const g = new THREE.Group();
  g.add(P.box(1.2, 0.08, 0.18, MAT.darkSteel, { y: -0.04 }), P.box(1.1, 0.02, 0.14, luz, { y: -0.09, cast: false }));
  return g;
}

export function caixaPassagem() {
  const g = new THREE.Group();
  g.add(P.box(0.25, 0.3, 0.105, MAT.steelGrey, { z: 0.0525 }), P.box(0.23, 0.28, 0.01, MAT.steelGrey, { z: 0.11 }));
  for (const x of [-0.095, 0.095]) for (const y of [-0.12, 0.12]) g.add(P.cyl(0.008, 0.008, 0.008, MAT.darkSteel, { x, y, z: 0.119, rx: Math.PI / 2, cast: false }, 8));
  return g;
}

export const tampo = (r, h, mat) => P.lathe(Array.from({ length: 7 }, (_, i) => [i === 6 ? 0 : r * Math.cos((i / 6) * Math.PI / 2), h * Math.sin((i / 6) * Math.PI / 2)]), mat, 28);

export function bocal(r, alt, mat) {
  const g = new THREE.Group(), flange = P.flangeBolted(r, { axis: 'y' });
  flange.position.y = alt;
  g.add(P.cyl(r, r, alt, mat, { y: alt / 2 }, 16), flange);
  return g;
}

export function suporteH(alt) {
  const g = new THREE.Group();
  for (const z of [-0.15, 0.15]) g.add(P.box(0.06, alt + 0.08, 0.06, MAT.darkSteel, { y: (alt + 0.08) / 2, z }));
  g.add(P.box(0.06, 0.06, 0.36, MAT.darkSteel, { y: alt - 0.03 }));
  return g;
}

export function respiroCogumelo() {
  const g = new THREE.Group();
  g.add(P.cyl(0.06, 0.06, 0.52, MAT.galvanized, { y: 0.26 }, 12), P.cyl(0.05, 0.22, 0.1, MAT.galvanized, { y: 0.55 }, 20), P.cyl(0.11, 0.11, 0.02, MAT.darkSteel, { y: 0.01 }, 12));
  return g;
}

export function caixaPedestal() {
  const g = new THREE.Group();
  g.add(P.box(0.3, 0.015, 0.22, MAT.darkSteel, { y: 0.0075 }), P.box(0.08, 0.8, 0.08, MAT.darkSteel, { y: 0.4 }));
  g.add(P.box(0.5, 0.6, 0.25, MAT.steelGrey, { y: 1.1 }), P.box(0.44, 0.54, 0.012, MAT.steelGrey, { y: 1.1, z: 0.131 }), P.box(0.03, 0.1, 0.02, MAT.darkSteel, { x: 0.17, y: 1.1, z: 0.147 }));
  return g;
}

export function armarioEletrico(mat, placa) {
  const g = new THREE.Group();
  g.add(P.box(0.8, 1.9, 0.4, mat, { y: 0.95 }), P.box(0.012, 1.7, 0.006, MAT.darkSteel, { y: 0.95, z: 0.203 }), P.box(0.03, 0.16, 0.025, MAT.darkSteel, { x: 0.07, y: 1.05, z: 0.212 }));
  const sinal = P.makeSign(placa, 0.4, 0.12); sinal.position.set(0, 1.68, 0.213); g.add(sinal);
  return g;
}

export function cavalete(alt) {
  const g = new THREE.Group();
  g.add(P.box(0.24, 0.02, 0.24, MAT.darkSteel, { y: 0.01 }), P.box(0.07, alt - 0.04, 0.07, MAT.darkSteel, { y: (alt - 0.04) / 2 }), P.box(0.14, 0.02, 0.1, MAT.darkSteel, { y: alt - 0.05 }));
  return g;
}
