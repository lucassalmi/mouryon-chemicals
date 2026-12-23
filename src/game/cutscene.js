const READY_AFTER = 1, FREEZE_AFTER = 2;

export async function holdPart(ctx, flow, onReady, { freeze = true } = {}) {
  flow.onNext = null;
  await flow.wait(READY_AFTER);
  ctx.input.clearPressed();
  let next;
  const asked = new Promise(res => (next = res));
  flow.onNext = next;
  onReady();
  if (freeze) flow.wait(FREEZE_AFTER - READY_AFTER).then(() => { if (flow.onNext === next) flow.frozen = true; });
  await asked;
  flow.onNext = null;
  flow.frozen = false;
}
