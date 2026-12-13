import type { ScenarioDef } from '../engine/types';
import { medicinaSarm } from './medicina-sarm';
import { uciKpc } from './uci-kpc';

export const scenarios: Record<string, ScenarioDef> = {
  [uciKpc.id]: uciKpc,
  [medicinaSarm.id]: medicinaSarm,
};

/** Orden de la campaña: cada escenario se desbloquea al sacar estrellas en el anterior. */
export const CAMPAIGN_ORDER: readonly string[] = [uciKpc.id, medicinaSarm.id];

export { medicinaSarm, uciKpc };
