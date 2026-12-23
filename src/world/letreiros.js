import * as THREE from 'three';
import { logo } from '../ui/board.js';
import { drawWordmark } from '../ui/brand.js';

const NOITE = '#0b1d33', NOITE2 = '#12325a', CLARO = '#3a8ae6', GELO = '#cfe4ff';
export const EMBLEMA = { vestiario: 0, laboratorio: 1, guarita: 2, almoxarifado: 3, controle: 4, processo: 5 };

function screw(x, cx, cy, r) {
  x.fillStyle = '#c9d3dc'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#47535f'; x.lineWidth = r * 0.35; x.beginPath(); x.moveTo(cx - r * 0.6, cy - r * 0.6); x.lineTo(cx + r * 0.6, cy + r * 0.6); x.stroke();
}

function fit(x, text, max, size, font) {
  let s = size;
  do { x.font = font(s); s -= 2; } while (x.measureText(text).width > max && s > 10);
}

function base(w, h, stripe, frame) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  const f = Math.max(8, Math.min(w, h) * 0.05);
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, NOITE2); g.addColorStop(1, NOITE);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const luz = x.createRadialGradient(w * 0.75, 0, 10, w * 0.75, 0, w * 0.7);
  luz.addColorStop(0, 'rgba(58,138,230,.38)'); luz.addColorStop(1, 'rgba(58,138,230,0)');
  x.fillStyle = luz; x.fillRect(0, 0, w, h);
  if (stripe) { x.fillStyle = stripe; x.fillRect(f, h - f - h * 0.05, w - 2 * f, h * 0.05); }
  x.strokeStyle = 'rgba(207,228,255,.35)'; x.lineWidth = 2; x.strokeRect(f + 4, f + 4, w - 2 * f - 8, h - 2 * f - 8);
  if (frame) {
    x.strokeStyle = '#2a333d'; x.lineWidth = f; x.strokeRect(f / 2, f / 2, w - f, h - f);
    for (const px of [f / 2, w - f / 2]) for (const py of [f / 2, h - f / 2]) screw(x, px, py, f * 0.32);
  }
  return { c, x, f };
}

