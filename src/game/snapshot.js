export function createSnapshot(session, sync) {
  return {
    capture() {
      return JSON.parse(JSON.stringify({ world: session.world, taskIndex: session.taskIndex, stepIndex: session.stepIndex }));
    },
    restore(state) {
      session.world = JSON.parse(JSON.stringify(state.world));
      sync(session.world);
    },
  };
}
