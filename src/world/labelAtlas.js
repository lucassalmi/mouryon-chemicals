import * as THREE from 'three';

const LADO = 2048, MARGEM = 8, CELULA = 20;
const AZUL = '#0d4f9c', TINTA = '#14181c', PAPEL = '#e9ecee';

const PRODUTOS = {
  h2so4: { nome: 'ÁCIDO SULFÚRICO 98%', onu: '1830', cor: '#e8701c' },
  hcl: { nome: 'ÁCIDO CLORÍDRICO 33%', onu: '1789', cor: '#2f6fb6' },
  soda: { nome: 'SODA CÁUSTICA 50%', onu: '1824', cor: '#c41e24' },
  hipoclorito: { nome: 'HIPOCLORITO DE SÓDIO 12%', onu: '1791', cor: '#2f7d4f' },
};

function texto(c, t, x, y, px, { cor = TINTA, max, peso = 700, fonte = 'RobotoV', alinhar = 'center' } = {}) {
  c.fillStyle = cor; c.textAlign = alinhar; c.textBaseline = 'middle';
  c.font = `${peso} ${px}px ${fonte}, sans-serif`;
  c.fillText(t, x, y, max);
}
function fundo(c, w, h, cor, borda = TINTA) {
  c.fillStyle = cor; c.fillRect(0, 0, w, h);
  c.strokeStyle = borda; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
}
function losango(c, cx, cy, r) {
  const caminho = () => { c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.closePath(); };
  caminho(); c.fillStyle = '#fff'; c.fill();
  c.save(); caminho(); c.clip(); c.fillStyle = TINTA; c.fillRect(cx - r, cy, r * 2, r); c.restore();
  caminho(); c.strokeStyle = TINTA; c.lineWidth = r * 0.07; c.stroke();
  texto(c, '8', cx, cy + r * 0.5, r * 0.5, { cor: '#fff', fonte: 'Anton', peso: 400 });
  c.save(); c.translate(cx, cy); c.scale(r / 100, r / 100); c.fillStyle = TINTA;
  for (const lado of [-1, 1]) {
    c.save(); c.translate(lado * 22, -62); c.rotate(-lado * 0.9);
    c.beginPath(); c.roundRect(-6, -17, 12, 34, [2, 2, 6, 6]); c.fill(); c.restore();
    for (const [dx, dy] of [[12, -48], [15, -37], [18, -27]]) { c.beginPath(); c.arc(lado * dx, dy, 3.2, 0, Math.PI * 2); c.fill(); }
  }
  c.fillRect(-48, -20, 38, 9);
  c.beginPath(); c.roundRect(8, -19, 42, 9, 4); c.fill();
  c.fillRect(34, -13, 16, 8);
  c.restore();
}

