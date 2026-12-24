import {
  createHospital,
  replayHospital,
  type HospitalLogged,
  type HospitalOptions,
  type HospitalSim,
} from '../engine/hospital';
import type { ScenarioDef } from '../engine/types';
import { hospital } from './hospital';
import { cirugiaIsq } from './cirugia-isq';
import { geriatriaCdiff } from './geriatria-cdiff';
import { medicinaSarm } from './medicina-sarm';
import { oncoAspergillus } from './onco-aspergillus';
import { uciKpc } from './uci-kpc';

export const scenarios: Record<string, ScenarioDef> = {
  [uciKpc.id]: uciKpc,
  [medicinaSarm.id]: medicinaSarm,
  [geriatriaCdiff.id]: geriatriaCdiff,
  [cirugiaIsq.id]: cirugiaIsq,
  [oncoAspergillus.id]: oncoAspergillus,
};

/** Orden de la campaña: cada escenario se desbloquea al sacar estrellas en el anterior. */
export const CAMPAIGN_ORDER: readonly string[] = [
  uciKpc.id,
  medicinaSarm.id,
  geriatriaCdiff.id,
  cirugiaIsq.id,
  oncoAspergillus.id,
];

export { cirugiaIsq, geriatriaCdiff, medicinaSarm, oncoAspergillus, uciKpc };

/**
 * Partida de una misión: la planta del escenario dentro del hospital completo, con las demás plantas vivas.
 * Es lo que usan el juego, el informe final y el balance.
 */
export function createGame(
  scenario: ScenarioDef,
  seed: number,
  options: { ignoreGameOver?: boolean; chance?: number } = {},
): HospitalSim {
  const { ignoreGameOver, chance } = options;
  return createHospital(hospital, scenario, seed, { ignoreGameOver, chance, scenarios });
}

/** Rehace una partida de misión a partir de su registro. */
export function replayGame(
  scenario: ScenarioDef,
  seed: number,
  log: readonly HospitalLogged[],
  untilTick?: number,
  options: Omit<HospitalOptions, 'scenarios'> = {},
): HospitalSim {
  return replayHospital(hospital, scenario, seed, log, { ...options, scenarios }, untilTick);
}

export { hospital };
