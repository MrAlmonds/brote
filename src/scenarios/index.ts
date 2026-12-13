import type { ScenarioDef } from '../engine/types';
import { geriatriaCdiff } from './geriatria-cdiff';
import { medicinaSarm } from './medicina-sarm';
import { uciKpc } from './uci-kpc';

export const scenarios: Record<string, ScenarioDef> = {
  [uciKpc.id]: uciKpc,
  [medicinaSarm.id]: medicinaSarm,
  [geriatriaCdiff.id]: geriatriaCdiff,
};

/** Orden de la campaña: cada escenario se desbloquea al sacar estrellas en el anterior. */
export const CAMPAIGN_ORDER: readonly string[] = [uciKpc.id, medicinaSarm.id, geriatriaCdiff.id];

export { geriatriaCdiff, medicinaSarm, uciKpc };
