import * as THREE from 'three';
import { setSampleFill } from '../world/props.js';
import { DRIVER, LAB_OK, fill } from '../logic/text.js';
import { AVISOS } from '../textos.js';

const suave = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export const STEP_ANIMS = {
  '1.panel': async A => { await A.focus(A.targetPoint('truck.panel'), 2.4); },
  '1.docs': async A => {
    if (A.lastChoice !== 'ask') return;
    if (A.session.noInvoice) { A.say('jurandir', DRIVER.semNotaNaoTem, 'neutral'); return; }
    A.truckDriverLook('happy');
    A.say('jurandir', DRIVER.docs, 'neutral');
    await A.showDoc();
  },
  '1.panel2': async A => { await A.focus(A.targetPoint('truck.panel'), 2.0); },
  '1.docs2': async A => {
    if (A.lastChoice !== 'ask') return;
    if (A.session.noInvoice) A.say('jurandir', DRIVER.semNotaNaoTem, 'neutral');
    else await A.showDoc();
  },
  '1.radio': async A => { await A.interact(0.6); },
  '2.locker': async A => {
    const door = A.props.door;
    await A.interact(0.5); await A.tween(k => (door.rotation.y = 1.7 * k), 0.6);
    A.wait(2).then(() => A.tween(k => (door.rotation.y = Math.min(door.rotation.y, 1.7 * (1 - k))), 0.6));
  },
  '2.suitChk': A => epiCheck(A, 'epi.suit', 'macacao', AVISOS.macacaoOk),
  '2.bootsChk': A => epiCheck(A, 'epi.boots', 'botas', AVISOS.botasOk),
  '2.glovesChk': async A => { A.audioStop('hiss'); const d = A.session.world.defect?.luvas; A.toast(d ? defectText(d) : AVISOS.luvasOk); },
  '2.maskChk': A => epiCheck(A, 'epi.mask', 'mascara', AVISOS.cartuchosOk),
  '2.hoodChk': A => epiCheck(A, 'epi.hood', 'capuz', AVISOS.capuzOk),
  '2.suit': A => A.dress(1), '2.boots': A => A.dress(2), '2.gloves': A => A.dress(3),
  '2.mask': async A => { await A.dress(4); A.toast(AVISOS.vedacaoOk); },
  '2.hood': async A => { await A.dress(5); A.toast(AVISOS.epiCompleto); },
  '4.chainA': A => A.pickup(),
  '4.chainB': A => A.interact(0.7),
  '4.sign': async A => { await A.interact(0.6); },
  '5.shower': async A => { await A.interact(0.4); A.fx.shower?.(true); await A.wait(3); A.fx.shower?.(false); },
  '5.eyewash': async A => { await A.interact(0.4); A.fx.eyewash?.(true); await A.wait(1.6); A.fx.eyewash?.(false); },
  '5.tag': async A => { await A.interact(0.5); A.toast(AVISOS.inspecaoAnotada); },
  '6.chock1': A => A.interact(0.6), '6.chockL': A => A.interact(0.7), '6.chock2': A => A.interact(0.6), '6.chockR': A => A.interact(0.7),
  '7.key': async A => { await A.interact(0.5); A.truckEngine(false); A.say('jurandir', DRIVER.keyHandOver, 'neutral'); await A.wait(0.6); await A.interact(0.6); },
  '7.lock': async A => { await A.interact(0.8); await A.focus(A.targetPoint('lockbox'), 1.2); },
  '8.reel': A => A.pickup(),
  '8.clamp': A => A.interact(0.8),
  '8.monitor': async A => { await A.focus(A.targetPoint('ground.monitor'), 1.2); A.toast(AVISOS.aterradoOk); },
  '9.sealB': async A => { await A.inspect('truck.sealBottom', AVISOS.lacreFundo); },
  '9.sealS': async A => { await A.inspect('truck.sealSample', AVISOS.lacreAmostra); },
  '9.sight': async A => { await A.focus(A.targetPoint(`${A.session.line}.sight`), 1.6); A.toast(AVISOS.nivelCabe, 3200); },
  '10.bottle': async A => {
    const b = A.carried?.('bottle');
    if (b) { setSampleFill(b, 0); b.userData.parts.cap.visible = true; }
    await A.interact(0.5);
  },
  '10.fit': A => A.interact(0.6),
  '10.fill': async A => { await A.wait(0.3); },
  '10.label': async A => { await A.interact(0.6); A.toast(fill(AVISOS.frasco, { produto: A.session.truck.nome, data: new Date().toLocaleDateString('pt-BR'), nome: A.name }), 2600); },
  '10.deliver': async A => { await A.interact(0.6); A.hud.alert(AVISOS.laboratorioAnalisando); },
  '10.lab': async A => { A.hud.alert(null); A.toast(fill(AVISOS.aprovado, { resultado: A.session.truck.code === 'HCl' ? AVISOS.resultadoClor : AVISOS.resultadoSulf }), 2800); A.say('cris', LAB_OK, 'happy'); },
  '11.gauge': async A => { await A.focus(A.targetPoint('truck.gauge'), 1.4); A.toast(AVISOS.manometroPressurizado, 2600); },
  '11.vent': async A => { A.audioStop('hiss'); A.toast(AVISOS.manometroZerado); },
  '11.comp': async (A, res) => {
    const k = res?.aberto && A.truckKit();
    if (!k) return;
    const { pivo, boca, ABERTA } = k.comp;
    pivo.rotation.z = 0;
    const r = A.round;
    await A.interact(0.4);
    if (A.round !== r) return;
    const descolada = -0.07;
    if (res.fumaca) A.fx.compFumaca?.(boca.getWorldPosition(boca.position.clone()));
    A.sfx('clack');
    await A.tween(t => (pivo.rotation.z = descolada * t), 0.15);
    if (A.round !== r) return;
    await A.tween(t => (pivo.rotation.z = descolada + (ABERTA - descolada) * suave(t)), 0.75);
    if (A.round !== r) return;
    A.sfx('clank');
    await A.tween(t => (pivo.rotation.z = ABERTA + 0.07 * Math.sin(Math.PI * t)), 0.2);
  },
  '12.tray': A => A.interact(0.6),
  '12.cap': async A => { A.toast(AVISOS.tampaoAberto); },
  '13.check': async A => { await A.focus(A.targetPoint(`${A.session.line}.valveSuc`), 1.2); A.toast(AVISOS.linhaFechadaConferida); },
  '13.pcap': async A => { A.toast(AVISOS.tampaoBombaAberto); },
  '14.tag': async A => { await A.inspect('hose.rack', AVISOS.mangoteTestado); },
  '14.take': A => A.interact(0.7),
  '15.fit': async A => { await A.interact(0.6); A.sfx('clack'); },
  '15.leverL': async A => { await A.interact(0.4); A.sfx('clack'); },
  '15.leverR': async A => { await A.interact(0.4); A.sfx('clack'); },
  '15.pin': async A => { await A.interact(0.4); A.sfx('click'); A.toast(AVISOS.engateCaminhao); },
  '16.fit': async A => { await A.interact(0.6); A.sfx('clack'); },
  '16.levers': async A => { await A.interact(0.5); A.sfx('clack'); await A.wait(0.15); A.sfx('clack'); },
  '16.pin': async A => { await A.interact(0.4); A.sfx('click'); A.toast(AVISOS.engateBomba); },
  '17.rec': async A => { A.audioStop('valve'); },
  '17.suc': async A => { A.audioStop('valve'); A.toast(AVISOS.linhaAberta); },
  '18.bottom': async A => { A.sfx('flow'); A.toast(AVISOS.mangoteEnchendo); },
  '19.pumpOn': async A => { await A.interact(0.4); A.pump(true); },
  '19.press': async A => { await A.focus(A.targetPoint(`${A.session.line}.pressure`), 1.3); A.toast(AVISOS.recalqueEstavel); },
  '19.round': async A => { A.toast(AVISOS.rondaOk); },
  '19.lkBottom': async A => { A.toast(AVISOS.fundoFechado); },
  '19.lkPump': async A => { await A.interact(0.3); A.pump(false); },
  '19.lkTight': async A => { await A.interact(0.5); A.toast(AVISOS.engateApertado); },
  '19.lkOpen': async A => {},
  '19.lkOn': async A => { await A.interact(0.3); A.pump(true); },
  '20.close': async A => { A.toast(AVISOS.nivelParou); },
  '21.off': async A => { await A.interact(0.4); A.pump(false); },
  '21.suc': async A => { A.audioStop('valve'); },
  '21.rec': async A => { A.audioStop('valve'); A.toast(AVISOS.linhaFechada); },
  '22.open': async A => { A.fx.drain?.(true, A.lineDrainPoint()); },
  '22.wait': async A => { A.fx.drain?.(false); A.toast(AVISOS.residuoPoco); },
  '22.close': async A => { await A.interact(0.4); },
  '23.offTruck': async A => { await A.interact(0.6); A.sfx('clack'); A.fx.drips?.(A.targetPoint('truck.tray')); },
  '23.offPump': async A => { await A.interact(0.6); A.sfx('clack'); },
  '23.store': A => A.interact(0.7),
  '24.cap': async A => { A.toast(AVISOS.tampaoCaminhaoNoLugar); },
  '24.pcap': async A => { A.toast(AVISOS.tampaoBombaNoLugar); },
  '24.tray': A => A.interact(0.5),
  '24.sump': async A => { await A.interact(0.6); A.fx.drips?.(A.targetPoint('sump')); },
  '25.vent': async A => {
    if (A.fechouTampa) A.sfx('clank');
    A.fechouTampa = false;
    A.toast(AVISOS.respiroFechado);
  },
  '25.unclamp': A => A.interact(0.6),
  '25.reel': A => A.interact(0.7),
  '25.chockL': A => A.interact(0.6), '25.rack1': A => A.interact(0.5), '25.chockR': A => A.interact(0.6), '25.rack2': A => A.interact(0.5),
  '25.unlock': async A => { await A.interact(0.7); },
  '25.giveKey': async A => { await A.interact(0.5); A.say('jurandir', DRIVER.keyBack, 'happy'); },
  '25.chain': async A => { const r = A.round; await A.interact(0.6); if (A.round === r) A.truckLeave(); },
};

