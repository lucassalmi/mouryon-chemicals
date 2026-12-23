import { TOQUE } from '../textos.js';
import { isTouchDevice } from '../engine/device.js';

const CARRIERS = { GASOLINA: 'Combustra Distribuidora', GLP: 'Gasliq', AMONIA: 'Frigogás' };
const carrierOf = t => (t.wrong ? CARRIERS[t.code] || 'Frigogás' : 'Quimitek Transportes Químicos');

const LOGO = `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="18" fill="#0d4f9c"/>
  <g fill="none" stroke="#fff"><path d="M24,82 V40 A13,13 0 0 1 50,40 V58 M50,40 A13,13 0 0 1 76,40 V82" stroke-width="11" stroke-linejoin="round"/>
  <path d="M15,85 H33 M67,85 H85" stroke-width="6" stroke-linecap="round"/><path d="M44,61 H56" stroke-width="5" stroke-linecap="round"/></g>
  <path d="M50,67 C53,72 56,75 56,79 a6 6 0 0 1 -12,0 C44,75 47,72 50,67 Z" fill="#fff"/></svg>`;

const field = (label, value, cls = '') => `<div class="nf-f ${cls}"><span>${label}</span><b>${value}</b></div>`;

export function invoiceHtml(t) {
  const number = String(1000 + (t.onu % 9000)).padStart(6, '0');
  const key = Array.from({ length: 11 }, (_, i) => String((t.onu * (i + 7) * 37) % 10000).padStart(4, '0')).join(' ');
  return `
    <header class="nf-head">
      <div class="nf-brand">${LOGO}<div><span>Emitente · Transportadora</span><b>${carrierOf(t)}</b></div></div>
      <div class="nf-title"><b>NOTA FISCAL</b><span>Ficha de emergência</span></div>
      <div class="nf-num"><span>Nº</span><b>${number}</b><small>Série 1 · Saída</small></div>
    </header>
    <div class="nf-key"><span>Chave de acesso</span><code>${key}</code></div>
    <h4>Destinatário</h4>
    <div class="nf-row">${field('Razão social', 'Mouryon Chemicals', 'w3')}${field('Destino', 'Baia 02')}${field('Data de emissão', new Date().toLocaleDateString('pt-BR'))}</div>
    <h4>Produto transportado</h4>
    <div class="nf-row">${field('Descrição do produto', t.nome, 'w3 nf-strong')}${field('Quantidade', '30.000 kg')}</div>
    <div class="nf-row">${field('Nº de risco', t.risco, 'nf-strong')}${field('Nº ONU', t.onu, 'nf-strong')}${field('Lacres', `MQ-${4100 + (t.onu % 97)} · MQ-${4200 + (t.onu % 89)}`, 'w3 nf-strong')}</div>
    <h4>Recebimento</h4>
    <div class="nf-row">${field('Data de recebimento', '&nbsp;')}${field('Identificação e assinatura do recebedor', '&nbsp;', 'w3')}</div>
    <footer>${isTouchDevice() ? `<button type="button" class="nf-fechar">${TOQUE.fecharNota}</button>` : 'Aperte <kbd>E</kbd> para fechar'}</footer>`;
}
