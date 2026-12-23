import * as THREE from 'three';
import { mesh, box, cyl, pipePath } from './props.js';
import { MAT } from './materials.js';

const RB = 0.28, H = 0.12;
const RF = 0.45 * RB, RS = 0.52 * RB;
const RT = 0.54 * RB;
const PX = RT + 0.035, PY = H + 0.02;
export const TAMPA_ABERTA = -1.75;

const torno = (pts, mat, seg, opt) => mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat, opt);

export function montarTampa({ detalhado = false } = {}) {
  const seg = detalhado ? 40 : 20;
  const miudo = { cast: false };
  const base = new THREE.Group();

  base.add(torno([[RB, 0], [RB, H - 0.01], [RB - 0.003, H - 0.003], [RB - 0.01, H], [RS, H], [RS, H - 0.012], [RF, H - 0.012]], MAT.inox, seg));
  const parede = new THREE.LatheGeometry([new THREE.Vector2(RF, H - 0.012), new THREE.Vector2(RF * 0.96, H - 0.04), new THREE.Vector2(RF * 0.96, H - 0.09)], seg);
  const cores = [], topo = new THREE.Color('#22262a'), meio = new THREE.Color('#07080a'), preto = new THREE.Color('#000000');
  for (let i = 0; i < parede.attributes.position.count; i++) {
    const y = parede.attributes.position.getY(i);
    const c = y > H - 0.02 ? topo : y > H - 0.05 ? meio : preto;
    cores.push(c.r, c.g, c.b);
  }
  parede.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  base.add(mesh(parede, new THREE.MeshBasicMaterial({ vertexColors: true }), { cast: false, receive: false }));
  base.add(mesh(new THREE.CircleGeometry(RF * 0.96, seg).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000' }), { y: H - 0.09, cast: false, receive: false }));

  for (const z of [-0.036, 0.036]) {
    base.add(box(0.05, 0.035, 0.012, MAT.inox, { x: PX + 0.004, y: H + 0.016, z, ...miudo }));
    base.add(cyl(0.008, 0.008, 0.008, MAT.galvanized, { x: PX + 0.016, y: H + 0.01, z: z * 1.25, rx: Math.PI / 2, ...miudo }, 6));
  }
  base.add(cyl(0.008, 0.008, 0.104, MAT.galvanized, { x: PX, y: PY, rx: Math.PI / 2, ...miudo }, 12));
  base.add(cyl(0.015, 0.015, 0.014, MAT.galvanized, { x: PX, y: PY, z: 0.055, rx: Math.PI / 2, ...miudo }, 6));

  const boca = new THREE.Object3D(); boca.position.set(0, H, 0); base.add(boca);

  const pivo = new THREE.Group(); pivo.position.set(PX, PY, 0); base.add(pivo);
  const casco = new THREE.Group(); casco.position.set(-PX, -PY, 0); pivo.add(casco);
  casco.add(torno([[0, 0], [RT - 0.003, 0], [RT, 0.003], [RT, 0.019], [RT - 0.008, 0.025], [0.102, 0.025], [0.09, 0.033], [0, 0.033]], MAT.inox, seg, { y: H }));
  casco.add(box(0.07, 0.012, 0.07, MAT.inox, { y: H + 0.039, ...miudo }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) casco.add(cyl(0.007, 0.007, 0.008, MAT.galvanized, { x: sx * 0.025, y: H + 0.049, z: sz * 0.025, ...miudo }, 6));
  for (const z of [-0.02, 0.02]) {
    casco.add(pipePath([new THREE.Vector3(PX, PY, z), new THREE.Vector3(PX - 0.018, H + 0.042, z), new THREE.Vector3(RT - 0.05, H + 0.03, z)], 0.007, MAT.inox, { bend: 0.015, radial: 8 }));
    casco.add(cyl(0.013, 0.013, 0.014, MAT.inox, { x: PX, y: PY, z, rx: Math.PI / 2, ...miudo }, 16));
  }

  const valvula = new THREE.Group(); valvula.position.set(-PX, H + 0.045 - PY, 0); pivo.add(valvula);
  valvula.add(cyl(0.02, 0.024, 0.03, MAT.inox, { y: 0.015 }, 24));
  valvula.add(cyl(0.017, 0.017, 0.014, MAT.inox, { y: 0.037, ...miudo }, 8));
  valvula.add(cyl(0.006, 0.006, 0.05, MAT.galvanized, { y: 0.06, ...miudo }, 12));
  const wheel = new THREE.Group(); wheel.position.y = 0.072; valvula.add(wheel);
  wheel.add(mesh(new THREE.TorusGeometry(0.062, 0.0075, 10, 8), MAT.fireRed, { rx: Math.PI / 2 }));
  for (let i = 0; i < 3; i++) wheel.add(cyl(0.0042, 0.0042, 0.124, MAT.fireRed, { rz: Math.PI / 2, ry: (i * Math.PI) / 3, ...miudo }, 8));
  wheel.add(cyl(0.013, 0.013, 0.012, MAT.fireRed, { ...miudo }, 16));
  wheel.add(cyl(0.009, 0.009, 0.01, MAT.galvanized, { y: 0.011, ...miudo }, 6));

  return { group: base, comp: { pivo, casco, boca, ABERTA: TAMPA_ABERTA }, vent: { group: valvula, parts: { wheel } } };
}
