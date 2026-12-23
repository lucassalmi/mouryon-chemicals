import { TOQUE, TAREFAS, AVISOS, TUTORIAL_CAPTIONS } from '../textos.js';
import { isTouchDevice } from '../engine/device.js';

if (isTouchDevice()) {
  for (const [id, dica] of Object.entries(TOQUE.dicas)) TAREFAS[id].dica = dica;
  for (const t of Object.values(TAREFAS)) {
    const p = t.passos;
    if (p.up) p.up = p.up.includes('caminhão') ? TOQUE.subirCaminhao : TOQUE.subir;
    if (p.down) p.down = TOQUE.descer;
    if (p.lkTight) p.lkTight = TOQUE.apertarEngate;
  }
  for (const k of ['descerEscada', 'subirEscada', 'aperteRapido']) AVISOS[k] = TOQUE[k];
  TUTORIAL_CAPTIONS[1] = TOQUE.tutorialAndar;
  TUTORIAL_CAPTIONS[2] = TOQUE.tutorialInteragir;
}
