// Puntuación final y estrellas (SPEC §3.9).
//
// La puntuación compara la partida con su contrafactual (misma semilla, sin intervenciones):
// infecciones y colonizaciones evitadas, mortalidad atribuible, coste, días-cama perdidos y
// confianza y moral finales. Las estrellas son objetivos del escenario; si te cesan, 0 estrellas.

import { TICKS_PER_DAY } from './time';
import type { GameOutcome, ObjectiveDef, ScenarioDef, SimState } from './types';

export interface TruthSummary {
  /** Colonizaciones adquiridas en la unidad (manos, entorno, desagüe). */
  acquired: number;
  infections: number;
  attributableDeaths: number;
}

export function truthSummary(state: Readonly<SimState>): TruthSummary {
  const a = state.stats.acquisitions;
  return {
    acquired: a.hands + a.environment + a.sink + a.equipment,
    infections: state.stats.infections,
    attributableDeaths: state.stats.attributableDeaths,
  };
}

export interface ScoreItem {
  id:
    | 'base'
    | 'avoidedAcquisitions'
    | 'avoidedInfections'
    | 'attributableDeaths'
    | 'cost'
    | 'lostBedDays'
    | 'detection'
    | 'trust'
    | 'morale';
  /** Magnitud en su unidad (casos, €, días-cama, puntos del medidor). */
  value: number;
  points: number;
}

export interface ObjectiveResult {
  id: ObjectiveDef['id'];
  met: boolean;
  /** Valor conseguido (p. ej. día de detección) y objetivo, para el texto. */
  value: number | null;
  target: number | null;
  /** Solo en la detección: si hubo brote que detectar. */
  outbreak?: boolean;
}

export interface GameResult {
  outcome: GameOutcome;
  score: number;
  items: ScoreItem[];
  stars: number;
  objectives: ObjectiveResult[];
  player: TruthSummary;
  counterfactual: TruthSummary;
}

/** Día del primer resultado positivo de una cepa del brote (la del traslado o cualquiera transmitida). */
export function firstOutbreakDetectionDay(state: Readonly<SimState>): number | null {
  const strains = new Set(Object.keys(state.stats.transmittedStrains));
  if (strains.size === 0) return null;
  let first: number | null = null;
  for (const r of state.lab.results) {
    if (!r.positive || !r.isolateId) continue;
    const iso = state.lab.isolates[r.isolateId];
    if (iso?.strainId && strains.has(iso.strainId) && (first === null || r.resultTick < first))
      first = r.resultTick;
  }
  return first === null ? null : Math.floor(first / TICKS_PER_DAY);
}

/** Días entre la entrada de la cepa del brote y su primer resultado positivo (null = sin detectar). */
export function detectionDelayDays(state: Readonly<SimState>): number | null {
  const day = firstOutbreakDetectionDay(state);
  const start = state.stats.outbreakStartTick;
  if (day === null || start === null) return null;
  return Math.max(0, day - Math.floor(start / TICKS_PER_DAY));
}

function evaluateObjective(
  o: ObjectiveDef,
  state: Readonly<SimState>,
  player: TruthSummary,
  cf: TruthSummary,
): ObjectiveResult {
  switch (o.id) {
    case 'controlTransmission': {
      const target = Math.max(o.minAbsolute, Math.floor(o.maxRatio * cf.acquired));
      return { id: o.id, met: player.acquired <= target, value: player.acquired, target };
    }
    case 'earlyDetection': {
      const outbreak = Object.keys(state.stats.transmittedStrains).length > 0;
      const delay = detectionDelayDays(state);
      return {
        id: o.id,
        met: !outbreak || (delay !== null && delay <= o.withinDays),
        value: delay,
        target: o.withinDays,
        outbreak,
      };
    }
    case 'sustainableCare': {
      const lostBedDays = state.stats.lostBedTicks / TICKS_PER_DAY;
      const closedDays = state.stats.closedTicks / TICKS_PER_DAY;
      return {
        id: o.id,
        met:
          lostBedDays <= o.maxLostBedDays &&
          closedDays <= o.maxClosedDays &&
          state.meters.morale >= o.minMorale,
        value: lostBedDays,
        target: o.maxLostBedDays,
      };
    }
    case 'safeLines': {
      // Muertes por bacteriemia (verdad) y complicaciones que llegaron a aparecer, se diagnosticaran o no.
      const all = [...Object.values(state.patients), ...state.departed];
      const deaths = all.filter((p) => p.lines?.bacteremia?.resolved === 'died').length;
      const complications = state.stats.endocarditis + state.stats.metastatic;
      return {
        id: o.id,
        met: deaths <= o.maxDeaths && complications <= o.maxComplications,
        value: deaths + complications,
        target: o.maxDeaths + o.maxComplications,
      };
    }
    case 'noClosure':
      return {
        id: o.id,
        met: !state.levers.everClosed,
        value: state.stats.closedTicks / TICKS_PER_DAY,
        target: 0,
      };
  }
}

export function computeResult(
  state: Readonly<SimState>,
  scenario: ScenarioDef,
  counterfactual: TruthSummary,
): GameResult {
  const sc = scenario.scoring;
  const player = truthSummary(state);
  const lostBedDays = state.stats.lostBedTicks / TICKS_PER_DAY;
  // Días de retraso en detectar el brote (solo si lo hubo): sin detectar, cuenta el tope.
  const outbreak = Object.keys(state.stats.transmittedStrains).length > 0;
  const delay = detectionDelayDays(state);
  const detectionDays = outbreak ? Math.min(sc.detectionCapDays, delay ?? sc.detectionCapDays) : 0;
  const items: ScoreItem[] = [
    { id: 'base', value: 1, points: sc.base },
    {
      id: 'avoidedAcquisitions',
      value: counterfactual.acquired - player.acquired,
      points: sc.perAvoidedAcquisition * (counterfactual.acquired - player.acquired),
    },
    {
      id: 'avoidedInfections',
      value: counterfactual.infections - player.infections,
      points: sc.perAvoidedInfection * (counterfactual.infections - player.infections),
    },
    {
      id: 'attributableDeaths',
      value: player.attributableDeaths,
      points: -sc.perAttributableDeath * player.attributableDeaths,
    },
    { id: 'cost', value: state.ledger.spent, points: (-sc.perThousandEuros * state.ledger.spent) / 1000 },
    { id: 'lostBedDays', value: lostBedDays, points: -sc.perLostBedDay * lostBedDays },
    { id: 'detection', value: detectionDays, points: -sc.perDetectionDay * detectionDays },
    { id: 'trust', value: state.meters.trust, points: sc.perTrustPoint * state.meters.trust },
    { id: 'morale', value: state.meters.morale, points: sc.perMoralePoint * state.meters.morale },
  ];
  for (const it of items) it.points = Math.round(it.points) + 0; // + 0: evita el -0
  const outcome: GameOutcome = state.outcome ?? { reason: 'completed', cause: null, tick: state.tick };
  const objectives = scenario.objectives.map((o) => evaluateObjective(o, state, player, counterfactual));
  const fired = outcome.reason === 'fired';
  return {
    outcome,
    score: Math.max(
      0,
      items.reduce((s, i) => s + i.points, 0),
    ),
    items,
    // El primer objetivo es el principal: sin él no hay estrellas (ni si te cesan).
    stars: fired || !objectives[0]?.met ? 0 : objectives.filter((o) => o.met).length,
    objectives,
    player,
    counterfactual,
  };
}