function rotulos() {
  const lista = [
    ['motor', 384, 256, (c, w, h) => {
      fundo(c, w, h, '#c4ccd2');
      texto(c, 'MOURYON MOTORES', w / 2, 52, 38, { cor: AZUL, fonte: 'Anton', peso: 400, max: w - 40 });
      c.fillStyle = TINTA; c.fillRect(24, 84, w - 48, 4);
      texto(c, '7,5 kW  ·  1750 rpm', w / 2, 128, 34, { max: w - 40 });
      texto(c, '380 V  ·  60 Hz', w / 2, 176, 34, { max: w - 40 });
      texto(c, 'IP55  ·  CLASSE F', w / 2, 222, 28, { peso: 600 });
    }],
    ['inspecao', 256, 128, (c, w, h) => {
      fundo(c, w, h, '#1f9d55', '#fff');
      texto(c, 'INSPECIONADO', w / 2, 46, 34, { cor: '#fff', fonte: 'Anton', peso: 400, max: w - 24 });
      texto(c, '11/2026  ·  MOURYON', w / 2, 90, 20, { cor: '#fff', max: w - 24 });
    }],
    ['extintor', 256, 360, (c, w, h) => {
      fundo(c, w, h, PAPEL);
      c.fillStyle = '#c41e24'; c.fillRect(8, 8, w - 16, 96);
      texto(c, 'EXTINTOR', w / 2, 56, 52, { cor: '#fff', fonte: 'Anton', peso: 400, max: w - 30 });
      texto(c, 'PQS 6 kg', w / 2, 150, 46);
      texto(c, 'CLASSE BC', w / 2, 205, 36);
      ['1. PUXE O PINO', '2. APONTE NA BASE', '3. APERTE O GATILHO'].forEach((t, i) => texto(c, t, w / 2, 258 + i * 34, 20, { peso: 600, max: w - 24 }));
    }],
    ['relogio', 384, 96, (c, w, h) => {
      fundo(c, w, h, AZUL, '#cfe4ff');
      texto(c, 'PONTO ELETRÔNICO', w / 2, h / 2, 40, { cor: '#fff', fonte: 'Anton', peso: 400, max: w - 30 });
    }],
  ];
  for (const [id, p] of Object.entries(PRODUTOS)) {
    lista.push(['tambor_' + id, 320, 320, (c, w, h) => {
      fundo(c, w, h, PAPEL);
      c.fillStyle = p.cor; c.fillRect(8, 8, w - 16, 20);
      losango(c, w / 2, 124, 86);
      texto(c, p.nome, w / 2, 238, 28, { max: w - 24 });
      texto(c, `ONU ${p.onu}  ·  MOURYON`, w / 2, 282, 24, { peso: 600, max: w - 24 });
    }]);
    lista.push(['ibc_' + id, 448, 288, (c, w, h) => {
      fundo(c, w, h, PAPEL);
      c.fillStyle = p.cor; c.fillRect(8, 8, w - 16, 28);
      losango(c, 108, 158, 88);
      const cx = 320;
      const corte = p.nome.lastIndexOf(' ');
      texto(c, p.nome.slice(0, corte), cx, 100, 34, { max: 220 });
      texto(c, p.nome.slice(corte + 1), cx, 146, 38, { fonte: 'Anton', peso: 400 });
      texto(c, `ONU ${p.onu}`, cx, 200, 34);
      texto(c, 'IBC 1000 L  ·  MOURYON', cx, 250, 20, { peso: 600, max: 220 });
    }]);
    lista.push(['linha_' + id, 640, 96, (c, w, h) => {
      c.fillStyle = p.cor; c.fillRect(0, 0, w, h);
      texto(c, p.nome, 24, h / 2, 40, { cor: '#fff', fonte: 'Anton', peso: 400, alinhar: 'left', max: w - 160 });
      c.fillStyle = '#fff'; c.beginPath();
      [[500, 36], [560, 36], [560, 18], [616, 48], [560, 78], [560, 60], [500, 60]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath(); c.fill();
    }]);
  }
  for (let n = 1; n <= 12; n++) {
    const num = String(n).padStart(2, '0');
    lista.push(['armario_' + num, 96, 64, (c, w, h) => {
      fundo(c, w, h, PAPEL);
      texto(c, num, w / 2, h / 2 + 2, 38, { fonte: 'Anton', peso: 400 });
    }]);
  }
  return lista;
}

function desgaste(c, w, h, semente) {
  let s = semente;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const manchas = Math.round((w * h) / 3000);
  for (let i = 0; i < manchas; i++) {
    c.globalAlpha = 0.04 + r() * 0.08;
    c.fillStyle = r() < 0.7 ? '#4a3a28' : '#1d1d1d';
    c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 5, 0, Math.PI * 2); c.fill();
  }
  c.strokeStyle = '#fff'; c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    c.globalAlpha = 0.1 + r() * 0.15;
    const x = r() * w, y = r() * h;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * w * 0.3, y + (r() - 0.5) * h * 0.15); c.stroke();
  }
  c.globalAlpha = 1;
}

let atlas = null;
export function createLabelAtlas() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = LADO;
  const c = canvas.getContext('2d');
  const slots = new Map();
  let x = 0, y = 0, prateleira = 0;
  rotulos().sort((a, b) => b[2] - a[2]).forEach(([id, w, h, desenha], i) => {
    const lw = w + MARGEM * 2, lh = h + MARGEM * 2;
    if (x + lw > LADO) { x = 0; y += prateleira; prateleira = 0; }
    const s = { x: x + MARGEM, y: y + MARGEM, w, h };
    x += lw; prateleira = Math.max(prateleira, lh);
    if (s.y + h > LADO) throw new Error(`etiqueta ${id} não coube no atlas`);
    c.save(); c.translate(s.x, s.y);
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    desenha(c, w, h); desgaste(c, w, h, i + 1);
    c.restore();
    for (const [sx, sy, sw, sh, dx, dy, dw, dh] of [
      [s.x, s.y, w, 1, s.x, s.y - MARGEM, w, MARGEM], [s.x, s.y + h - 1, w, 1, s.x, s.y + h, w, MARGEM],
      [s.x, s.y - MARGEM, 1, lh, s.x - MARGEM, s.y - MARGEM, MARGEM, lh], [s.x + w - 1, s.y - MARGEM, 1, lh, s.x + w, s.y - MARGEM, MARGEM, lh],
    ]) c.drawImage(canvas, sx, sy, sw, sh, dx, dy, dw, dh);
    slots.set(id, s);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const material = new THREE.MeshStandardMaterial({ map: tex, color: '#d4d6d8', roughness: 0.65 });
  material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -2;

  const rect = id => {
    const s = slots.get(id);
    if (!s) throw new Error('etiqueta desconhecida: ' + id);
    return { u0: s.x / LADO, v0: 1 - (s.y + s.h) / LADO, u1: (s.x + s.w) / LADO, v1: 1 - s.y / LADO };
  };
  const plane = (id, w, h, { x = 0, y = 0, z = 0, ry = 0 } = {}) => {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv, { u0, v0, u1, v1 } = rect(id);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = false; m.receiveShadow = true;
    m.userData.lote = `${Math.floor(x / CELULA)}|${Math.floor(z / CELULA)}`;
    return m;
  };
  return (atlas = { material, canvas, ids: [...slots.keys()], rect, plane });
}
