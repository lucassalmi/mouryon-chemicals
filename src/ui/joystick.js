export const JOY = {
  DEAD_IN: 0.28, DEAD_OUT: 0.22,
  AXIS_IN: 0.38, AXIS_OUT: 0.30,
  RUN_IN: 0.98, RUN_OUT: 0.90,
};

export const CURSO = 56;

const EIXOS = [['KeyW', 0, -1], ['KeyS', 0, 1], ['KeyA', -1, 0], ['KeyD', 1, 0]];

export function joyKeys(x, y, prev) {
  const len = Math.hypot(x, y), k = Math.min(len, 1), keys = new Set();
  const andando = EIXOS.some(([code]) => prev.has(code));
  if (len <= (andando ? JOY.DEAD_OUT : JOY.DEAD_IN)) return keys;
  for (const [code, sx, sy] of EIXOS) if ((x * sx + y * sy) / k > (prev.has(code) ? JOY.AXIS_OUT : JOY.AXIS_IN)) keys.add(code);
  if (len >= (prev.has('ShiftLeft') ? JOY.RUN_OUT : JOY.RUN_IN)) keys.add('ShiftLeft');
  return keys;
}

export function alcanceEm(x, y, altura) {
  const curso = v => Math.max(12, Math.min(CURSO, v));
  return { dir: CURSO, esq: curso(x), cima: curso(y), baixo: curso(altura - y) };
}

export function joyEixo(dx, dy, alcance) {
  const d = Math.hypot(dx, dy);
  if (!d) return { x: 0, y: 0 };
  const ux = dx / d, uy = dy / d;
  const curso = (u, curto) => CURSO - (CURSO - curto) * Math.min(1, Math.abs(u) / Math.SQRT1_2);
  const m = Math.min(1, Math.hypot(dx / curso(ux, dx < 0 ? alcance.esq : alcance.dir), dy / curso(uy, dy < 0 ? alcance.cima : alcance.baixo)));
  return { x: ux * m, y: uy * m };
}

export const giroPorPx = largura => 2.4 * 915 / largura;
