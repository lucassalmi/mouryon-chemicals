import { TAREFAS } from '../textos.js';

export const MODES = ['tap', 'hold', 'mash', 'ladder', 'choice', 'near', 'auto'];

const T = (id, baseTime, steps, extra = {}) => {
  const tx = TAREFAS[id];
  for (const s of [...steps, ...(extra.wrongBranch || []), ...(extra.leakSteps || [])]) {
    s.text = tx.passos[s.id];
    if (s.alt) s.alt.text = tx.passos[s.alt.texto];
  }
  return { id, stage: tx.etapa, title: tx.titulo, baseTime, hint: tx.dica, needsEPI: id >= 4, steps, ...extra };
};
const S = (id, target, mode, more = {}) => ({ id, target, mode, ...more });

export const TASKS = [
  T(1, 90, [
    S('panel', 'truck.panel', 'tap', { fx: { panelRead: true } }),
    S('docs', 'truck.cab', 'choice'),
    S('decide', 'truck.cab', 'choice'),
  ], {
    wrongBranch: [
      S('radio', 'radio', 'tap'),
      S('panel2', 'truck.panel', 'tap', { fx: { panelRead: true } }),
      S('docs2', 'truck.cab', 'choice'),
      S('decide2', 'truck.cab', 'choice'),
    ],
  }),
  T(2, 100, [
    S('locker', 'locker', 'tap', { fx: { lockerOpen: true, protetor: true } }),
    S('suitChk', 'epi.suit', 'tap'),
    S('suit', 'epi.suit', 'choice', { piece: 'macacao', fx: { epi: 1 } }),
    S('bootsChk', 'epi.boots', 'tap'),
    S('boots', 'epi.boots', 'choice', { piece: 'botas', fx: { epi: 2 } }),
    S('glovesChk', 'epi.gloves', 'hold', { holdSec: 1.5 }),
    S('gloves', 'epi.gloves', 'choice', { piece: 'luvas', fx: { epi: 3 } }),
    S('maskChk', 'epi.mask', 'tap'),
    S('mask', 'epi.mask', 'choice', { piece: 'mascara', fx: { epi: 4 } }),
    S('hoodChk', 'epi.hood', 'tap'),
    S('hood', 'epi.hood', 'choice', { piece: 'capuz', fx: { epi: 5, lockerOpen: false } }),
  ], { weight: 2 }),
  T(4, 60, [
    S('chainA', 'chain.postA', 'tap', { fx: { carrying: 'chain' } }),
    S('chainB', 'chain.postB', 'tap', { fx: { carrying: null, chain: true } }),
    S('sign', 'sign', 'tap', { fx: { sign: true } }),
  ]),
  T(7, 60, [
    S('key', 'truck.cab', 'tap', { fx: { engineOff: true, carrying: 'key' } }),
    S('lock', 'lockbox', 'tap', { fx: { carrying: null, keyLocked: true } }),
  ]),
  T(5, 45, [
    S('shower', 'shower.handle', 'tap', { anim: 'shower' }),
    S('eyewash', 'eyewash', 'tap'),
    S('tag', 'shower.tag', 'tap', { fx: { showerTested: true } }),
  ]),
  T(6, 70, [
    S('chock1', 'chock.rack', 'tap', { fx: { carrying: 'chock' } }),
    S('chockL', 'truck.chockL', 'tap', { fx: { carrying: null, chockL: true } }),
    S('chock2', 'chock.rack', 'tap', { fx: { carrying: 'chock' } }),
    S('chockR', 'truck.chockR', 'tap', { fx: { carrying: null, chockR: true } }),
  ]),
  T(8, 45, [
    S('reel', 'ground.reel', 'tap', { fx: { carrying: 'cable', ground: 'carried' } }),
    S('clamp', 'truck.ground', 'tap', { fx: { carrying: null, ground: 'clamped' } }),
    S('monitor', 'ground.monitor', 'tap'),
  ]),
  T(9, 60, [
    S('sealB', 'truck.sealBottom', 'tap'),
    S('sealS', 'truck.sealSample', 'tap'),
    S('sight', '{LINE}.sight', 'tap'),
  ]),
  T(10, 70, [
    S('bottle', 'sample.box', 'tap', { fx: { carrying: 'bottle' } }),
    S('fit', 'truck.sampleValve', 'tap'),
    S('fill', 'truck.sampleValve', 'hold', { holdSec: 2.5 }),
    S('label', 'truck.sampleValve', 'tap', { fx: { sampleTaken: true } }),
    S('deliver', 'lab.hatch', 'tap', { fx: { carrying: null } }),
    S('lab', null, 'auto', { waitSec: 20, fx: { labOk: true } }),
  ]),
  T(11, 73, [
    S('up', 'truck.ladder', 'ladder'),
    S('gauge', 'truck.gauge', 'tap'),
    S('vent', 'truck.vent', 'hold', { holdSec: 4, ventila: true, fx: { pressure: 0, vent: true } }),
    S('comp', 'truck.comp', 'choice'),
    S('down', 'truck.ladder', 'ladder'),
  ]),
  T(12, 40, [
    S('tray', 'truck.tray', 'tap', { fx: { tray: true } }),
    S('cap', 'truck.cap', 'hold', { holdSec: 2.5, fx: { truckCap: false } }),
  ]),
  T(13, 40, [
    S('check', '{LINE}.pump', 'tap'),
    S('pcap', '{LINE}.pumpCap', 'hold', { holdSec: 2.5, fx: { pumpCap: false } }),
  ]),
  T(14, 40, [
    S('tag', 'hose.rack', 'tap'),
    S('take', 'hose.rack', 'tap', { fx: { carrying: 'hose', hose: 'carried' } }),
  ]),
  T(15, 40, [
    S('fit', 'truck.outlet', 'tap', { fx: { hoseTruck: 'in', hose: 'truck' } }),
    S('leverL', 'truck.outlet', 'tap'),
    S('leverR', 'truck.outlet', 'tap'),
    S('pin', 'truck.outlet', 'tap', { fx: { hoseTruck: 'locked' } }),
  ]),
  T(16, 40, [
    S('fit', '{LINE}.inlet', 'tap', { fx: { hosePump: 'in', carrying: null, hose: 'both' } }),
    S('levers', '{LINE}.inlet', 'tap'),
    S('pin', '{LINE}.inlet', 'tap', { fx: { hosePump: 'locked' } }),
  ]),
  T(17, 45, [
    S('rec', '{LINE}.valveRec', 'hold', { holdSec: 2.5, fx: { rec: true } }),
    S('suc', '{LINE}.valveSuc', 'hold', { holdSec: 2.5, fx: { suc: true } }),
  ]),
  T(18, 40, [
    S('bottom', 'truck.bottomValve', 'hold', { holdSec: 2, fx: { bottomOpen: true, lacreFundo: false } }),
  ]),
  T(19, 90, [
    S('pumpOn', '{LINE}.pumpBtn', 'tap', { fx: { pumpOn: true } }),
    S('press', '{LINE}.pressure', 'tap'),
    S('round', 'truck.outlet', 'near'),
    S('watch', null, 'auto', { until: 'level' }),
  ], {
    leakSteps: [
      S('lkBottom', 'truck.bottomValve', 'hold', { holdSec: 1.5, fx: { bottomOpen: false } }),
      S('lkPump', '{LINE}.pumpBtn', 'tap', { fx: { pumpOn: false } }),
      S('lkTight', '{LEAK}', 'mash'),
      S('lkOpen', 'truck.bottomValve', 'hold', { holdSec: 1.5, fx: { bottomOpen: true } }),
      S('lkOn', '{LINE}.pumpBtn', 'tap', { fx: { pumpOn: true } }),
    ],
  }),
  T(20, 40, [
    S('close', 'truck.bottomValve', 'hold', { holdSec: 2, fx: { bottomOpen: false } }),
  ]),
  T(21, 40, [
    S('off', '{LINE}.pumpBtn', 'tap', { fx: { pumpOn: false } }),
    S('suc', '{LINE}.valveSuc', 'hold', { holdSec: 2, fx: { suc: false } }),
    S('rec', '{LINE}.valveRec', 'hold', { holdSec: 2, fx: { rec: false } }),
  ]),
  T(22, 45, [
    S('open', '{LINE}.drain', 'hold', { holdSec: 1.5, fx: { drainOpen: true } }),
    S('wait', null, 'auto', { waitSec: 10 }),
    S('close', '{LINE}.drain', 'tap', { fx: { drainOpen: false } }),
  ]),
  T(23, 60, [
    S('offTruck', 'truck.outlet', 'tap', { fx: { hoseTruck: 'none', hose: 'pump' } }),
    S('offPump', '{LINE}.inlet', 'tap', { fx: { hosePump: 'none', carrying: 'hose', hose: 'carried' } }),
    S('store', 'hose.rack', 'tap', { fx: { carrying: null, hose: 'rack' } }),
  ]),
  T(24, 60, [
    S('cap', 'truck.cap', 'hold', { holdSec: 2, fx: { truckCap: true } }),
    S('pcap', '{LINE}.pumpCap', 'hold', { holdSec: 2, fx: { pumpCap: true } }),
    S('tray', 'truck.tray', 'tap', { fx: { tray: false, carrying: 'tray' } }),
    S('sump', 'sump', 'tap', { fx: { carrying: null } }),
  ]),
  T(25, 133, [
    S('up', 'truck.ladder', 'ladder'),
    S('vent', 'truck.vent', 'hold', { holdSec: 2, fx: { vent: false, compAberto: false }, alt: { se: 'compAberto', texto: 'ventTampa' } }),
    S('down', 'truck.ladder', 'ladder'),
    S('unclamp', 'truck.ground', 'tap', { fx: { ground: 'carried', carrying: 'cable' } }),
    S('reel', 'ground.reel', 'tap', { fx: { ground: 'reel', carrying: null } }),
    S('chockL', 'truck.chockL', 'tap', { fx: { chockL: false, carrying: 'chock' } }),
    S('rack1', 'chock.rack', 'tap', { fx: { carrying: null } }),
    S('chockR', 'truck.chockR', 'tap', { fx: { chockR: false, carrying: 'chock' } }),
    S('rack2', 'chock.rack', 'tap', { fx: { carrying: null } }),
    S('unlock', 'lockbox', 'tap', { fx: { keyLocked: false, carrying: 'key' } }),
    S('giveKey', 'truck.cab', 'tap', { fx: { carrying: null, engineOff: false } }),
    S('chain', 'chain.postB', 'tap', { fx: { chain: false, sign: false } }),
    S('depart', null, 'auto', { waitSec: 10, fx: { truckGone: true } }),
  ]),
];

