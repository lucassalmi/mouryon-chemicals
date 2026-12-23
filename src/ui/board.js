import { QUADRO } from '../textos.js';
import { drawWordmark } from './brand.js';

const W = 900, H = 1200;
const AZUL = '#0d4f9c', CLARO = '#3a8ae6', TINTA = '#15202b', PAPEL = '#f4f6f7', OURO = '#f3c33c';
export const BOARD_FONT = '900 condensed 40px RobotoV';

export function logo(x, px, py, s) {
  x.save();
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(px, py, s, s, s * 0.12); x.fill();
  x.translate(px, py); x.scale(s / 100, s / 100);
  x.strokeStyle = AZUL; x.lineJoin = 'round';
  x.lineWidth = 11; x.stroke(new Path2D('M24,82 V40 A13,13 0 0 1 50,40 V58 M50,40 A13,13 0 0 1 76,40 V82'));
  x.lineCap = 'round'; x.lineWidth = 6; x.stroke(new Path2D('M15,85 H33 M67,85 H85'));
  x.lineWidth = 5; x.stroke(new Path2D('M44,61 H56'));
  x.fillStyle = AZUL; x.fill(new Path2D('M50,67 C53,72 56,75 56,79 a6 6 0 0 1 -12,0 C44,75 47,72 50,67 Z'));
  x.restore();
}

function screw(x, cx, cy) {
  x.fillStyle = '#c9d3dc'; x.beginPath(); x.arc(cx, cy, 9, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#5c6873'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 5, cy - 5); x.lineTo(cx + 5, cy + 5); x.stroke();
}

function seal(x, cx, cy, r) {
  x.save();
  x.fillStyle = '#b8860b';
  for (const s of [-1, 1]) {
    x.save(); x.translate(cx + s * r * 0.35, cy + r * 0.55); x.rotate(s * 0.25);
    x.beginPath(); x.moveTo(-r * 0.2, 0); x.lineTo(r * 0.2, 0); x.lineTo(r * 0.2, r * 0.9); x.lineTo(0, r * 0.7); x.lineTo(-r * 0.2, r * 0.9); x.fill(); x.restore();
  }
  x.beginPath();
  for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2, rr = i % 2 ? r * 0.9 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath();
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, OURO); g.addColorStop(1, '#a8740c');
  x.fillStyle = g; x.fill();
  x.fillStyle = '#4a3203'; x.textAlign = 'center';
  x.font = `800 condensed ${r * 0.24}px RobotoV`; x.fillText(QUADRO.selo1, cx, cy - r * 0.18); x.fillText(QUADRO.selo2, cx, cy + r * 0.1);
  x.font = `600 ${r * 0.34}px RobotoV`; x.fillText('★', cx, cy + r * 0.5);
  x.restore();
}

