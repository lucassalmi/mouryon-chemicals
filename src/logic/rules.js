import { TASKS, ACID_TARGETS, LINE_TARGET_PARTS } from './tasks.js';
import { EPI_PIECES, EPI_FULL, OUTCOME_REASON, wornDefect } from './config.js';
import { FULL_RESTART_NONFATAL, NOT_YET, EPI_ORDER_HINT } from './text.js';

const OK = { kind: 'ok' };
const go = (fatal, reason, extra = {}) => ({ kind: 'gameOver', fatal, reason, full: fatal || FULL_RESTART_NONFATAL.has(reason), ...extra });
const notYet = (message = NOT_YET) => ({ kind: 'notYet', message });
const IGNORED = { kind: 'ignored' };

export function judge(st, targetId, mode, value) {
  const { taskIndex: ti, step, world: w, line } = st;
  const other = line === 'TQ01' ? 'TQ02' : 'TQ01';
  const id = TASKS[ti].id;

  if (ti === 0 && targetId === 'truck.cab' && !w.panelRead) return go(false, 'skippedCheck');

  if (step && step.mode !== 'auto' && targetId === step.target && mode === step.mode) {
    if (targetId === 'truck.cap' && w.pressure > 0) return go(true, 'capPressurized');
    if (step.id === 'pumpOn' && w.pressaoOculta) return go(true, 'pressaoOculta');
    if (step.id === 'fill' && st.truck.wrong) return go(true, OUTCOME_REASON[st.truck.outcome]);
    if (step.id === 'fill' && wornDefect(w)) return go(true, 'epiDefect', { missing: [wornDefect(w)], full: true });
    if (step.mode === 'choice' && value === 'reject' && !st.truck.wrong && !w.noInvoiceSeen) return go(false, 'sentRightTruckAway');
    if (id === 6 && step.id === 'chockR' && w.noInvoiceAccepted) return go(false, 'noInvoice');
    return OK;
  }

  const acid = ACID_TARGETS.has(targetId);
  if (acid && w.epi >= EPI_FULL && wornDefect(w)) return go(true, 'epiDefect', { missing: [wornDefect(w)], full: true });
  if (acid && w.epi < EPI_FULL) return go(true, 'noEPIacid', { missing: EPI_PIECES.slice(w.epi), full: false, retryTask: true });
  if (targetId === 'truck.cab' && w.epi < EPI_FULL) return IGNORED;
  const fut = st.futureTaskOf(targetId);
  if (w.epi < EPI_FULL && fut != null && TASKS[fut].id >= 4) return go(false, 'noEPI');

  if (targetId === 'truck.cap' && w.pressure > 0) return go(true, 'capPressurized');
  if (targetId === 'truck.bottomValve' && !w.bottomOpen) {
    if (w.hoseTruck !== 'locked') return go(true, 'bottomNoHose');
    if (!(w.rec && w.suc)) return go(false, 'valveOrder');
  }
  const [prefix, part] = targetId.split('.');
  if (prefix === other && LINE_TARGET_PARTS.includes(part) && part !== 'sight' && id >= 13 && id <= 22) return go(false, 'wrongLine');
  if (prefix === line) {
    if (part === 'valveSuc' && !w.suc && !w.rec) return go(false, 'valveOrder');
    if ((part === 'valveSuc' || part === 'valveRec') && w.pumpOn && (w.suc || w.rec)) return go(false, 'lineClosedPumpOn');
    if (part === 'pumpBtn' && !w.pumpOn && !(w.rec && w.suc) && id >= 13) return go(false, 'valveOrder');
    if (part === 'drain' && (w.pumpOn || w.bottomOpen)) return go(false, 'drainDuringTransfer');
  }
  const coupled = w.hoseTruck !== 'none' || w.hosePump !== 'none';
  const live = w.bottomOpen || w.pumpOn || w.rec || w.suc;
  if ((targetId === 'truck.outlet' || targetId === `${line}.inlet`) && coupled && live) return go(true, 'uncoupleLive');
  if (['truck.chockL', 'truck.chockR', 'truck.ground', 'lockbox'].includes(targetId) && coupled) return go(false, 'removedWhileCoupled');

  if (targetId.startsWith('epi.') && id === 2) return notYet(`${NOT_YET} ${EPI_ORDER_HINT}`);
  return notYet();
}
