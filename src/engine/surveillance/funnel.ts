// Hospitales de referencia sintéticos y curvas de control del funnel plot.

import type { Rng } from '../rng';
import type { ReferenceHospital, ScenarioDef, SurveillanceMetric } from '../types';
import { funnelLimit } from './poisson';

/**
 * Genera los hospitales de referencia (una vez por partida, en su propio flujo de RNG).
 * Cada uno tiene su propio "nivel" θ ~ Gamma(k, 1/k) (media 1): heterogeneidad real entre centros,
 * así que algunos caen fuera de los límites de Poisson aunque nadie esté haciendo nada raro.
 */
export function generateReferenceHospitals(scenario: ScenarioDef, rng: Rng): ReferenceHospital[] {
  const def = scenario.surveillance;
  const { count, patientDays, overdispersionShape } = def.referenceHospitals;
  return Array.from({ length: count }, (_, i) => {
    const pd = Math.round(patientDays.min + rng.next() * (patientDays.max - patientDays.min));
    const theta = rng.gamma(overdispersionShape, 1 / overdispersionShape);
    const observed = {} as Record<SurveillanceMetric, number>;
    for (const m of ['acquisition', 'infection'] as const) {
      observed[m] = rng.poisson((def.referenceRates[m] * pd * theta) / 1000);
    }
    return { id: `H${String(i + 1).padStart(2, '0')}`, patientDays: pd, observed };
  });
}

export interface FunnelLimits {
  expected: number[];
  lower95: number[];
  upper95: number[];
  lower998: number[];
  upper998: number[];
}

/** Curvas de control en una rejilla logarítmica de esperados. */
export function funnelLimits(minExpected: number, maxExpected: number, points = 48): FunnelLimits {
  // Extremos redondeados a medias potencias de 2: la rejilla cambia poco y los límites se reutilizan.
  const lo = Math.floor(2 * Math.log2(Math.max(0.05, minExpected))) / 2;
  const hi = Math.ceil(2 * Math.log2(Math.max(minExpected * 1.5, maxExpected))) / 2;
  const expected = Array.from({ length: points }, (_, i) => 2 ** (lo + ((hi - lo) * i) / (points - 1)));
  return {
    expected,
    lower95: expected.map((e) => funnelLimit(e, 0.025)),
    upper95: expected.map((e) => funnelLimit(e, 0.975)),
    lower998: expected.map((e) => funnelLimit(e, 0.001)),
    upper998: expected.map((e) => funnelLimit(e, 0.999)),
  };
}

/** ¿Dónde cae un punto respecto a los límites? */
export function funnelZone(observed: number, expected: number): 'within' | 'warning' | 'alarm' | 'low' {
  if (expected <= 0) return 'within';
  const ratio = observed / expected;
  if (ratio > funnelLimit(expected, 0.999)) return 'alarm';
  if (ratio > funnelLimit(expected, 0.975)) return 'warning';
  if (ratio < funnelLimit(expected, 0.025)) return 'low';
  return 'within';
}
