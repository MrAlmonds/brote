import { describe, expect, it } from 'vitest';
import { Rng } from '../src/engine/rng';
import {
  funnelLimit,
  gammaP,
  gammaQuantile,
  poissonCdf,
  poissonCI,
  poissonQuantile,
  poissonUpperTail,
  rateWithCI,
  standardizedRatio,
} from '../src/engine/surveillance/poisson';

describe('gamma incompleta regularizada', () => {
  it.each([
    [1, 1, 1 - Math.exp(-1)],
    [1, 3, 1 - Math.exp(-3)],
    [0.5, 1, 0.8427007929497149], // erf(1)
    [0.5, 0.25, 0.5204998778130465], // erf(0.5)
    [3, 2, 1 - Math.exp(-2) * (1 + 2 + 2)],
    [10, 15, 0.9301463393],
  ])('P(%f, %f)', (a, x, expected) => expect(gammaP(a, x)).toBeCloseTo(expected, 9));

  it('el cuantil invierte P', () => {
    for (const a of [0.5, 1, 4, 25, 120])
      for (const p of [0.001, 0.025, 0.5, 0.975, 0.999])
        expect(gammaP(a, gammaQuantile(p, a))).toBeCloseTo(p, 9);
  });
});

describe('IC exactos de Garwood (95%)', () => {
  // Valores de referencia de la tabla de límites exactos de Poisson (Garwood, 1936).
  it.each([
    [0, 0, 3.6889],
    [1, 0.0253, 5.5716],
    [2, 0.2422, 7.2247],
    [5, 1.6235, 11.6683],
    [10, 4.7954, 18.3904],
    [20, 12.2165, 30.8884],
    [50, 37.1112, 65.9192],
  ])('x = %i → [%f, %f]', (x, lo, hi) => {
    const ci = poissonCI(x);
    expect(ci.lower).toBeCloseTo(lo, 3);
    expect(ci.upper).toBeCloseTo(hi, 3);
  });

  it('IC del 99,8% más ancho que el del 95%', () => {
    const a = poissonCI(7, 0.95);
    const b = poissonCI(7, 0.998);
    expect(b.lower).toBeLessThan(a.lower);
    expect(b.upper).toBeGreaterThan(a.upper);
  });

  it('cobertura ≥ 95% (los IC exactos son conservadores)', () => {
    const r = Rng.from(1, 'coverage');
    for (const mu of [0.5, 3, 12]) {
      let inside = 0;
      const n = 4000;
      for (let i = 0; i < n; i++) {
        const ci = poissonCI(r.poisson(mu));
        if (ci.lower <= mu && mu <= ci.upper) inside++;
      }
      expect(inside / n).toBeGreaterThanOrEqual(0.94);
    }
  });

  it('tasa por 1.000 pacientes-día', () => {
    const est = rateWithCI(5, 2000);
    expect(est.rate).toBeCloseTo(2.5, 10);
    expect(est.ci.lower).toBeCloseTo(1.6235 / 2, 3);
    expect(est.ci.upper).toBeCloseTo(11.6683 / 2, 3);
  });

  it('SIR = O/E con IC exacto', () => {
    const s = standardizedRatio(10, 5);
    expect(s.ratio).toBe(2);
    expect(s.ci.lower).toBeCloseTo(4.7954 / 5, 3);
    expect(s.ci.upper).toBeCloseTo(18.3904 / 5, 3);
  });
});

describe('distribución de Poisson', () => {
  it('CDF', () => {
    expect(poissonCdf(2, 3)).toBeCloseTo(Math.exp(-3) * (1 + 3 + 4.5), 12);
    expect(poissonCdf(0, 0.12)).toBeCloseTo(Math.exp(-0.12), 12);
    expect(poissonUpperTail(2, 0.12)).toBeCloseTo(1 - Math.exp(-0.12) * 1.12, 12);
  });

  it('cuantil', () => {
    for (const mu of [0.1, 2, 9.5, 40])
      for (const p of [0.001, 0.025, 0.5, 0.975, 0.999]) {
        const r = poissonQuantile(p, mu);
        expect(poissonCdf(r, mu)).toBeGreaterThanOrEqual(p);
        if (r > 0) expect(poissonCdf(r - 1, mu)).toBeLessThan(p);
      }
  });
});

describe('límites del funnel plot', () => {
  it('se estrechan hacia 1 al crecer los esperados', () => {
    const Es = [1, 5, 20, 100, 1000];
    const up = Es.map((e) => funnelLimit(e, 0.999));
    const lo = Es.map((e) => funnelLimit(e, 0.001));
    for (let i = 1; i < Es.length; i++) {
      expect(up[i]!).toBeLessThan(up[i - 1]!);
      expect(lo[i]!).toBeGreaterThanOrEqual(lo[i - 1]!);
    }
    expect(up.at(-1)!).toBeCloseTo(1 + 3.09 / Math.sqrt(1000), 1);
  });

  it('el 99,8% contiene al 95%', () => {
    for (const e of [0.5, 2, 10, 50]) {
      expect(funnelLimit(e, 0.999)).toBeGreaterThan(funnelLimit(e, 0.975));
      expect(funnelLimit(e, 0.001)).toBeLessThanOrEqual(funnelLimit(e, 0.025));
    }
  });

  it('un hospital "en control" cae fuera del 95% ~5% de las veces', () => {
    const r = Rng.from(2, 'funnel');
    let out = 0;
    const n = 6000;
    for (let i = 0; i < n; i++) {
      const e = 5 + r.next() * 60;
      const ratio = r.poisson(e) / e;
      if (ratio > funnelLimit(e, 0.975) || ratio < funnelLimit(e, 0.025)) out++;
    }
    expect(out / n).toBeGreaterThan(0.03);
    expect(out / n).toBeLessThan(0.07);
  });
});