export const HOLD_FX = {
  '25.vent': (A, p) => {
    const k = A.session.world.compAberto && A.truckKit();
    if (!k) return;
    A.fechouTampa = true;
    k.comp.pivo.rotation.z = k.comp.ABERTA * (1 - suave(Math.min(1, p / 0.35)));
    if (p > 0.35) k.vent.parts.wheel.rotation.y = 5 * (1 - (p - 0.35) / 0.65);
  },
  '2.glovesChk': (A, p) => {
    const g = A.props.epiParts['epi.gloves'];
    if (A.session.world.defect?.luvas) { g.scale.setScalar(p < 0.45 ? 1 + 0.35 * (p / 0.45) : 1.35 - 0.6 * ((p - 0.45) / 0.55)); if (p > 0.45) A.audioLoop('hiss', true); }
    else g.scale.setScalar(1 + 0.35 * Math.sin(p * Math.PI));
  },
  '10.fill': (A, p) => {
    const b = A.carried?.('bottle'), k = A.truckKit();
    if (!b) return;
    const topo = setSampleFill(b, 0.8 * p);
    if (!k?.sampleFio) return;
    const ponta = k.sampleTip.getWorldPosition(new THREE.Vector3());
    k.sampleFio.visible = true;
    k.sampleFio.scale.y = Math.max(0.01, ponta.y - (b.getWorldPosition(new THREE.Vector3()).y + topo));
  },
  '11.vent': (A, p) => { const k = A.truckKit(); k?.gauge.setValue(0.8 * (1 - p)); if (k) A.fx.ventJet?.(k.vent.group, 1 - p); A.audioLoop('hiss', true); },
  '12.cap': (A, p) => { const c = A.truckKit()?.cap.parts.cap; if (c) { c.rotation.z = -p * 8; c.position.z = -p * 0.05; } },
  '13.pcap': (A, p) => { const c = A.lineParts()?.cap.parts.cap; if (c) { c.rotation.z = -p * 8; c.position.z = p * 0.05; } },
  '17.rec': (A, p) => { A.valveTurn('rec', p, true); A.audioLoop('valve', true); },
  '17.suc': (A, p) => { A.valveTurn('suc', p, true); A.audioLoop('valve', true); },
  '18.bottom': (A, p) => { const l = A.truckKit()?.bottom.parts.lever; if (l) l.rotation.y = -p * Math.PI / 2; },
  '19.lkBottom': (A, p) => { const l = A.truckKit()?.bottom.parts.lever; if (l) l.rotation.y = -(1 - p) * Math.PI / 2; },
  '19.lkOpen': (A, p) => { const l = A.truckKit()?.bottom.parts.lever; if (l) l.rotation.y = -p * Math.PI / 2; },
  '20.close': (A, p) => { const l = A.truckKit()?.bottom.parts.lever; if (l) l.rotation.y = -(1 - p) * Math.PI / 2; },
  '21.suc': (A, p) => A.valveTurn('suc', p, false),
  '21.rec': (A, p) => A.valveTurn('rec', p, false),
  '22.open': (A, p) => { const lp = A.lineParts(), l = lp?.drain.parts.lever; if (l) l.rotation.y = -p * Math.PI / 2; const pool = lp?.pit.pool; if (pool) { pool.userData.seen = true; pool.visible = true; pool.scale.set(0.12 + 0.14 * p, 0.09 + 0.1 * p, 1); } },
  '24.cap': (A, p) => { const c = A.truckKit()?.cap; if (c) { c.group.visible = true; c.parts.cap.rotation.z = (1 - p) * 8; } },
  '24.pcap': (A, p) => { const c = A.lineParts()?.cap; if (c) { c.group.visible = true; c.parts.cap.rotation.z = (1 - p) * 8; } },
};

function defectText(d) {
  const v = new Date(); v.setMonth(v.getMonth() - 3);
  return `${fill(AVISOS.epiDefeito[d], { validade: `${String(v.getMonth() + 1).padStart(2, '0')}/${v.getFullYear()}`, hoje: new Date().toLocaleDateString('pt-BR') })} ${AVISOS.epiAvisoTroca}`;
}
async function epiCheck(A, id, piece, okMsg) { const d = A.session.world.defect?.[piece]; await A.inspect(id, d ? defectText(d) : okMsg); }

export async function defaultAnim(A) { await A.interact(0.8); }

export const _V = THREE.Vector3;
