import type { ScenarioDef } from '../engine/types';
import { uciKpc } from './uci-kpc';

export const scenarios: Record<string, ScenarioDef> = {
  [uciKpc.id]: uciKpc,
};

export { uciKpc };