function crest(x, left, top) {
  const B = QUADRO.brasao;
  x.save();
  x.translate(left, top);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const path = pts => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
  const fill = (pts, color, stroke, width = 2) => { path(pts); x.fillStyle = color; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = width; x.stroke(); } };
  const silver = x.createLinearGradient(0, 0, 0, 318);
  silver.addColorStop(0, '#eef3f8'); silver.addColorStop(0.5, '#b9c8d8'); silver.addColorStop(1, '#8ea2b8');
  for (const s of [-1, 1]) {
    const at = a => [140 + s * Math.cos(a) * 124, 164 + Math.sin(a) * 136];
    x.strokeStyle = '#5f7fa6'; x.lineWidth = 2.5; x.beginPath();
    for (let i = 0; i <= 24; i++) { const [a, b] = at(1.28 - (i / 24) * 2.2); if (i) x.lineTo(a, b); else x.moveTo(a, b); }
    x.stroke();
    for (let i = 0; i < 12; i++) {
      const a = 1.2 - i * 0.19, [px, py] = at(a), [qx, qy] = at(a - 0.05), dir = Math.atan2(qy - py, qx - px);
      for (const k of [-1, 1]) {
        x.save(); x.translate(px, py); x.rotate(dir + k * 0.62);
        x.fillStyle = k * s > 0 ? '#8aa6c8' : '#5f7fa6'; x.beginPath(); x.ellipse(9, 0, 10, 3.8, 0, 0, Math.PI * 2); x.fill(); x.restore();
      }
    }
  }
  fill([[140, 16], [238, 48], [232, 232], [140, 304], [48, 232], [42, 48]], silver, '#2c4566', 2);
  fill([[140, 26], [228, 55], [222, 227], [140, 291], [58, 227], [52, 55]], '#1f6b45');
  fill([[140, 38], [216, 63], [211, 221], [140, 277], [69, 221], [64, 63]], '#14335f', '#c3d1e0', 2);
  fill([[118, 2], [162, 2], [162, 28], [140, 42], [118, 28]], '#14335f', '#c3d1e0', 2.5);
  const star = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6 : 15; star.push([140 + Math.cos(a) * r, 20 + Math.sin(a) * r]); }
  fill(star, '#f4f7fa', '#8ea2b8', 1);
  fill([[38, 46], [242, 46], [232, 59], [242, 72], [38, 72], [48, 59]], silver, '#2c4566', 1.5);
  x.fillStyle = '#14335f';
  x.font = '700 15px Georgia, serif'; x.fillText(B.empresa, 140, 60, 180);
  x.fillStyle = '#c3d1e0'; x.font = '600 13px RobotoV'; x.fillText('★ ★ ★ ★ ★', 140, 84);
  for (const s of [-1, 1]) fill([[140 + s * 118, 104], [140 + s * 140, 104], [140 + s * 129, 123], [140 + s * 140, 142], [140 + s * 118, 142]], '#0d2548', '#c3d1e0', 1.5);
  fill([[12, 94], [268, 94], [268, 132], [12, 132]], '#163a6e', '#c3d1e0', 2.5);
  x.fillStyle = '#fff';
  x.font = '700 24px Georgia, serif'; x.fillText(B.cargo, 140, 114, 244);
  fill([[42, 136], [238, 136], [230, 147], [238, 158], [42, 158], [50, 147]], silver, '#2c4566', 1.5);
  x.fillStyle = '#14335f';
  x.font = '800 condensed 14px RobotoV'; x.fillText(B.motivo, 140, 148, 176);
  x.beginPath(); x.arc(140, 206, 42, 0, Math.PI * 2); x.fillStyle = '#0d2548'; x.fill(); x.strokeStyle = '#c3d1e0'; x.lineWidth = 3; x.stroke();
  x.beginPath(); x.arc(140, 206, 36, 0, Math.PI * 2); x.lineWidth = 1; x.stroke();
  x.fillStyle = '#eef3f8';
  fill([[115, 218], [115, 198], [125, 204], [125, 198], [135, 204], [135, 218]], '#eef3f8');
  x.fillRect(138, 186, 7, 32);
  for (const [a, b, r] of [[147, 180, 4], [154, 177, 5], [162, 179, 3.5]]) { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); }
  x.beginPath(); x.roundRect(148, 203, 24, 14, 7); x.fill(); x.fillRect(152, 217, 3, 5); x.fillRect(165, 217, 3, 5);
  x.fillStyle = '#0d4f9c'; x.fill(new Path2D('M160,205 C162,208 164,210 164,212 a4,4 0 0 1 -8,0 C156,210 158,208 160,205 Z'));
  x.fillStyle = '#eef3f8'; x.fillRect(110, 222, 62, 2);
  fill([[158, 186], [168, 189], [167, 197], [162, 201], [157, 197], [156, 189]], '#2f9a62', '#eef3f8', 1.2);
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(159, 193); x.lineTo(161.5, 196); x.lineTo(165.5, 190); x.stroke();
  for (const s of [-1, 1]) fill([[140 + s * 80, 252], [140 + s * 118, 246], [140 + s * 106, 260], [140 + s * 116, 274], [140 + s * 80, 270]], '#0d2548', '#c3d1e0', 1.5);
  fill([[46, 250], [234, 250], [234, 276], [46, 276]], '#163a6e', '#c3d1e0', 2);
  x.fillStyle = '#fff';
  x.font = '700 15px Georgia, serif'; x.fillText(B.lema, 140, 264, 176);
  x.fillStyle = '#c3d1e0'; x.font = '600 11px RobotoV'; x.fillText('★ ★ ★', 140, 290);
  x.restore();
}

function fit(x, text, width, start, maxLines, font) {
  for (let s = start; ; s -= 1) {
    x.font = font(s);
    const lines = []; let l = '';
    for (const word of text.split(' ')) { const t = l ? `${l} ${word}` : word; if (x.measureText(t).width > width && l) { lines.push(l); l = word; } else l = t; }
    lines.push(l);
    if ((lines.length <= maxLines && lines.every(v => x.measureText(v).width <= width)) || s <= 16) return { s, lines };
  }
}

