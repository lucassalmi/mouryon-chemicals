import { TASKS } from './tasks.js';

export function reportRows(s) {
  return TASKS.map((t, i) => ({
    index: i, name: t.title, stage: t.stage, done: s.points[i] != null, points: s.points[i],
    time: s.timeUsed?.[i] ?? 0, gameOvers: s.goCount?.[i] ?? 0,
  }));
}
