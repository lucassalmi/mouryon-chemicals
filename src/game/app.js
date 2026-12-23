import { prepareOffice } from './officeScene.js';
import { playCarona } from './caronaScene.js';
import { prepareCarona } from './caronaScene.js';
import { createFlow } from './flow.js';
import { createMusic } from '../engine/music.js';
import { capturePortrait, captureColleague } from './portrait.js';
import { renderBoard, BOARD_FONT } from '../ui/board.js';
import { portrait as facePortrait } from '../actors/npcs.js';
import * as screens from '../ui/screens.js';
import { reportRows } from '../logic/report.js';
import { loadBest, saveBest } from '../logic/best.js';
import * as T from '../logic/text.js';
import { safariDoIPhone } from '../engine/device.js';
import { TOQUE } from '../textos.js';

const store = () => { try { return window.localStorage; } catch { return null; } };
const prefs = {
  get(k, d) { try { const v = store()?.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { store()?.setItem(k, JSON.stringify(v)); } catch {} },
};

export function aplicarNivel(ctx, q) {
  const size = ctx.gfx.setQuality(q);
  document.documentElement.dataset.quality = q;
  const sun = ctx.env?.sun;
  if (sun?.shadow) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  ctx.world.targets.setSemBrilho(q === 'baixa');
  return ctx.world.detail?.apply(q);
}

export function createApp(ctx) {
  const music = createMusic({ gains: ctx.assets.musicGains || {}, volume: prefs.get('moruyon.vol.music', 0.7), getCtx: () => ctx.audio?.ctx });
  ctx.music = music;
  const app = { music, name: prefs.get('moruyon.name', '') };
  const raiz = document.documentElement;
  const temBarra = safariDoIPhone(navigator.userAgent) && !raiz.requestFullscreen && !raiz.webkitRequestFullscreen;
  let dicaVista = prefs.get('moruyon.dica.barra', false);
  if (temBarra) raiz.style.setProperty('--acao-base', '76px');

  const setVolume = (kind, v) => {
    if (kind === 'music') { music.setVolume(v); prefs.set('moruyon.vol.music', v); } else { ctx.audio?.setVolume?.(v); prefs.set('moruyon.vol.sfx', v); }
    for (const id of kind === 'music' ? ['vol-music', 'vol-music-p'] : ['vol-sfx', 'vol-sfx-p']) { const el = document.getElementById(id); if (el && +el.value !== v) el.value = v; }
  };
  for (const [id, kind] of [['vol-music', 'music'], ['vol-music-p', 'music'], ['vol-sfx', 'sfx'], ['vol-sfx-p', 'sfx']]) {
    const el = document.getElementById(id);
    if (el) { el.value = kind === 'music' ? music.volume : prefs.get('moruyon.vol.sfx', 0.9); el.oninput = e => setVolume(kind, +e.target.value); }
  }
  ctx.audio?.setVolume?.(prefs.get('moruyon.vol.sfx', 0.9));

  const setSens = v => {
    prefs.set('moruyon.sens.cam', v); ctx.rig.sensMul = v;
    for (const id of ['sens-cam', 'sens-cam-p']) { const el = document.getElementById(id); if (+el.value !== v) el.value = v; }
  };
  for (const id of ['sens-cam', 'sens-cam-p']) document.getElementById(id).oninput = e => setSens(+e.target.value);
  setSens(prefs.get('moruyon.sens.cam', 1));

  ctx.world.targets.setSemBrilho(ctx.gfx.quality === 'baixa');
  app.setQuality = q => {
    const auto = q === 'auto';
    if (auto === ctx.gfx.auto && (auto || q === ctx.gfx.quality)) return;
    prefs.set('moruyon.quality', q);
    ctx.gfx.setAuto(auto);
    if (!auto) aplicarNivel(ctx, q);
    else if (ctx.nivelAuto) ctx.escolherAuto();
    else requestAnimationFrame(() => setTimeout(() => ctx.gfx.auto && ctx.escolherAuto()));
  };

  app.menu = async () => {
    screens.hideAll();
    ctx.playing = false; ctx.freeCamera = false; ctx.cine = null;
    ctx.audio?.stopAll?.();
    music.start();
    const dica = temBarra && !dicaVista ? TOQUE.ocultarBarra : null;
    const res = await screens.showMenu({
      best: loadBest(store()), quality: ctx.gfx.auto ? 'auto' : ctx.gfx.quality, name: app.name, dica,
      onQuality: q => app.setQuality(q), onVolume: setVolume, onQuit: () => music.stop(1.5),
    });
    if (dica) { dicaVista = true; prefs.set('moruyon.dica.barra', true); }
    app.name = res.name; prefs.set('moruyon.name', res.name);
    app.setQuality(res.quality);
    app.menuTrack = music.cur;
    return app.startGame({ name: res.name, tutorial: true, intro: true });
  };

  app.startGame = async ({ name, tutorial = false, intro = true, fastArrive = false, truck, clockIn } = {}) => {
    ctx.freeCamera = false;
    ctx.input.clearPressed();
    const flow = createFlow(ctx, { name, truck });
    flow.onFinished = s => app.endings(flow, s);
    flow.onMenu = () => app.backToMenu();
    await flow.start({ tutorial, intro, fastArrive, clockIn });
    return flow;
  };

  app.backToMenu = () => {
    ctx.flow?.dispose();
    ctx.flow = null;
    return app.menu();
  };

  app.endings = async (flow, s) => {
    await Promise.all([flow.wait(4.5), flow.endLine]);
    if (flow.disposed) return;
    const score = s.score(), gold = s.finalTier() === 'gold';
    const photo = gold ? capturePortrait(ctx) : captureColleague(ctx);
    saveBest(store(), score);
    await flow.fade(true, 0.7);
    flow.hud.show(false); flow.hud.hideSub();
    ctx.audio?.stopAll?.(); flow.engineOn = false;
    ctx.playing = false;
    try { ctx.input.releaseLock(); } catch {}
    music.start(app.menuTrack);
    document.getElementById('fade').classList.remove('on');
    const escritorio = prepareOffice(ctx, { gold, name: flow.name });
    await screens.showReport({ rows: reportRows(s), score, deaths: s.deaths, lost: s.points.reduce((x, p) => x + (p || 0), 0) - score, name: flow.name });
    const sala = await escritorio;
    if (flow.disposed) return sala.liberar();
    await sala.tocar(flow);
    const fill = text => T.fill(text, { nome: flow.name, score });
    const two = n => String(n).padStart(2, '0');
    const board = {
      month: new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), score: 100, portrait: photo, gold,
    };
    if (gold) {
      const secs = Math.round(flow.workTime);
      Object.assign(board, { name: flow.name, quote: T.QUADRO.elogio,
        rows: [[T.QUADRO.tempo, `${two(Math.floor(secs / 60))}:${two(secs % 60)}`]] });
    } else {
      await screens.showBoss({ line: fill(T.FINAL.gancho), face: facePortrait('valdemar', 'angry') });
      await screens.showNote({ title: T.FINAL.suspensaoTitulo, text: fill(T.DIRECTOR_NOTE), scoreLine: fill(T.SCORE_LINE), stamp: true });
      Object.assign(board, { name: T.FINAL.colega, role: T.QUADRO.cargoColega, quote: T.QUADRO.elogioColega, rows: [[T.QUADRO.tempo, T.QUADRO.tempoColega]] });
    }
    await document.fonts.load(BOARD_FONT).catch(() => {});
    await screens.showBoard(renderBoard(board));
    if (gold) {
      const carta = screens.showNote({ title: T.FINAL.promocaoTitulo, text: fill(T.FINAL.promocao) });
      const carona = prepareCarona(ctx, { name: flow.name });
      await carta;
      if (flow.disposed) return (await carona).liberar();
      await playCarona(ctx, flow, { name: flow.name });
      if (flow.disposed) return;
    }
    await screens.showCredits({ citacao: gold });
    return app.backToMenu();
  };
  return app;
}
