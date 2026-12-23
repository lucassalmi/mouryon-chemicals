import * as THREE from 'three';

const KNUCKLE_Y = 0.805, RADIUS = 0.03, MAX = 3.6;

export function addGripShape(geo) {
  const g = geo.clone();
  const pos = g.attributes.position, fist = pos.clone();
  const mid = {};
  for (const side of [1, -1]) {
    let a = Infinity, b = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (Math.sign(pos.getX(i)) !== side || Math.abs(pos.getY(i) - KNUCKLE_Y) > 0.02 || pos.getZ(i) > 0.09) continue;
      a = Math.min(a, pos.getX(i)); b = Math.max(b, pos.getX(i));
    }
    mid[side] = (a + b) / 2;
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), side = Math.sign(x) || 1;
    const t = KNUCKLE_Y - y;
    if (t <= 0 || (z > 0.095 && y > 0.74)) continue;
    const e = side * (x - mid[side]), a = Math.min(t / RADIUS, MAX), rest = Math.max(0, t - RADIUS * MAX);
    const cx = mid[side] - side * RADIUS, r = RADIUS + e;
    fist.setXYZ(i,
      cx + side * (r * Math.cos(a) - rest * Math.sin(a)),
      KNUCKLE_Y - r * Math.sin(a) - rest * Math.cos(a),
      z);
  }
  const closed = g.clone(); closed.setAttribute('position', fist); closed.computeVertexNormals();
  g.morphAttributes.position = [fist];
  g.morphAttributes.normal = [closed.attributes.normal];
  return g;
}

const basis = (d, n) => {
  const y = d.clone().normalize(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
};

export function createHandTurner(hand, fingers, palm, side) {
  const inv = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
  const local = basis(fingers.clone().applyQuaternion(inv), palm.clone().applyQuaternion(inv)).invert();
  return (root, weight = 1, bar = 'v') => {
    const rq = root.getWorldQuaternion(new THREE.Quaternion());
    const h = typeof bar === 'number' ? bar : bar === 'h' ? 1 : 0;
    const de = basis(new THREE.Vector3(0, 0.35, 1).applyQuaternion(rq), new THREE.Vector3(-side, 0, 0).applyQuaternion(rq));
    const want = de.slerp(basis(new THREE.Vector3(0, 0, 1).applyQuaternion(rq), new THREE.Vector3(0, -1, 0).applyQuaternion(rq)), h).multiply(local);
    const now = hand.getWorldQuaternion(new THREE.Quaternion()).slerp(want, weight);
    hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(now));
    hand.updateWorldMatrix(false, true);
  };
}

export function createFingerCurl(chains, hand, fingers, palm) {
  const axisLocal = fingers.clone().cross(palm).normalize().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()).invert());
  const bones = chains.flat().filter(Boolean), saved = bones.map(b => b.quaternion.clone());
  let closed = false;
  return {
    open() { if (closed) bones.forEach((b, i) => b.quaternion.copy(saved[i])); closed = false; },
    curl(weight = 1) {
      bones.forEach((b, i) => saved[i].copy(b.quaternion));
      closed = true;
      const axis = axisLocal.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
      for (const b of bones) {
        const q = new THREE.Quaternion().setFromAxisAngle(axis, 1.15 * weight).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
        b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
        b.updateWorldMatrix(false, true);
      }
    },
  };
}