function texture(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

export function boardTexture(title, sub, { w = 1024, h = 256, emblem = null, stripe = CLARO, frame = false, brand = false } = {}) {
  const { c, x, f } = base(w, h, null, frame);
  const side = h - 2 * f - h * 0.16;
  const mark = Math.min(side * 0.62, w * 0.16);
  let px = f + h * 0.1;
  if (!brand) { logo(x, px, (h - mark) / 2 - h * 0.02, mark); px += mark + h * 0.1; }
  let end = w - f - h * 0.1;
  if (emblem !== null) { end -= side; end -= h * 0.1; }
  const max = end - px;
  x.textAlign = 'left'; x.textBaseline = 'middle';
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
  x.fillStyle = '#fff';
  if (brand) {
    const capH = Math.min(h * (sub ? 0.3 : 0.4), max / 4.4);
    drawWordmark(x, px, sub ? h * 0.5 : h * 0.62, capH, '#fff');
  } else fit(x, title, max, h * (sub ? 0.34 : 0.44), s => `${s}px Anton, RobotoV, sans-serif`);
  if (!brand) x.fillText(title, px, sub ? h * 0.40 : h * 0.49, max);
  if (sub) {
    x.fillStyle = GELO;
    fit(x, sub, max, h * 0.16, s => `600 ${s}px RobotoV, sans-serif`);
    x.fillText(sub, px, h * 0.70, max);
  }
  return texture(c);
}

export function tankTexture(label, sub, stripe) {
  const { c, x, f } = base(1024, 420, stripe, true);
  logo(x, f + 28, f + 28, 100);
  x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.textAlign = 'right';
  x.font = '160px Anton, RobotoV, sans-serif'; x.fillText(label, 960, 145);
  x.textAlign = 'center'; x.fillStyle = GELO;
  fit(x, sub, 940 - 2 * f, 56, s => `700 ${s}px RobotoV, sans-serif`);
  x.fillText(sub, 512, 295);
  return texture(c);
}

export function panelTexture(title, left, right) {
  const { c, x, f } = base(1024, 256, CLARO, true);
  logo(x, f + 22, f + 18, 84);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  x.font = '76px Anton, RobotoV, sans-serif'; x.fillText(title, 540, 76);
  x.fillStyle = GELO; x.font = '800 62px RobotoV, sans-serif';
  x.fillText(left, 270, 172); x.fillText(right, 754, 172);
  return texture(c);
}

export function emailTexture() {
  const W = 1024, H = 603, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const F = (w, s) => `${w} ${s}px RobotoV, Roboto, sans-serif`;
  const box = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1.5; x.stroke(); } };
  const txt = (t, px, py, font, color, align = 'left', max) => { x.font = font; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(t, px, py, max); };
  const tag = (t, px, py, color) => { x.font = F(700, 11); const w = x.measureText(t).width + 14; box(px, py, w, 19, 4, color + '33', color); txt(t, px + 7, py + 10, F(700, 11), color); return w; };
  const TXT = '#e6eef6', DIM = '#8fa6bb', LINE = '#1f3a54', BLUE = '#2f7fe0', ORG = '#f0a030', RED = '#e0523d';
  x.fillStyle = '#0a1520'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#0e2033'; x.fillRect(0, 0, W, 62); x.fillStyle = LINE; x.fillRect(0, 62, W, 2);
  logo(x, 14, 9, 44);
  drawWordmark(x, 68, 40, 20, '#fff');
  txt('CORREIO OPERACIONAL', 68, 50, F(600, 10), DIM);
  box(330, 14, 300, 34, 8, '#0a1a2a', LINE); txt('Buscar mensagens, ordens, produtos...', 346, 31, F(500, 13), DIM);
  box(742, 14, 150, 34, 8, '#12304d', '#2c5b8a'); txt('Sup. Affonso', 756, 31, F(600, 13), TXT);
  txt('03 DEZ 2026', 1008, 22, F(700, 13), TXT, 'right'); x.fillStyle = '#3fd07a'; x.beginPath(); x.arc(930, 42, 4, 0, 7); x.fill(); txt('Conectado', 1008, 42, F(500, 12), '#7fd8a4', 'right');
  x.fillStyle = '#0c1a2a'; x.fillRect(0, 64, 196, H - 64);
  box(14, 78, 168, 36, 8, BLUE); txt('+  NOVA MENSAGEM', 98, 96, F(700, 13), '#fff', 'center');
  const menu = [['Caixa de Entrada', '8', BLUE, true], ['Ordens de Descarga', '3', ORG], ['Alertas ONU / Produtos', '1', RED], ['Relatórios de Inspeção'], ['Registro de Incidentes'], ['Enviados'], ['Rascunhos']];
  menu.forEach(([n, b, col, on], i) => {
    const y = 130 + i * 40;
    if (on) { box(6, y - 4, 184, 36, 6, '#16324f'); x.fillStyle = BLUE; x.fillRect(0, y - 4, 4, 36); }
    box(18, y + 6, 14, 14, 3, null, on ? '#cfe4ff' : DIM);
    txt(n, 42, y + 13, F(on ? 700 : 500, 13), on ? '#fff' : TXT, 'left', b ? 120 : 148);
    if (b) { box(150, y + 3, 28, 20, 10, col); txt(b, 164, y + 13, F(700, 12), '#0a1520', 'center'); }
  });
  x.fillStyle = LINE; x.fillRect(14, 424, 168, 1);
  txt('ONLINE AGORA', 18, 444, F(700, 10), DIM);
  ['Planejamento Mouryon', 'Op. Carlos (Tanques)', 'Téc. Segurança Amanda', 'Portaria Sul'].forEach((n, i) => { x.fillStyle = '#3fd07a'; x.beginPath(); x.arc(24, 468 + i * 26, 4, 0, 7); x.fill(); txt(n, 36, 468 + i * 26, F(500, 12), TXT, 'left', 150); });
  x.fillStyle = '#0d1d2e'; x.fillRect(196, 64, 306, H - 64); x.fillStyle = LINE; x.fillRect(501, 64, 2, H - 64);
  ['Todas', 'Não lidas', 'Urgentes', 'Ordens'].forEach((t, i) => txt(t, 214 + [0, 58, 140, 214][i], 84, F(i ? 500 : 700, 13), i ? DIM : '#fff'));
  x.fillStyle = BLUE; x.fillRect(210, 97, 44, 2); x.fillStyle = LINE; x.fillRect(196, 100, 306, 1);
  const mails = [
    ['Planejamento Mouryon', '10:45', '[URGENTE] Descarga Ácido Sulfúrico 1830', 'ONU 1830', RED, true],
    ['Eng. Química Sofia', '09:12', 'Verificação de EPI — troca de filtros', 'EPI', BLUE],
    ['Sistema de Automação', 'Ontem', 'Alerta de nível: Tanque 04 em 82%', 'ALERTA', ORG],
    ['Portaria de Entrada', 'Ontem', 'Chegada do bitrem — placa ABC-4D21', 'ONU 1824', RED],
    ['CIPA / Segurança', '02 Dez', 'Checklist NR-20 antes do acoplamento', null],
    ['Logística Central', '01 Dez', 'Cronograma de descarga — semana 49', null],
  ];
  mails.forEach(([from, when, subj, t, col, sel], i) => {
    const y = 104 + i * 80;
    if (sel) { box(200, y, 298, 76, 0, '#16324f'); x.fillStyle = BLUE; x.fillRect(200, y, 4, 76); }
    x.fillStyle = BLUE; x.beginPath(); x.arc(216, y + 18, 4, 0, 7); x.fill();
    txt(from, 228, y + 18, F(700, 13), '#fff', 'left', 180); txt(when, 488, y + 18, F(500, 11), DIM, 'right');
    txt(subj, 228, y + 40, F(500, 12), TXT, 'left', 262);
    if (t) tag(t, 228, y + 52, col);
    x.fillStyle = LINE; x.fillRect(200, y + 78, 298, 1);
  });
  x.fillStyle = '#0a1520'; x.fillRect(503, 64, W - 503, H - 64);
  txt('[URGENTE] Descarga Ácido Sulfúrico 1830 — Baia 02', 524, 92, F(800, 18), '#fff', 'left', 480);
  tag('ORDEM DE SERVIÇO', 524, 108, BLUE); tag('ONU 1830', 650, 108, ORG);
  x.fillStyle = LINE; x.fillRect(524, 140, 480, 1);
  txt('De: Planejamento de Descarga', 524, 160, F(700, 13), '#fff'); txt('Hoje, 10:45', 1004, 160, F(500, 12), DIM, 'right');
  txt('para supervisao.guarita@mouryon.com.br', 524, 178, F(500, 11), DIM);
  const body = ['Supervisor,', '', 'O caminhão-tanque já está posicionado para a descarga de', 'Ácido Sulfúrico (ONU 1830) na Baia 02.', '', 'INSTRUÇÕES CRÍTICAS DE SEGURANÇA:',
    '1. Usem o EPI completo (macacão, botas, luvas e protetor facial).', '2. Façam o aterramento do veículo antes de abrir a válvula.', '3. Conferam a linha até o tanque TQ-01 antes do engate.', '4. Mantenham o kit de contenção de vazamentos a postos.', '', 'Confirmem o recebimento e iniciem o checklist de engate.'];
  body.forEach((l, i) => txt(l, 524, 212 + i * 22, F(i === 5 ? 800 : 500, 13), i === 5 ? ORG : TXT, 'left', 480));
  box(524, 492, 150, 34, 8, BLUE); txt('▶  Iniciar Operação', 599, 509, F(700, 12), '#fff', 'center');
  box(684, 492, 100, 34, 8, null, '#2c5b8a'); txt('Responder', 734, 509, F(600, 12), TXT, 'center');
  box(794, 492, 110, 34, 8, null, '#2c5b8a'); txt('Encaminhar', 849, 509, F(600, 12), TXT, 'center');
  box(524, 540, 480, 44, 8, '#0e2033', LINE); txt('Status do TQ-01: disponível (35% da capacidade)', 540, 562, F(600, 12), '#b9d4ec');
  return texture(c);
}
