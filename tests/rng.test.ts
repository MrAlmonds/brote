import { describe, expect, it } from 'vitest';
import { Rng, RngStreams, type RngState } from '../src/engine/rng';
import { lgamma } from '../src/engine/math';

const N = 200_000;

function sample(n: number, f: () => number): { mean: number; variance: number } {
  let s = 0,
    s2 = 0;
  for (let i = 0; i < n; i++) {
    const x = f();
    s += x;
    s2 += x * x;
  }
  const mean = s / n;
  return { mean, variance: s2 / n - mean * mean };
}

describe('RNG: reproducibilidad', () => {
  it('misma semilla y flujo → misma secuencia', () => {
    const a = Rng.from(42, 'x');
    const b = Rng.from(42, 'x');
    for (let i = 0; i < 1000; i++) expect(a.nextU32()).toBe(b.nextU32());
  });

  it('flujos distintos o semillas distintas → secuencias distintas', () => {
    const seq = (seed: number, name: string) => {
      const r = Rng.from(seed, name);
      return Array.from({ length: 8 }, () => r.nextU32());
    };
    expect(seq(42, 'a')).not.toEqual(seq(42, 'b'));
    expect(seq(42, 'a')).not.toEqual(seq(43, 'a'));
  });

  it('el estado vive en el objeto compartido y se puede reanudar', () => {
    const states: Record<string, RngState> = {};
    const streams = new RngStreams(7, states);
    const r1 = streams.stream('s');
    r1.nextU32();
    const copy = structuredClone(states);
    const expected = r1.nextU32();
    const resumed = new RngStreams(7, copy).stream('s');
    expect(resumed.nextU32()).toBe(expected);
  });

  it('derive no altera los flujos con estado', () => {
    const states: Record<string, RngState> = {};
    const streams = new RngStreams(7, states);
    const before = streams.stream('s').nextU32();
    streams.derive('patient:3').next();
    const fresh = new RngStreams(7, {});
    expect(fresh.stream('s').nextU32()).toBe(before);
    expect(streams.derive('patient:3').next()).toBe(fresh.derive('patient:3').next());
  });
});

describe('RNG: distribuciones', () => {
  const r = Rng.from(2026, 'dist');

  it('uniforme en [0, 1) con media 1/2 y varianza 1/12', () => {
    let min = 1,
      max = 0;
    const { mean, variance } = sample(N, () => {
      const x = r.next();
      min = Math.min(min, x);
      max = Math.max(max, x);
      return x;
    });
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThan(1);
    expect(mean).toBeCloseTo(0.5, 2);
    expect(variance).toBeCloseTo(1 / 12, 2);
  });

  it.each([0.075, 3, 12, 50, 400])('Poisson(%f): media ≈ varianza ≈ λ', (lambda) => {
    const { mean, variance } = sample(N, () => r.poisson(lambda));
    const se = Math.sqrt(lambda / N);
    expect(Math.abs(mean - lambda)).toBeLessThan(5 * se);
    expect(variance / lambda).toBeGreaterThan(0.97);
    expect(variance / lambda).toBeLessThan(1.03);
  });

  it('normal estándar', () => {
    const { mean, variance } = sample(N, () => r.normal());
    expect(mean).toBeCloseTo(0, 1);
    expect(variance).toBeCloseTo(1, 1);
  });

  it('lognormal: la mediana es la indicada', () => {
    const xs = Array.from({ length: 20_001 }, () => r.lognormal(4, 0.8)).sort((a, b) => a - b);
    expect(xs[10_000]!).toBeGreaterThan(3.85);
    expect(xs[10_000]!).toBeLessThan(4.15);
  });

  it('weighted respeta las proporciones', () => {
    const counts = [0, 0, 0];
    for (let i = 0; i < N; i++) counts[r.weighted([0.2, 0.5, 0.3])]!++;
    expect(counts[0]! / N).toBeCloseTo(0.2, 2);
    expect(counts[1]! / N).toBeCloseTo(0.5, 2);
    expect(counts[2]! / N).toBeCloseTo(0.3, 2);
  });
});

describe('lgamma', () => {
  it.each([
    [1, 0],
    [2, 0],
    [5, Math.log(24)],
    [0.5, Math.log(Math.sqrt(Math.PI))],
    [101, 363.73937555556347], // ln(100!)
  ])('lgamma(%f)', (x, expected) => expect(lgamma(x)).toBeCloseTo(expected, 9));
});