export function renderBoard({ name, portrait, month, score, rows, quote, gold = false, role = QUADRO.cargo }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.dataset.gold = gold ? '1' : '0'; c.dataset.name = name;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `Quadro ${QUADRO.titulo}: ${name}`);
  const x = c.getContext('2d');
  x.fillStyle = '#0a2f5e'; x.fillRect(0, 0, W, H);
  [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]].forEach(([a, b]) => screw(x, a, b));
  x.fillStyle = PAPEL; x.fillRect(52, 52, W - 104, H - 104);
  x.fillStyle = AZUL; x.fillRect(52, 52, W - 104, 232);
  drawWordmark(x, 92, 124, 50, '#fff');
  x.fillStyle = '#fff'; x.font = '500 15px RobotoV'; x.letterSpacing = '6px'; x.fillText('CHEMICALS', 96, 152); x.letterSpacing = '0px';
  x.textAlign = 'right'; x.font = '500 19px RobotoV'; x.fillStyle = '#cfe4fa'; x.fillText(QUADRO.local, W - 88, 124); x.textAlign = 'left';
  const title = fit(x, QUADRO.titulo, 724, 66, 1, s => `800 condensed ${s}px RobotoV`);
  x.fillStyle = '#fff'; x.fillText(title.lines[0], 88, 226);
  x.fillStyle = '#9fd0ff'; x.font = '700 condensed 28px RobotoV'; x.fillText(`${QUADRO.doMes}  ·  ${month.toUpperCase()}`, 90, 262);
  const px = 88, py = 320, ps = 440;
  x.fillStyle = CLARO; x.fillRect(px + 14, py + 14, ps, ps);
  x.fillStyle = '#fff'; x.fillRect(px - 8, py - 8, ps + 16, ps + 16);
  if (portrait) x.drawImage(portrait, px, py, ps, ps);
  else { x.fillStyle = '#9aa7b2'; x.fillRect(px, py, ps, ps); }
  const cx = 570, cw = W - 88 - cx;
  x.fillStyle = '#56626c'; x.font = '700 18px RobotoV'; x.fillText(QUADRO.pontuacao, cx, 338);
  x.fillStyle = AZUL; x.font = '900 condensed 96px RobotoV'; x.fillText(String(score), cx, 420);
  const sw = x.measureText(String(score)).width;
  x.fillStyle = '#56626c'; x.font = '700 condensed 34px RobotoV'; x.fillText('/100', cx + sw + 8, 420);
  if (!gold) seal(x, cx + 72, 506, 66);
  let y = gold ? 462 : 636;
  for (const [label, value] of rows) {
    x.fillStyle = '#56626c'; x.font = '700 18px RobotoV'; x.fillText(label.toUpperCase(), cx, y);
    const r = fit(x, value, cw, 34, 2, s => `800 condensed ${s}px RobotoV`);
    x.fillStyle = TINTA; r.lines.forEach((l, i) => x.fillText(l, cx, y + 32 + i * (r.s + 4)));
    y += 36 + r.lines.length * (r.s + 4);
  }
  if (gold) crest(x, 558, 502);
  const big = fit(x, name.toUpperCase(), 724, 92, 1, s => `900 condensed ${s}px RobotoV`);
  x.fillStyle = TINTA; x.fillText(big.lines[0], 88, 882);
  x.fillStyle = CLARO; x.fillRect(88, 902, 130, 8);
  x.fillStyle = '#33414d'; x.font = '700 26px RobotoV'; x.fillText(role, 88, 940);
  const q = fit(x, quote, 696, 27, 3, s => `italic 400 ${s}px RobotoV`);
  x.fillStyle = CLARO; x.fillRect(88, 960, 7, q.lines.length * 36);
  x.fillStyle = TINTA; q.lines.forEach((l, i) => x.fillText(l, 112, 986 + i * 36));
  x.fillStyle = AZUL; x.fillRect(52, 1078, W - 104, 70);
  x.fillStyle = '#cfe4fa'; x.font = '500 19px RobotoV'; x.fillText(QUADRO.lema, 88, 1120);
  x.textAlign = 'right'; x.fillStyle = '#fff'; x.font = 'italic 600 25px RobotoV'; x.fillText(QUADRO.assinatura, W - 88, 1111);
  x.font = '500 14px RobotoV'; x.fillStyle = '#9fd0ff'; x.fillText(QUADRO.assinaturaCargo, W - 88, 1134);
  x.textAlign = 'left';
  return c;
}
