export function createAudio({ getListener } = {}) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  const A = { log: [], volume: 0.9, loops: new Map(), ctx: null, getListener };
  let master, sfx, muffleF, noiseBuf;
  const samples = {};
  A.engineKind = 'truck';
  const REC_FILES = { forklift: 'empilhadeira.mp3', pump: 'bombas_succao.mp3' };
  const REC_FOR = { forklift: 'forklift', pump: 'pump', pumpN1: 'pump', pumpN3: 'pump' };
  const REC_LEVEL = { forklift: 0.14, pump: 0.12 };
  const LOOP_REACH = { pump: 10, pumpN1: 16, pumpN3: 16, forklift: 20 };
  const recs = {};
  function makeSeamless(buf, key) {
    const n = buf.length, sr = buf.sampleRate, ch = buf.numberOfChannels;
    const d0 = buf.getChannelData(0);
    let a = 0, b = n - 1;
    while (a < n && Math.abs(d0[a]) < 0.003) a++;
    while (b > a && Math.abs(d0[b]) < 0.003) b--;
    const len = b - a + 1, x = Math.min(Math.floor(sr * 1.0), Math.floor(len * 0.2)), outLen = len - x;
    const out = A.ctx.createBuffer(ch, outLen, sr);
    let sum = 0;
    for (let k = 0; k < ch; k++) {
      const s = buf.getChannelData(k), o = out.getChannelData(k);
      for (let i = 0; i < outLen; i++) {
        let v = s[a + i];
        if (i < x) { const w = i / x; v = v * Math.sin(w * Math.PI / 2) + s[a + outLen + i] * Math.cos(w * Math.PI / 2); }
        o[i] = v; sum += v * v;
      }
    }
    const rms = Math.sqrt(sum / (outLen * ch)) || 0.1;
    return { buf: out, norm: Math.min(8, (REC_LEVEL[key] || 0.1) / rms) };
  }

  function ensure() {
    if (A.ctx) return A.ctx;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      A.ctx = new C();
    } catch { return null; }
    const c = A.ctx;
    master = c.createGain(); master.gain.value = A.volume;
    muffleF = c.createBiquadFilter(); muffleF.type = 'lowpass'; muffleF.frequency.value = 20000; muffleF.Q.value = 0.5;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    sfx = c.createGain(); sfx.gain.value = 1;
    sfx.connect(muffleF); muffleF.connect(master); master.connect(comp); comp.connect(c.destination);
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const n of ['truck_idle', 'truck_accel', 'bus_idle', 'bus_accel']) {
      fetch(`assets/sfx/${n}.wav`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then(b => c.decodeAudioData(b)).then(b => {
          samples[n] = b;
          if (Object.keys(samples).length === 4) for (const m of ['engine', 'bauMotor']) {
            const e = A.loops.get(m);
            if (e) { A.loop(m, false); A.loop(m, true, { at: e.at, reach: e.reach, vol: e.out?.vol }); }
          }
        }).catch(() => {});
    }
    for (const [key, file] of Object.entries(REC_FILES)) {
      fetch(`assets/sfx/${file}`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then(b => c.decodeAudioData(b)).then(b => {
          recs[key] = makeSeamless(b, key);
          for (const [name, k] of Object.entries(REC_FOR)) {
            const e = A.loops.get(name);
            if (k === key && e) { A.loop(name, false); A.loop(name, true, { at: e.at, reach: e.reach, vol: e.out?.vol }); }
          }
        }).catch(() => {});
    }
    return c;
  }
  const resume = () => { if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); };
  for (const t of ['pointerdown', 'keydown', 'touchend', 'click']) addEventListener(t, () => { ensure(); resume(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.ctx?.suspend().catch(() => {}); else resume(); });

  function spatial(at, reach, carry) {
    const L = A.getListener?.();
    if (!at || !L) return { gain: 1, pan: 0 };
    const p = typeof at === 'function' ? at() : at;
    if (!p) return { gain: 1, pan: 0 };
    const dx = p.x - L.position.x, dz = p.z - L.position.z, dy = p.y - L.position.y;
    const d = Math.hypot(dx, dy, dz);
    const yaw = L.yaw ?? 0;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const pan = d > 0.01 ? Math.max(-1, Math.min(1, -(dx * rx + dz * rz) / d)) : 0;
    if (carry) return { gain: Math.max(0.3, 20 / (20 + d)), pan };
    return { gain: reach ? Math.min(1, reach / (reach + d)) : Math.min(1, 6 / (6 + d * d * 0.08 + d)), pan };
  }
  function out(at, vol = 1, reach, carry) {
    const c = A.ctx, g = c.createGain(), p = c.createStereoPanner();
    const s = spatial(at, reach, carry);
    g.gain.value = vol * s.gain; p.pan.value = s.pan;
    g.connect(p); p.connect(sfx);
    return { node: g, gain: g, pan: p, at, vol };
  }

  const T = () => A.ctx.currentTime;
  function env(g, t0, a, peak, dur, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.exponentialRampToValueAtTime(end, t0 + a + dur);
  }
  function tone(dest, type, f0, t0, dur, peak, { f1, a = 0.005, detune = 0 } = {}) {
    const c = A.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.detune.value = detune;
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    env(g, t0, a, peak, dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + a + dur + 0.05);
    return o;
  }
  function noise(dest, t0, dur, peak, { type = 'bandpass', f = 1000, q = 1, f1, a = 0.003 } = {}) {
    const c = A.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    env(g, t0, a, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + a + dur + 0.05);
  }
  function wah(dest, f, t0, dur, peak) {
    const c = A.ctx, o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.005;
    o.frequency.setValueAtTime(f, t0 + dur * 0.6); o.frequency.exponentialRampToValueAtTime(f * 0.94, t0 + dur);
    fl.type = 'lowpass'; fl.Q.value = 6;
    fl.frequency.setValueAtTime(280, t0); fl.frequency.exponentialRampToValueAtTime(1900, t0 + dur * 0.35); fl.frequency.exponentialRampToValueAtTime(260, t0 + dur);
    env(g, t0, 0.03, peak, dur);
    o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(dest);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.1); o2.stop(t0 + dur + 0.1);
  }

  const SFX = {
    honk(d, t) {
      const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(d);
      for (const f of [311, 392]) for (const detune of [-7, 7]) tone(lp, 'sawtooth', f, t, 0.5, 0.26, { a: 0.012, detune });
    },
    siren(d, t) {
      const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.connect(d);
      for (let i = 0; i < 2; i++) { tone(lp, 'sawtooth', 520, t + i * 0.7, 0.35, 0.1, { f1: 1150, a: 0.05 }); tone(lp, 'sawtooth', 1150, t + i * 0.7 + 0.35, 0.3, 0.1, { f1: 520, a: 0.02 }); }
    },
    printer(d, t) {
      for (let i = 0; i < 12; i++) { noise(d, t + i * 0.065, 0.045, 0.22, { f: 2600 + (i % 3) * 500, q: 3 }); tone(d, 'square', 190 + (i % 2) * 40, t + i * 0.065, 0.04, 0.05); }
      noise(d, t + 0.84, 0.08, 0.35, { type: 'highpass', f: 2500 });
    },
    clank(d, t) { const f = 280 + Math.random() * 500; for (const [m, v] of [[1, 0.16], [2.76, 0.08], [5.4, 0.04]]) tone(d, 'sine', f * m, t, 0.5, v); noise(d, t, 0.03, 0.12, { f: 2000, q: 2 }); },
    steam(d, t) { noise(d, t, 1.4, 0.2, { type: 'highpass', f: 3200, a: 0.12 }); },
    debrisMetal(d, t) {
      const f = 190 + Math.random() * 420;
      for (const [m, v] of [[1, 0.4], [2.3, 0.22], [3.9, 0.12]]) tone(d, 'triangle', f * m, t, 0.3, v, { a: 0.002 });
      noise(d, t, 0.07, 0.5, { f: 1500, q: 1 }); tone(d, 'sine', 90, t, 0.14, 0.35, { f1: 45 });
    },
    debrisGlass(d, t) { for (let i = 0; i < 7; i++) tone(d, 'sine', 2800 + Math.random() * 4200, t + Math.random() * 0.16, 0.07, 0.09, { a: 0.001 }); noise(d, t, 0.1, 0.18, { type: 'highpass', f: 5000 }); },
    radio(d, t) { noise(d, t, 0.1, 0.25, { f: 1800, q: 0.8 }); tone(d, 'sine', 1000, t + 0.04, 0.09, 0.18); noise(d, t + 0.16, 0.06, 0.15, { f: 2400, q: 0.8 }); },
    blip(d, t) { tone(d, 'sine', 660, t, 0.07, 0.12, { f1: 990 }); },
    clack(d, t) { noise(d, t, 0.06, 0.55, { f: 2600, q: 4 }); tone(d, 'triangle', 1400, t, 0.06, 0.3, { f1: 800 }); },
    beep(d, t) { tone(d, 'square', 1760, t, 0.16, 0.09); },
    click(d, t) { noise(d, t, 0.025, 0.4, { type: 'highpass', f: 4000 }); tone(d, 'sine', 2400, t, 0.02, 0.2); },
    flow(d, t) { noise(d, t, 0.9, 0.35, { type: 'lowpass', f: 500, f1: 1600, a: 0.08 }); },
    wrench(d, t) { for (let i = 0; i < 3; i++) { noise(d, t + i * 0.06, 0.02, 0.45, { f: 3200, q: 6 }); tone(d, 'square', 900, t + i * 0.06, 0.015, 0.06); } },
    gameover(d, t) { wah(d, 233, t, 0.55, 0.35); wah(d, 220, t + 0.62, 0.75, 0.35); },
    dead(d, t) {
      const o = tone(d, 'sine', 1500, t, 1.1, 0.3, { f1: 240, a: 0.02 });
      const lfo = A.ctx.createOscillator(), lg = A.ctx.createGain(); lfo.frequency.value = 7; lg.gain.value = 40;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 1.2);
      SFX.gameover(d, t + 1.25);
    },
    explosion(d, t) {
      noise(d, t, 0.09, 1.0, { type: 'highpass', f: 1800, a: 0.001 });
      tone(d, 'square', 180, t, 0.08, 0.5, { f1: 60, a: 0.001 });
      noise(d, t + 0.02, 2.4, 1.0, { type: 'lowpass', f: 4500, f1: 110, q: 0.7, a: 0.004 });
      tone(d, 'sine', 62, t + 0.02, 1.8, 0.9, { f1: 28, a: 0.004 });
      for (const [lag, v, f] of [[0.38, 0.45, 1400], [0.71, 0.26, 900], [1.18, 0.15, 600]]) {
        noise(d, t + lag, 0.8, v, { type: 'lowpass', f, f1: 100, a: 0.015 }); tone(d, 'sine', 55, t + lag, 0.5, v * 0.7, { f1: 30 });
      }
      for (let i = 0; i < 10; i++) SFX.debrisGlass(d, t + 0.12 + Math.random() * 1.1);
      for (let i = 0; i < 10; i++) noise(d, t + 0.2 + Math.random() * 1.8, 0.04, 0.25, { f: 2000 + Math.random() * 2500, q: 3 });
    },
    alarm(d, t) {
      for (let i = 0; i < 3; i++) { tone(d, 'square', 880, t + i * 0.34, 0.14, 0.12); tone(d, 'square', 660, t + i * 0.34 + 0.16, 0.14, 0.12); }
    },
    cough(d, t) { for (const k of [0, 0.3, 0.56]) noise(d, t + k, 0.16, 0.5, { f: 520, q: 1.4, a: 0.01 }); },
    sizzle(d, t) { noise(d, t, 1.3, 0.25, { type: 'highpass', f: 3600, a: 0.05 }); for (let i = 0; i < 10; i++) noise(d, t + Math.random() * 1.2, 0.02, 0.2, { f: 5000, q: 5 }); },
    splash(d, t) { noise(d, t, 0.4, 0.45, { f: 900, q: 0.9, f1: 400 }); tone(d, 'sine', 700, t + 0.05, 0.12, 0.08, { f1: 1500 }); },
    step(d, t, o = {}) {
      const s = o.surface || 'concrete';
      if (s === 'metal') { tone(d, 'triangle', 520, t, 0.18, 0.18); tone(d, 'sine', 1310, t, 0.12, 0.06); noise(d, t, 0.03, 0.12, { type: 'highpass', f: 3000 }); }
      else if (s === 'cobble') { noise(d, t, 0.05, 0.22, { f: 900, q: 1.2 }); noise(d, t + 0.028, 0.04, 0.14, { f: 1300, q: 1.2 }); }
      else if (s === 'puddle') { noise(d, t, 0.16, 0.3, { f: 700, q: 1 }); tone(d, 'sine', 900, t + 0.03, 0.08, 0.05, { f1: 1600 }); }
      else noise(d, t, 0.07, 0.24, { type: 'lowpass', f: 1200 });
      if (o.boots && Math.random() < 0.5) tone(d, 'sine', 1700, t + 0.02, 0.05, 0.035, { f1: 2150 });
    },
  };

  const kindOf = name => (name === 'engine' ? A.engineKind : 'truck');
  function loopNodes(name, dest) {
    const c = A.ctx, nodes = [];
    const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); nodes.push(o); return o; };
    const src = () => { const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random()); nodes.push(s); return s; };
    const filt = (type, f, q = 1) => { const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; return fl; };
    const gain = v => { const g = c.createGain(); g.gain.value = v; return g; };
    const lfoTo = (param, f, depth, type = 'sine') => { const l = osc(type, f), g = gain(depth); l.connect(g); g.connect(param); };
    const rec = recs[REC_FOR[name]];
    if (rec) {
      const s = c.createBufferSource(); s.buffer = rec.buf; s.loop = true; s.start(0, Math.random() * rec.buf.duration); nodes.push(s);
      const g = gain(rec.norm); s.connect(g); g.connect(dest);
      return nodes;
    }
    if (name === 'hiss' || name === 'gasHiss') { const f = filt('highpass', 2500); src().connect(f); f.connect(gain(name === 'hiss' ? 0.22 : 0.14)).connect(dest); }
    else if (name === 'water') { const f = filt('bandpass', 1300, 0.4); src().connect(f); f.connect(gain(0.3)).connect(dest); }
    else if (name === 'pump') {
      const g = gain(0.16), f = filt('lowpass', 320);
      osc('sine', 50).connect(f); osc('sawtooth', 100).connect(f); f.connect(g); g.connect(dest); lfoTo(g.gain, 25, 0.05);
    } else if (name === 'alarm') {
      const o = osc('square', 770), g = gain(0.09), f = filt('lowpass', 2500); lfoTo(o.frequency, 1.4, 110, 'square'); o.connect(f); f.connect(g); g.connect(dest);
    } else if (name === 'valve') {
      const o = osc('sawtooth', 85), f = filt('bandpass', 700, 7), g = gain(0.2); lfoTo(o.frequency, 3.3, 22); o.connect(f); f.connect(g); g.connect(dest);
    } else if (name === 'fire') {
      const f = filt('lowpass', 900), g = gain(0.32); src().connect(f); f.connect(g); g.connect(dest);
      const f2 = filt('bandpass', 3200, 2), g2 = gain(0.0); src().connect(f2); f2.connect(g2); g2.connect(dest); lfoTo(g2.gain, 13, 0.25, 'sawtooth');
    } else if (name === 'kettle') {
      const o = osc('sine', 2100), g = gain(0.06); lfoTo(o.frequency, 6, 40); o.connect(g); g.connect(dest);
    } else if ((name === 'engine' || name === 'bauMotor') && samples[`${kindOf(name)}_idle`] && samples[`${kindOf(name)}_accel`]) {
      const idle = c.createBufferSource(); idle.buffer = samples[`${kindOf(name)}_idle`]; idle.loop = true;
      const idleG = gain(0.9); idle.connect(idleG); idleG.connect(dest); idle.start(); nodes.push(idle);
      nodes.engine = { sample: { idle, idleG, accel: samples[`${kindOf(name)}_accel`], list: nodes, dest, run: null } };
    } else if (name === 'engine' || name === 'bauMotor') {
      const body = filt('lowpass', 650), g = gain(0.2);
      const low = osc('sawtooth', 42), mid = osc('square', 84), high = osc('sawtooth', 168);
      const highG = gain(0.45);
      low.connect(body); mid.connect(body); high.connect(highG); highG.connect(body);
      const air = filt('bandpass', 480, 0.9), airG = gain(0.35);
      src().connect(air); air.connect(airG); airG.connect(body);
      body.connect(g); g.connect(dest);
      const pulse = osc('sine', 11), pulseG = gain(0.06);
      pulse.connect(pulseG); pulseG.connect(g.gain);
      nodes.engine = { oscs: [[low, 42], [mid, 84], [high, 168]], body, level: g, pulse };
    } else if (name === 'backBeep') {
      const g = gain(0.09), o = osc('square', 1250), f = filt('lowpass', 3500);
      o.connect(f); f.connect(g); g.connect(dest); lfoTo(g.gain, 1.4, 0.09, 'square');
    } else if (name === 'ambient') {
      const hum = filt('lowpass', 220), g = gain(0.05);
      osc('sawtooth', 55).connect(hum); osc('sine', 110.6).connect(hum); hum.connect(g); g.connect(dest); lfoTo(g.gain, 0.13, 0.015);
      const air = filt('bandpass', 420, 0.6), airG = gain(0.05); src().connect(air); air.connect(airG); airG.connect(dest); lfoTo(airG.gain, 0.07, 0.02);
    } else return null;
    return nodes;
  }

  A.play = (name, opt = {}) => {
    A.log.push({ name: name === 'step' ? `step:${opt.surface || 'concrete'}` : name, t: performance.now() });
    if (A.log.length > 400) A.log.splice(0, 100);
    const c = ensure();
    if (!c || !SFX[name]) return;
    try { const o = out(opt.at, opt.vol ?? 1, undefined, opt.carry); SFX[name](o.node, T() + 0.01, opt); setTimeout(() => { try { o.pan.disconnect(); } catch {} }, 5000); } catch {}
  };
  A.loop = (name, on, opt = {}) => {
    const cur = A.loops.get(name);
    if (!!cur === !!on) return;
    A.log.push({ name: `loop:${name}:${on ? 'on' : 'off'}`, t: performance.now() });
    if (on) {
      const reach = opt.reach ?? LOOP_REACH[name];
      const entry = { name, at: opt.at, reach, nodes: null, out: null };
      A.loops.set(name, entry);
      const c = ensure();
      if (!c) return;
      try {
        entry.out = out(opt.at, opt.vol ?? 1, reach);
        entry.out.gain.gain.setValueAtTime(0.0001, T()); entry.out.gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, spatial(opt.at, reach).gain * (opt.vol ?? 1)), T() + 0.15);
        entry.nodes = loopNodes(name, entry.out.node);
      } catch {}
    } else {
      A.loops.delete(name);
      if (cur.out && A.ctx) {
        const g = cur.out.gain.gain, t = T();
        try { g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0002, g.value), t); g.exponentialRampToValueAtTime(0.0001, t + 0.2); } catch {}
        const nodes = cur.nodes || [];
        setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch {} }); try { cur.out.pan.disconnect(); } catch {} }, 300);
      }
    }
  };
  A.setLoopVol = (name, v) => { const e = A.loops.get(name); if (e?.out) e.out.vol = v; };
  A.engine = on => A.loop('engine', on, { at: A.engineAt, vol: 0.9, reach: 14 });
  A.paused = false;
  A.setVolume = v => { A.volume = v; if (master && !A.paused) master.gain.value = v; };
  A.pause = on => {
    A.paused = !!on;
    if (!master || !A.ctx) return;
    const g = master.gain, t = A.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.linearRampToValueAtTime(on ? 0 : A.volume, t + 0.12);
  };
  A.muffle = (sec = 3) => {
    A.log.push({ name: 'muffle', t: performance.now() });
    const c = ensure(); if (!c) return;
    const t = T();
    muffleF.frequency.cancelScheduledValues(t);
    muffleF.frequency.setValueAtTime(320, t + 0.05);
    muffleF.frequency.exponentialRampToValueAtTime(20000, t + sec);
    const g = c.createGain(); g.connect(master);
    tone(g, 'sine', 3700, t + 0.1, sec * 1.1, 0.05, { a: 0.3 });
    setTimeout(() => g.disconnect(), (sec * 1.1 + 1) * 1000);
  };
  let nextNoise = 0;
  A.update = () => {
    if (!A.ctx) return;
    if (A.loops.has('ambient') && !A.paused && T() > nextNoise) {
      if (nextNoise) A.play(Math.random() < 0.5 ? 'clank' : 'steam', { vol: 0.12 + Math.random() * 0.16 });
      nextNoise = T() + 4 + Math.random() * 6;
    }
    for (const e of A.loops.values()) if (e.at && e.out) { const s = spatial(e.at, e.reach); e.out.gain.gain.setTargetAtTime(s.gain * (e.out.vol ?? 1), T(), 0.1); e.out.pan.pan.setTargetAtTime(s.pan, T(), 0.1); }
    for (const [name, speed] of [['engine', A.engineSpeed], ['bauMotor', A.bauSpeed]]) {
      const eng = A.loops.get(name)?.nodes?.engine;
      if (eng?.sample) engineSample(eng.sample, speed);
      else if (eng) {
        const k = Math.min(1, Math.abs(speed?.() || 0) / 3), t = T(), ease = 0.35;
        for (const [o, hz] of eng.oscs) o.frequency.setTargetAtTime(hz * (1 + 0.65 * k), t, ease);
        eng.body.frequency.setTargetAtTime(650 + 750 * k, t, ease);
        eng.level.gain.setTargetAtTime(0.2 + 0.1 * k, t, ease);
        eng.pulse.frequency.setTargetAtTime(11 + 12 * k, t, ease);
      }
    }
  };
  function engineSample(s, speed) {
    const c = A.ctx, t = T(), v = Math.abs(speed?.() || 0), k = Math.min(1, v / 3);
    if (v > 0.25 && !s.moved) {
      s.moved = true;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = s.accel; g.gain.value = 0.0001; src.connect(g); g.connect(s.dest); src.start(); s.list.push(src);
      s.run = { src, g };
    }
    if (v < 0.1 && s.moved) {
      s.moved = false;
      if (s.run) { const { src, g } = s.run; s.run = null; g.gain.setTargetAtTime(0.0001, t, 0.35); try { src.stop(t + 2); } catch {} }
    }
    s.run?.g.gain.setTargetAtTime(0.5 + 0.5 * k, t, 0.12);
    s.idle.playbackRate.setTargetAtTime(1 + 0.5 * k, t, 0.6);
    s.idleG.gain.setTargetAtTime(0.9 + 0.3 * k, t, 0.5);
  }
  A.stopAll = () => { for (const n of [...A.loops.keys()]) A.loop(n, false); };
  A.activeLoops = () => [...A.loops.keys()];
  A.names = () => A.log.map(e => e.name);
  return A;
}
