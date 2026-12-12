// Borrador de la regla de alerta del formulario. Puro (sin DOM).

import type { AlertRule, SurveillanceMetric } from '../engine';

/** Regla con todos los parámetros, para poder cambiar de método sin perder los del otro. */
export interface Draft {
  method: AlertRule['method'];
  metric: SurveillanceMetric;
  alpha: number;
  minCases: number;
  shiftRatio: number;
  h: number;
}

export function toDraft(r: AlertRule): Draft {
  return r.method === 'threshold'
    ? { method: r.method, metric: r.metric, alpha: r.alpha, minCases: r.minCases, shiftRatio: 2, h: 4 }
    : { method: r.method, metric: r.metric, alpha: 0.05, minCases: 2, shiftRatio: r.shiftRatio, h: r.h };
}

export function toRule(d: Draft): AlertRule {
  return d.method === 'threshold'
    ? { method: 'threshold', metric: d.metric, alpha: d.alpha, minCases: d.minCases }
    : { method: 'cusum', metric: d.metric, shiftRatio: d.shiftRatio, h: d.h };
}
