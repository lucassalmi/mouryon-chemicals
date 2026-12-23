import { BAU_FRENTE, LIVRE_X, BAIA_Z } from './yardLayout.js';

const meioX = c => Math.abs(Math.sin(c.rot)) * c.hz + Math.abs(Math.cos(c.rot)) * c.hx;
const meioZ = c => Math.abs(Math.cos(c.rot)) * c.hz + Math.abs(Math.sin(c.rot)) * c.hx;

export const minXCaixas = caixas => Math.min(...caixas.map(c => c.cx - meioX(c)));
export const maxZCaixas = caixas => Math.max(...caixas.map(c => c.cz + meioZ(c)));

export function pistaLivre(carreta) {
  if (!carreta) return true;
  const { rota, caixas } = carreta;
  return rota !== 'arrive' && (minXCaixas(caixas) > LIVRE_X || (rota !== 'leave' && maxZCaixas(caixas) < BAIA_Z));
}

export function caixaNaFrente(x, z, yaw, caixas, { frente = BAU_FRENTE, alcance = 6, meia = 1.5 } = {}) {
  const meioAlcance = alcance / 2, d = frente + meioAlcance;
  const janela = { cx: x + Math.sin(yaw) * d, cz: z + Math.cos(yaw) * d, hx: meia, hz: meioAlcance, rot: yaw };
  return caixas.some(c => sobrepoe(janela, c));
}

const eixos = c => [[Math.sin(c.rot), Math.cos(c.rot)], [Math.cos(c.rot), -Math.sin(c.rot)]];
const raio = (c, [ax, az]) => c.hz * Math.abs(ax * Math.sin(c.rot) + az * Math.cos(c.rot)) + c.hx * Math.abs(ax * Math.cos(c.rot) - az * Math.sin(c.rot));
const sobrepoe = (a, b) => [...eixos(a), ...eixos(b)].every(e => Math.abs((b.cx - a.cx) * e[0] + (b.cz - a.cz) * e[1]) < raio(a, e) + raio(b, e));
