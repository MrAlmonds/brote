// Contrafactual y datos del debrief (SPEC §3.10). Aquí SÍ se usa la verdad: el debrief es el único
// sitio del juego donde el jugador ve lo que pasó realmente.
//
// Contrafactual: misma semilla, ninguna acción; los diálogos caducan con su opción por defecto.
// Gracias a los números aleatorios comunes, los mismos pacientes llegan igual: la diferencia
// se debe a las decisiones, no a otro sorteo.

import { computeResult, truthSummary, type GameResult, type TruthSummary } from './scoring';
import { createSim, type Sim } from './sim';
import { funnelLimit } from './surveillance';
import { countsFor, detectedCases } from './surveillance/cases';
import { dayOf, TICKS_PER_DAY, TICKS_PER_WEEK } from './time';
import type { Action, Alert, DailyRecord, ResolvedDialog, ScenarioDef, TruthDailyRecord } from './types';

export interface CounterfactualRun {
  summary: TruthSummary;
  truthHistory: TruthDailyRecord[];
}

export function runCounterfactual(scenario: ScenarioDef, seed: number, untilTick: number): CounterfactualRun {
  const sim = createSim(scenario, seed, { ignoreGameOver: true });
  while (sim.state.status === 'running' && sim.state.tick < untilTick) sim.step();
  return { summary: truthSummary(sim.state), truthHistory: structuredClone(sim.state.truthHistory) };
}

export interface TimelineDay {
  day: number;
  real: TruthDailyRecord;
  counterfactual: TruthDailyRecord | null;
  /** Lo que veía el jugador ese día. */
  knownPositive: number;
  meters: DailyRecord['meters'];
}

export interface AlertReview {
  alert: Alert;
  /** Colonizaciones adquiridas reales en las 4 semanas anteriores. */
  realAcquisitionsBefore: number;
  verdict: 'truePositive' | 'falsePositive';
  /** Dónde caía la unidad en el funnel plot (acumulado conocido) cuando saltó la alerta. */
  funnelZone: 'within95' | 'between95and998' | 'beyond998';
}

export interface Debrief {
  result: GameResult;
  timeline: TimelineDay[];
  /** Portadores reales (incluidos los nunca detectados) frente a los detectados. */
  detection: { realCarriers: number; detectedCarriers: number; neverDetected: number };
  decisions: { tick: number; action: Action; rejected: string | null }[];
  alerts: AlertReview[];
  events: ResolvedDialog[];
}

function cumAt(history: readonly TruthDailyRecord[], day: number): number {
  if (day < 0) return 0;
  return history[Math.min(day, history.length - 1)]?.cumAcquired ?? 0;
}

export function buildDebrief(sim: Sim, cf?: CounterfactualRun): Debrief {
  const state = sim.state;
  const scenario = sim.scenario;
  const counterfactual = cf ?? runCounterfactual(scenario, state.seed, state.tick);
  const result = computeResult(state, scenario, counterfactual.summary);

  const timeline: TimelineDay[] = state.truthHistory.map((real, i) => ({
    day: real.day,
    real,
    counterfactual: counterfactual.truthHistory[i] ?? null,
    knownPositive: state.history[i]?.knownPositive ?? 0,
    meters: state.history[i]?.meters ?? state.meters,
  }));

  // Detección: pacientes que alguna vez fueron portadores frente a los que el laboratorio identificó.
  const everCarrier = new Set<string>();
  for (const p of [...Object.values(state.patients), ...state.departed])
    if (Object.values(p.carriage).some((c) => c.colonizedTick !== null)) everCarrier.add(p.id);
  const detected = new Set(
    Object.entries(state.lab.known)
      .filter(([, k]) => Object.values(k.status).some((s) => s === 'colonized' || s === 'infected'))
      .map(([id]) => id),
  );
  const detectedCarriers = [...everCarrier].filter((id) => detected.has(id)).length;

  // Decisiones con su resultado (aceptada o rechazada), a partir de los eventos registrados en el log.
  const decisions = state.actionLog.map((l) => ({
    tick: l.tick,
    action: l.action,
    rejected: l.rejected ?? null,
  }));

  // Alertas: ¿había transmisión real detrás? ¿qué decía el funnel plot en ese momento?
  const cases = detectedCases(state, scenario);
  const alerts: AlertReview[] = state.surveillance.alerts.map((alert) => {
    const day = dayOf(alert.tick);
    const realAcquisitionsBefore = cumAt(state.truthHistory, day) - cumAt(state.truthHistory, day - 28);
    const observed = cases.filter((c) => countsFor(c, alert.metric) && c.resultTick <= alert.tick).length;
    const weeks = state.surveillance.weeklyPatientTicks.slice(
      0,
      Math.floor((alert.tick + 1) / TICKS_PER_WEEK),
    );
    const pd = weeks.reduce((a, b) => a + b, 0) / TICKS_PER_DAY;
    const expected = (scenario.surveillance.referenceRates[alert.metric] * pd) / 1000;
    const ratio = expected > 0 ? observed / expected : 0;
    const funnelZone =
      expected <= 0 || ratio <= funnelLimit(expected, 0.975)
        ? 'within95'
        : ratio <= funnelLimit(expected, 0.999)
          ? 'between95and998'
          : 'beyond998';
    return {
      alert: structuredClone(alert),
      realAcquisitionsBefore,
      verdict: realAcquisitionsBefore > 0 ? 'truePositive' : 'falsePositive',
      funnelZone,
    };
  });

  return {
    result,
    timeline,
    detection: {
      realCarriers: everCarrier.size,
      detectedCarriers,
      neverDetected: everCarrier.size - detectedCarriers,
    },
    decisions,
    alerts,
    events: structuredClone(state.dialogs.resolved),
  };
}
