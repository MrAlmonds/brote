// Panel de vigilancia: lo que ve el jugador (SPEC §3.5). Todo se calcula a partir de los
// resultados de laboratorio entregados; nunca del estado real.

import type { Rng } from '../rng';
import { TICKS_PER_DAY, weekOf } from '../time';
import type {
  Action,
  Alert,
  AlertRule,
  ScenarioDef,
  SimState,
  SurveillanceMetric,
  SurveillanceState,
} from '../types';
import { countsFor, detectedCases, type DetectedCase } from './cases';
import { funnelLimits, funnelZone, generateReferenceHospitals, type FunnelLimits } from './funnel';
import { rateWithCI, standardizedRatio, type RateEstimate, type RatioEstimate } from './poisson';

export { evaluateAlerts, evaluateWeek, cusumReference } from './alerts';
export { detectedCases, countsFor, type DetectedCase } from './cases';
export * from './poisson';
export { funnelLimits, funnelZone } from './funnel';

export function createSurveillanceState(scenario: ScenarioDef, rng: Rng): SurveillanceState {
  return {
    weeklyPatientTicks: [],
    referenceHospitals: generateReferenceHospitals(scenario, rng),
    alertRule: structuredClone(scenario.surveillance.defaultAlertRule),
    cusum: 0,
    alerts: [],
    nextAlertId: 1,
  };
}

export function applySurveillanceAction(state: SimState, action: Action): string | null {
  if (action.type !== 'setAlertRule') return 'notSurveillanceAction';
  const r = action.rule;
  const valid =
    r.method === 'threshold' ? r.alpha > 0 && r.alpha < 1 && r.minCases >= 1 : r.shiftRatio > 1 && r.h > 0;
  if (!valid) return 'invalidRule';
  state.surveillance.alertRule = structuredClone(r);
  state.surveillance.cusum = 0;
  return null;
}

export interface WeekPoint {
  week: number;
  patientDays: number;
  /** La semana en curso está incompleta (y sus casos pueden aumentar al llegar resultados). */
  partial: boolean;
  /** Portadores detectados (todos, incluidos los presentes al ingreso). */
  carriers: RateEstimate;
  /** Portadores adquiridos en la unidad (colonización + infección). */
  acquisition: RateEstimate;
  /** Infecciones adquiridas en la unidad. */
  infection: RateEstimate;
}

export interface FunnelPoint {
  id: string;
  expected: number;
  observed: number;
  ratio: number;
  zone: ReturnType<typeof funnelZone>;
}

export interface FunnelView {
  metric: SurveillanceMetric;
  hospitals: FunnelPoint[];
  unit: FunnelPoint;
  limits: FunnelLimits;
}

export interface SurveillanceView {
  weeks: WeekPoint[];
  /** SIR acumulado de la unidad en lo que va de partida. */
  sir: Record<SurveillanceMetric, RatioEstimate>;
  funnel: Record<SurveillanceMetric, FunnelView>;
  alerts: Alert[];
  alertRule: AlertRule;
  cases: DetectedCase[];
  referenceRates: Record<SurveillanceMetric, number>;
}

const METRICS: readonly SurveillanceMetric[] = ['acquisition', 'infection'];

export function buildSurveillanceView(state: SimState, scenario: ScenarioDef): SurveillanceView {
  const sv = state.surveillance;
  const cases = detectedCases(state, scenario);
  const currentWeek = weekOf(state.tick);
  const refRates = scenario.surveillance.referenceRates;

  const weeks: WeekPoint[] = [];
  for (let w = 0; w < sv.weeklyPatientTicks.length; w++) {
    const pd = sv.weeklyPatientTicks[w]! / TICKS_PER_DAY;
    const inWeek = cases.filter((c) => weekOf(c.takenTick) === w);
    weeks.push({
      week: w,
      patientDays: pd,
      partial: w >= currentWeek,
      carriers: rateWithCI(inWeek.filter((c) => c.kind === 'carrier').length, pd),
      acquisition: rateWithCI(inWeek.filter((c) => countsFor(c, 'acquisition')).length, pd),
      infection: rateWithCI(inWeek.filter((c) => countsFor(c, 'infection')).length, pd),
    });
  }

  const totalPd = sv.weeklyPatientTicks.reduce((a, b) => a + b, 0) / TICKS_PER_DAY;
  const sir = {} as Record<SurveillanceMetric, RatioEstimate>;
  const funnel = {} as Record<SurveillanceMetric, FunnelView>;
  for (const m of METRICS) {
    const observed = cases.filter((c) => countsFor(c, m)).length;
    const expected = (refRates[m] * totalPd) / 1000;
    sir[m] = standardizedRatio(observed, expected);

    const hospitals: FunnelPoint[] = sv.referenceHospitals.map((h) => {
      const e = (refRates[m] * h.patientDays) / 1000;
      return {
        id: h.id,
        expected: e,
        observed: h.observed[m],
        ratio: h.observed[m] / e,
        zone: funnelZone(h.observed[m], e),
      };
    });
    const unit: FunnelPoint = {
      id: 'unit',
      expected,
      observed,
      ratio: expected > 0 ? observed / expected : NaN,
      zone: funnelZone(observed, expected),
    };
    const all = [...hospitals.map((h) => h.expected), expected].filter((e) => e > 0);
    funnel[m] = {
      metric: m,
      hospitals,
      unit,
      limits: funnelLimits(Math.min(...all) * 0.8, Math.max(...all) * 1.2),
    };
  }

  return {
    weeks,
    sir,
    funnel,
    alerts: structuredClone(sv.alerts),
    alertRule: structuredClone(sv.alertRule),
    cases,
    referenceRates: { ...refRates },
  };
}
