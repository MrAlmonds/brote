// Estadística de Poisson exacta, sin dependencias.
//
// - Función gamma incompleta regularizada (serie + fracción continua de Lentz).
// - Cuantiles de la gamma por bisección robusta.
// - IC exacto de Garwood (1936) para un recuento de Poisson:
//     inferior = Gamma⁻¹(α/2; x),  superior = Gamma⁻¹(1 − α/2; x + 1)
// - Límites de control del funnel plot para Poisson con interpolación de Spiegelhalter (2005),
//   para que las curvas sean suaves aunque la distribución sea discreta.

import { lgamma } from '../math';

const EPS = 1e-15;
const FPMIN = 1e-300;
const MAX_ITER = 10_000;

/** P(a, x): gamma incompleta inferior regularizada. */
export function gammaP(a: number, x: number): number {
  if (a <= 0) throw new Error('gammaP: a debe ser > 0');
  if (x <= 0) return 0;
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 0; n < MAX_ITER; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    return Math.min(1, sum * Math.exp(-x + a * Math.log(x) - lgamma(a)));
  }
  return 1 - gammaQContinuedFraction(a, x);
}

/** Q(a, x) = 1 − P(a, x). */
export function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) return 1 - gammaP(a, x);
  return gammaQContinuedFraction(a, x);
}

function gammaQContinuedFraction(a: number, x: number): number {
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < MAX_ITER; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return Math.max(0, Math.exp(-x + a * Math.log(x) - lgamma(a)) * h);
}

/** Cuantil de la distribución Gamma(forma a, escala 1): x tal que P(a, x) = p. */
export function gammaQuantile(p: number, a: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return Infinity;
  let lo = 0;
  let hi = Math.max(1, a);
  while (gammaP(a, hi) < p) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (gammaP(a, mid) < p) lo = mid;
    else hi = mid;
    if (hi - lo <= 1e-12 * Math.max(1, hi)) break;
  }
  return (lo + hi) / 2;
}

export interface Interval {
  lower: number;
  upper: number;
}

/** IC exacto de Garwood para un recuento de Poisson observado x. */
export function poissonCI(x: number, level = 0.95): Interval {
  if (x < 0 || !Number.isInteger(x)) throw new Error('poissonCI: x debe ser un entero ≥ 0');
  const key = `${x}|${level}`;
  let ci = ciCache.get(key);
  if (!ci) {
    const alpha = 1 - level;
    ci = {
      lower: x === 0 ? 0 : gammaQuantile(alpha / 2, x),
      upper: gammaQuantile(1 - alpha / 2, x + 1),
    };
    if (ciCache.size > 5_000) ciCache.clear();
    ciCache.set(key, ci);
  }
  return { ...ci };
}

/** Memoria de IC ya calculados (función pura; x suele ser un recuento pequeño). */
const ciCache = new Map<string, Interval>();

export interface RateEstimate {
  count: number;
  exposure: number;
  /** Tasa por `per` unidades de exposición (p. ej. por 1.000 pacientes-día). */
  rate: number;
  ci: Interval;
}

/** Tasa con IC exacto: x casos en `exposure` (p. ej. pacientes-día), expresada por `per`. */
export function rateWithCI(x: number, exposure: number, per = 1000, level = 0.95): RateEstimate {
  if (exposure <= 0) return { count: x, exposure, rate: NaN, ci: { lower: NaN, upper: NaN } };
  const ci = poissonCI(x, level);
  const k = per / exposure;
  return { count: x, exposure, rate: x * k, ci: { lower: ci.lower * k, upper: ci.upper * k } };
}

export interface RatioEstimate {
  observed: number;
  expected: number;
  /** Razón O/E (SIR). */
  ratio: number;
  ci: Interval;
}

/** Razón estandarizada (SIR) O/E con IC exacto (E se trata como fijo). */
export function standardizedRatio(observed: number, expected: number, level = 0.95): RatioEstimate {
  if (expected <= 0) return { observed, expected, ratio: NaN, ci: { lower: NaN, upper: NaN } };
  const ci = poissonCI(observed, level);
  return {
    observed,
    expected,
    ratio: observed / expected,
    ci: { lower: ci.lower / expected, upper: ci.upper / expected },
  };
}

/** P(X ≤ k) para X ~ Poisson(mu). */
export function poissonCdf(k: number, mu: number): number {
  if (k < 0) return 0;
  if (mu <= 0) return 1;
  return gammaQ(Math.floor(k) + 1, mu);
}

/** P(X ≥ x) para X ~ Poisson(mu). */
export function poissonUpperTail(x: number, mu: number): number {
  if (x <= 0) return 1;
  return 1 - poissonCdf(x - 1, mu);
}

/** Menor r tal que P(X ≤ r) ≥ p. */
export function poissonQuantile(p: number, mu: number): number {
  if (mu <= 0) return 0;
  let r = Math.max(0, Math.floor(mu + Math.sqrt(mu) * (p < 0.5 ? -4 : 0)));
  while (r > 0 && poissonCdf(r - 1, mu) >= p) r--;
  while (poissonCdf(r, mu) < p) r++;
  return r;
}

/**
 * Límite de control del funnel plot para la razón O/E con E esperados,
 * en la probabilidad p (p. ej. 0,975 y 0,025 para el 95%; 0,999 y 0,001 para el 99,8%).
 * Interpolación de Spiegelhalter (2005) entre los valores discretos.
 */
export function funnelLimit(expected: number, p: number): number {
  if (expected <= 0) return NaN;
  // Función pura y cara: se memoriza (la vista la pide cientos de veces con los mismos valores).
  const key = `${expected}|${p}`;
  const hit = limitCache.get(key);
  if (hit !== undefined) return hit;
  if (limitCache.size > 20_000) limitCache.clear();
  const value = computeFunnelLimit(expected, p);
  limitCache.set(key, value);
  return value;
}

const limitCache = new Map<string, number>();

function computeFunnelLimit(expected: number, p: number): number {
  const r = poissonQuantile(p, expected);
  const fr = poissonCdf(r, expected);
  const fr1 = poissonCdf(r - 1, expected);
  const alpha = fr - fr1 > 0 ? (fr - p) / (fr - fr1) : 0;
  return Math.max(0, r - alpha) / expected;
}
