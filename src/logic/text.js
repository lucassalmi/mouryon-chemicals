export { FINAL, QUADRO, SUPERVISOR_SEM_NOTA, CONVERSA, REASON_TEXT, SUPERVISOR, EPI_DEATH_LINE, EPI_DEFECT_LINE, SUPERVISOR_INTRO, SUPERVISOR_RADIO_WRONG, RADIO_RECUSA, SUPERVISOR_END, DRIVER, LAB_OK, DIRECTOR_NOTE, SCORE_LINE, TUTORIAL_CAPTIONS, INTRO, NOT_YET, EPI_ORDER_HINT, CHUVEIRO, COMPARTIMENTO } from '../textos.js';

export const REASONS = ['noEPI', 'noEPIacid', 'epiDefect', 'wrongTruckFire', 'wrongTruckBoom', 'wrongTruckToxic', 'sentRightTruckAway',
  'skippedCheck', 'truckLeft', 'capPressurized', 'bottomNoHose', 'uncoupleLive', 'overflow', 'leakUntreated',
  'lineClosedPumpOn', 'drainDuringTransfer', 'removedWhileCoupled', 'wrongLine', 'valveOrder', 'timeout', 'noInvoice', 'pressaoOculta'];

export const FULL_RESTART_NONFATAL = new Set(['truckLeft', 'skippedCheck', 'sentRightTruckAway', 'noInvoice']);

export const EPI_EFFECT_PRIORITY = ['mascara', 'luvas', 'botas', 'macacao', 'capuz'];

export function fill(text, vars) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
}
