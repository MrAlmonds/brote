// Alertas automáticas semanales (SPEC §3.5).
//
// Se evalúan al cerrar cada semana con los casos INFORMADOS esa semana (fecha de resultado),
// como hace un sistema de vigilancia real. La basal es la tasa de referencia × pacientes-día de la semana.
//   - Umbral: alerta si hay ≥ minCases y P(X ≥ observados | basal) < alpha.
//   - CUSUM de Poisson: S = max(0, S + x − k), k = (μ1 − μ0) / ln(μ1/μ0), μ1 = shiftRatio·μ0; alerta si S ≥ h.
// Generan falsos positivos realistas (azar, falsos positivos del cribado, importados detectados tarde).

import { TICKS_PER_DAY, TICKS_PER_WEEK } from '../time';
import type { Alert, AlertRule, ScenarioDef, SimEvent, SimState } from '../types';
import { countsFor, detectedCases } from './cases';
import { poissonUpperTail } from './poisson';

export function cusumReference(mu0: number, shiftRatio: number): number {
  const mu1 = mu0 * shiftRatio;
  return (mu1 - mu0) / Math.log(mu1 / mu0);
}

export interface WeekEvaluation {
  observed: number;
  expected: number;
  statistic: number;
  alert: boolean;
  cusum: number;
}

/** Evalúa una semana con una regla dada (función pura, reutilizable en tests y en la UI). */
export function evaluateWeek(
  rule: AlertRule,
  observed: number,
  expected: number,
  cusum: number,
): WeekEvaluation {
  if (rule.method === 'threshold') {
    const p = poissonUpperTail(observed, expected);
    return { observed, expected, statistic: p, alert: observed >= rule.minCases && p < rule.alpha, cusum };
  }
  const k = expected > 0 ? cusumReference(expected, rule.shiftRatio) : 0;
  const s = Math.max(0, cusum + observed - k);
  const alert = s >= rule.h;
  return { observed, expected, statistic: s, alert, cusum: alert ? 0 : s };
}

/** Se llama al terminar el último tick de una semana. */
export function evaluateAlerts(
  state: SimState,
  scenario: ScenarioDef,
  week: number,
  tick: number,
  events: SimEvent[],
): void {
  const sv = state.surveillance;
  const rule = sv.alertRule;
  const from = week * TICKS_PER_WEEK;
  const to = from + TICKS_PER_WEEK;
  const observed = detectedCases(state, scenario).filter(
    (c) => countsFor(c, rule.metric) && c.resultTick >= from && c.resultTick < to,
  ).length;
  const patientDays = (sv.weeklyPatientTicks[week] ?? 0) / TICKS_PER_DAY;
  const expected = (scenario.surveillance.referenceRates[rule.metric] * patientDays) / 1000;
  const ev = evaluateWeek(rule, observed, expected, sv.cusum);
  sv.cusum = ev.cusum;
  if (!ev.alert) return;
  const alert: Alert = {
    id: `AL${String(sv.nextAlertId++).padStart(3, '0')}`,
    tick,
    week,
    metric: rule.metric,
    method: rule.method,
    observed,
    expected,
    statistic: ev.statistic,
  };
  sv.alerts.push(alert);
  events.push({ type: 'alert', tick, alert: structuredClone(alert) });
}