const LINE_PARTS = ['sight', 'pump', 'pumpCap', 'inlet', 'valveRec', 'valveSuc', 'pumpBtn', 'pressure', 'drain'];
export const TARGET_IDS = [
  'truck.panel', 'truck.cab', 'radio', 'locker', 'epi.suit', 'epi.boots', 'epi.gloves', 'epi.mask', 'epi.hood',
  'chain.postA', 'chain.postB', 'sign', 'shower.handle', 'eyewash', 'shower.tag', 'chock.rack', 'truck.chockL', 'truck.chockR',
  'lockbox', 'ground.reel', 'truck.ground', 'ground.monitor', 'truck.sealBottom', 'truck.sealSample', 'sample.box',
  'truck.sampleValve', 'lab.hatch', 'truck.ladder', 'truck.gauge', 'truck.vent', 'truck.comp', 'truck.tray', 'truck.cap', 'hose.rack',
  'truck.outlet', 'truck.bottomValve', 'sump',
  ...['TQ01', 'TQ02'].flatMap(l => LINE_PARTS.map(p => `${l}.${p}`)),
];

export const ACID_PARTS = ['pumpCap', 'inlet', 'valveRec', 'valveSuc', 'drain'];
export const ACID_TARGETS = new Set([
  'truck.sampleValve', 'truck.vent', 'truck.comp', 'truck.cap', 'truck.outlet', 'truck.bottomValve', 'truck.tray', 'sump',
  ...['TQ01', 'TQ02'].flatMap(l => ACID_PARTS.map(p => `${l}.${p}`)),
]);
export const LINE_TARGET_PARTS = LINE_PARTS;

export function resolveTarget(target, line, leakAt = 'truck.outlet') {
  if (!target) return target;
  const t = target === '{LEAK}' ? leakAt : target;
  return t.replace('{LINE}', line);
}
