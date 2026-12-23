import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const PORTA = Number(process.argv[3]) || Number(process.env.PORT) || 8080;
const RAIZ = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

const SO_ESTE_PC = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
let contadorLog = 0;
function gravarDebugLog(req, res) {
  if (!SO_ESTE_PC.has(req.socket.remoteAddress) || process.argv[2]) return responder(res, 403, 'Proibido');
  const partes = []; let tamanho = 0;
  req.on('data', p => { tamanho += p.length; if (tamanho > 2e6) { res.writeHead(413); res.end(); req.destroy(); } else partes.push(p); });
  req.on('end', () => {
    if (tamanho > 2e6) return;
    const agora = new Date(), p2 = n => String(n).padStart(2, '0');
    const nome = `debug_log_${agora.getFullYear()}${p2(agora.getMonth() + 1)}${p2(agora.getDate())}_${p2(agora.getHours())}${p2(agora.getMinutes())}${p2(agora.getSeconds())}_${++contadorLog}.txt`;
    fs.writeFile(path.join(RAIZ, nome), Buffer.concat(partes), erro => {
      if (erro) return responder(res, 500, 'Não gravou: ' + erro.message);
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(nome);
    });
  });
}

const servidor = http.createServer((req, res) => {
  let rota;
  try { rota = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { return responder(res, 400, 'Endereço inválido'); }
  if (req.method === 'POST' && rota === '/__dev/log') return gravarDebugLog(req, res);
  if (rota.endsWith('/')) rota += 'index.html';
  const arquivo = path.resolve(RAIZ, '.' + rota);

  if (arquivo !== RAIZ && !arquivo.startsWith(RAIZ + path.sep)) return responder(res, 403, 'Proibido');
  if (arquivo.includes(path.sep + '.git' + path.sep)) return responder(res, 403, 'Proibido');

  fs.stat(arquivo, (erro, info) => {
    if (erro || !info.isFile()) return responder(res, 404, 'Não encontrado: ' + rota);

    const cabecalhos = {
      'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
    };

    const faixa = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (faixa) {
      const inicio = faixa[1] ? Number(faixa[1]) : Math.max(0, info.size - Number(faixa[2]));
      const fim = faixa[1] && faixa[2] ? Math.min(Number(faixa[2]), info.size - 1) : info.size - 1;
      if (inicio > fim || inicio >= info.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
        return res.end();
      }
      res.writeHead(206, { ...cabecalhos, 'Content-Range': `bytes ${inicio}-${fim}/${info.size}`, 'Content-Length': fim - inicio + 1 });
      return req.method === 'HEAD' ? res.end() : fs.createReadStream(arquivo, { start: inicio, end: fim }).pipe(res);
    }

    res.writeHead(200, { ...cabecalhos, 'Content-Length': info.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(arquivo).pipe(res);
  });
});

function responder(res, codigo, texto) {
  res.writeHead(codigo, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(texto);
}

function enderecosNaRede() {
  return Object.values(os.networkInterfaces()).flat()
    .filter(i => i && i.family === 'IPv4' && !i.internal)
    .map(i => `http://${i.address}:${PORTA}`);
}

servidor.on('error', erro => {
  if (erro.code === 'EADDRINUSE') console.error(`A porta ${PORTA} já está em uso. Feche o outro servidor ou rode com outra porta: set PORT=8081`);
  else console.error('Erro no servidor:', erro.message);
  process.exit(1);
});

servidor.listen(PORTA, '0.0.0.0', () => {
  console.log('Mouryon Chemicals — servidor local ligado.');
  console.log(`  Pasta:     ${RAIZ}`);
  console.log(`  Neste PC:  http://localhost:${PORTA}`);
  for (const e of enderecosNaRede()) console.log(`  Na rede:   ${e}   (celular no mesmo Wi-Fi)`);
  console.log('Para desligar: Ctrl+C');
});
