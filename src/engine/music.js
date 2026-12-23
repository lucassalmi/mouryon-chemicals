import { MUSIC_URLS } from './assets.js';

export const TRACK_TITLES = {
  'never_give_up.mp3': 'Never Give Up — Nicolai Heidlas',
  'dont_count_on_me.mp3': 'Don’t Count on Me — Melodic in Fusion',
};

export function createMusic({ gains = {}, volume = 0.7, onChange, getCtx } = {}) {
  const names = Object.keys(MUSIC_URLS);
  const els = names.map(n => { const a = new Audio(MUSIC_URLS[n]); a.preload = 'auto'; return a; });
  const m = { on: false, cur: -1, volume, onChange, fadeTimer: null };
  const level = i => Math.max(0, Math.min(1, m.volume * (gains[names[i]] ?? 1)));
  const fixo = (() => { const t = new Audio(); t.volume = 0.5; return t.volume !== 0.5; })() || new URLSearchParams(location.search).has('volfixo');
  const getVol = a => (a._g ? a._g.gain.value : a.volume);
  function setVol(a, v) {
    if (!fixo) { a.volume = v; return; }
    const c = getCtx?.();
    if (!a._g && c) {
      try { const g = c.createGain(); c.createMediaElementSource(a).connect(g); g.connect(c.destination); a._g = g; } catch {}
    }
    if (a._g) a._g.gain.value = v; else a.volume = v;
  }
  const apply = () => els.forEach((a, i) => setVol(a, level(i)));

  const LIBERA = ['touchend', 'click', 'keydown'];
  const presos = new Set(els);
  const libera = () => {
    for (const a of presos) {
      if (!a.paused) { presos.delete(a); continue; }
      if (m.on && a === els[m.cur]) continue;
      a.muted = true;
      a.play().then(() => presos.delete(a), e => { if (e.name !== 'NotAllowedError') presos.delete(a); });
      a.pause(); a.muted = false;
    }
    if (!presos.size) for (const t of LIBERA) removeEventListener(t, libera, true);
  };
  for (const t of LIBERA) addEventListener(t, libera, true);

  const GESTOS = ['pointerdown', 'keydown', 'touchend', 'click'];
  let armed = false;
  function arm() {
    if (armed) return;
    armed = true;
    const retry = () => {
      armed = false;
      for (const t of GESTOS) removeEventListener(t, retry, true);
      if (m.on && m.cur >= 0 && els[m.cur].paused) { apply(); els[m.cur].play().catch(() => arm()); }
    };
    for (const t of GESTOS) addEventListener(t, retry, true);
  }
  function playIdx(i) {
    clearInterval(m.fadeTimer);
    els.forEach((a, k) => { if (k !== i) a.pause(); });
    m.cur = i;
    const a = els[i];
    try { a.currentTime = 0; } catch {}
    apply();
    a.play().catch(() => arm());
    m.onChange?.(TRACK_TITLES[names[i]]);
  }
  const falhou = new Set();
  const boa = i => { for (let k = 0; k < els.length; k++) { const j = (i + k) % els.length; if (!falhou.has(j)) return j; } return -1; };
  const toca = i => { const j = boa(i); if (j >= 0) playIdx(j); };
  els.forEach((a, i) => {
    a.addEventListener('ended', () => { if (m.on && m.cur === i) toca(i + 1); });
    a.addEventListener('error', () => { falhou.add(i); if (m.on && m.cur === i) toca(i + 1); });
  });

  m.start = idx => {
    if (m.on) { if (els[m.cur]?.paused) { apply(); els[m.cur].play().catch(() => arm()); } return; }
    m.on = true;
    toca(els[idx] ? idx : Math.floor(Math.random() * els.length));
  };
  m.stop = (fade = 0.9) => {
    if (!m.on) return;
    m.on = false;
    m.onChange?.(null);
    const a = els[m.cur];
    clearInterval(m.fadeTimer);
    if (!a || fade <= 0) { els.forEach(e => e.pause()); return; }
    const v0 = getVol(a), t0 = performance.now();
    m.fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (fade * 1000));
      setVol(a, v0 * (1 - k));
      if (k >= 1) { clearInterval(m.fadeTimer); els.forEach(e => e.pause()); apply(); }
    }, 40);
  };
  document.addEventListener('visibilitychange', () => {
    const a = els[m.cur];
    if (!a) return;
    if (document.hidden) { if (!a.paused) { a.pause(); m.hiddenPaused = true; } }
    else if (m.hiddenPaused) { m.hiddenPaused = false; if (m.on) a.play().catch(() => arm()); }
  });
  m.setVolume = v => { m.volume = v; if (m.on) apply(); };
  m.info = () => ({ on: m.on, track: m.cur >= 0 ? names[m.cur] : null, paused: m.cur >= 0 ? els[m.cur].paused : true, volume: m.volume, gain: els[m.cur]?._g?.gain.value ?? null });
  m.simulateEnd = () => els[m.cur]?.dispatchEvent(new Event('ended'));
  m.title = () => (m.cur >= 0 ? TRACK_TITLES[names[m.cur]] : null);
  return m;
}
