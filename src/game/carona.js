import { readTime } from '../ui/reading.js';
import { FINAL } from '../textos.js';

export const FOV_BASE = 45;
export const PALCO = { op: [-0.55, 0, 1.6], crisDe: [2.85, 0, 3.6], crisAte: [0.55, 0, 1.6] };
export const VEL = 1.2, VIRA = 0.4, GAGUEJO = 0.9;
export const SOMBRA = { left: -3, right: 5, top: 3, bottom: -3 };

export function fovFor(aspect) {
  if (aspect >= 16 / 9) return FOV_BASE;
  return 2 * Math.atan(Math.tan(FOV_BASE * Math.PI / 360) * (16 / 9) / aspect) * 180 / Math.PI;
}

export function distClose(H, aspect) {
  return Math.max(H, 0.8 * H / aspect) / (2 * Math.tan(FOV_BASE * Math.PI / 360));
}

export function tempos() {
  const [[x0, , z0], [x1, , z1]] = [PALCO.crisDe, PALCO.crisAte], [l1, l2] = FINAL.carona;
  const REVELA = 0.2, ANDA = 0.3;
  const CHEGA = ANDA + Math.hypot(x1 - x0, z1 - z0) / VEL + VIRA;
  const FALA2 = CHEGA + readTime(l1);
  const RESPOSTA = FALA2 + readTime(l2);
  const CHEIA = RESPOSTA + GAGUEJO;
  const FIM = CHEIA + readTime(FINAL.caronaResposta);
  return { REVELA, ANDA, CHEGA, FALA2, RESPOSTA, CHEIA, FIM };
}
