import * as THREE from 'three';
import { MAT } from './materials.js';
import * as P from './props.js';

const Y = 7.49;
const R = 0.1;
const TANQUE = { x: -29, z: 60, r: 10 };
const ROTA = [[-29, 33], [-15.55, 33], [-15.55, -11], [-12.95, -13.6], [-12.95, -16.4], [-14.55, -18]];
const X_SUL = -14.55;
const CALDEIRA = { x: -16.85, y: 1.45, r: 1.0, frente: -42.5, fundo: -47.5 };
const DESVIO = [[X_SUL, -38.2], [CALDEIRA.x - 0.5, -38.2 - (X_SUL - CALDEIRA.x + 0.5)]];
const RACK_Y = 5.7;
const TUBOS = [
  { d: 0.75, fimZ: -36.9, te: { r: 0.135, y: 5.435 } },
  { d: 0.25, fimZ: -36.0, te: { r: 0.115, y: 5.415 } },
  { d: -0.25, fimZ: -43.5 },
  { d: -0.75, fimZ: -45.0 }
];
const SUPORTES = [
  [-15.55, 3, 'x'], [-15.55, -5.5, 'x'], [-12.95, -15, 'x'], [-14.55, -24, 'x'], [-14.55, -30.5, 'x'],
  [-15.35, -39.7, 'x'], [-20, 33, 'z'], [-25, 33, 'z'], [-29, 38.5, 'x'], [-29, 44.5, 'x']
];

export function buildPipeBridge({ add, colBox, pipeMats, steel, darkSteel, galvanized }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  TUBOS.forEach((t, i) => {
    const m = pipeMats[i];
    const x0 = TANQUE.x - t.d, x1 = X_SUL - t.d;
    const casco = TANQUE.z - Math.sqrt(TANQUE.r ** 2 - (x0 - TANQUE.x) ** 2), z0 = casco - 0.35;
    const cauda = t.te ? [[X_SUL, t.fimZ]] : [...DESVIO, [CALDEIRA.x - 0.5, t.fimZ]];
    const meio = P.offsetPath([[TANQUE.x, z0], ...ROTA, ...cauda].map(([x, z]) => V(x, Y, z)), t.d);
    const xf = meio.at(-1).x;
    meio[meio.length - 1] = V(xf, Y, t.fimZ + 0.4);
    add(P.pipePath(meio, R, m, { bend: 1.5 }));

    add(P.cyl(0.13, 0.13, 0.45, steel, { x: x0, y: Y, z: casco - 0.125, rx: Math.PI / 2 }));
    const f0 = P.flangeBolted(R); f0.position.set(x0, Y, z0); add(f0);

    let fimY;
    if (t.te) {
      fimY = t.te.y;
      add(P.cyl(t.te.r, t.te.r, 0.45, m, { x: xf, y: t.te.y, z: t.fimZ, rz: Math.PI / 2 }));
      const f = P.flangeBolted(R, { axis: 'y' }); f.position.set(xf, RACK_Y, t.fimZ); add(f);
    } else {
      const casca = CALDEIRA.y + Math.sqrt(CALDEIRA.r ** 2 - (xf - CALDEIRA.x) ** 2);
      fimY = casca + 0.3;
      add(P.cyl(0.13, 0.13, 0.35, steel, { x: xf, y: casca + 0.125, z: t.fimZ }));
      const f = P.flangeBolted(R, { axis: 'y' }); f.position.set(xf, fimY, t.fimZ); add(f);
    }
    add(P.pipePath([V(xf, Y, t.fimZ + 0.4), V(xf, Y, t.fimZ), V(xf, fimY, t.fimZ)], R, m, { bend: 0.4 }));
  });

  const colisor = (x, z) => { if (z < 34) colBox(x, z, 0.4, 0.4, { h: 7.4, kind: 'estrutura' }); };
  const poste = (x, z) => { add(P.box(0.3, 7.1, 0.3, steel, { x, y: 3.55, z })); colisor(x, z); };
  for (const [x, z, eixo] of SUPORTES) {
    poste(x, z);
    add(P.box(eixo === 'x' ? 2.2 : 0.3, 0.3, eixo === 'x' ? 0.3 : 2.2, steel, { x, y: 7.25, z }));
  }

  buildCaldeira({ add, colBox, steel, darkSteel, galvanized, V });
}

function buildCaldeira({ add, colBox, darkSteel, galvanized, V }) {
  const { x, y, r, frente, fundo } = CALDEIRA;
  const atras = fundo + 0.3, comp = frente - 0.1 - atras;
  add(P.cyl(r, r, comp, galvanized, { x, y, z: atras + comp / 2, rx: Math.PI / 2 }, 32));
  add(P.lathe([[r, 0], [r * 0.92, 0.14], [r * 0.65, 0.24], [r * 0.3, 0.29], [0, 0.3]], galvanized, 32, { x, y, z: atras, rx: -Math.PI / 2 }));
  for (const z of [-43.3, -46.7]) add(P.box(1.6, 0.45, 0.3, darkSteel, { x, y: 0.225, z }));
  for (const z of [-44.2, -45.8]) add(P.mesh(new THREE.TorusGeometry(r + 0.005, 0.02, 6, 32), darkSteel, { x, y, z, cast: false }));
  add(P.cyl(0.95, 0.95, 0.1, darkSteel, { x, y, z: frente - 0.05, rx: Math.PI / 2 }, 32));
  const aro = P.boltRing(12, 0.86, { r: 0.028, h: 0.03, axis: 'z' }); aro.position.set(x, y, frente + 0.01); aro.castShadow = false; add(aro);
  add(P.box(0.6, 0.6, 0.2, darkSteel, { x, y: 1.1, z: frente + 0.1 }));
  add(P.cyl(0.22, 0.22, 0.18, galvanized, { x: x + 0.5, y: 1.0, z: frente + 0.09, rx: Math.PI / 2 }, 20));
  add(P.cyl(0.07, 0.07, 0.2, darkSteel, { x: x + 0.5, y: 1.0, z: frente + 0.1, rx: Math.PI / 2 }, 12));
  const escada = P.makeLadder(2.6, 0.45).group; escada.position.set(x + r + 0.06, 0, -45.9); escada.rotation.y = Math.PI / 2; add(escada);
  add(P.pipePath([V(x, 2.3, -47), V(x, 3.6, -47), V(x, 3.6, -49.1)], 0.3, darkSteel, { bend: 0.5, radial: 16 }));
  const colar = P.flangeBolted(0.3); colar.position.set(x, 3.6, -48.97); add(colar);
  colBox(x, -44.9, 2.2, 5.2, { h: 2.5, kind: 'equipamento' });
}
