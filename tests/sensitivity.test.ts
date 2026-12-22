import { describe, expect, it } from 'vitest';
import { Rng } from '../src/engine/rng';
import { createSim } from '../src/engine/sim';
import { scenarios } from '../src/scenarios';
import { poissonFit } from '../tools/poissonRegression';
import { factorsOf, perturb, scaled } from '../tools/sensitivity';

describe('regresión de Poisson', () => {
  it('recupera los coeficientes con los que se generaron los datos, también con sobredispersión', () => {
    const rng = Rng.from(5, 'test');
    const beta = [1.2, 0.8, -0.5, 0];
    const X: number[][] = [];
    const y: number[] = [];
    for (let i = 0; i < 3000; i++) {
      const x = [1, rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5];
      const mu = Math.exp(x.reduce((a, v, j) => a + v * beta[j]!, 0));
      X.push(x);
      // Cada unidad con su propio nivel (0,4 o 1,6): la varianza es mucho mayor que la media.
      y.push(rng.poisson(mu * (rng.next() < 0.5 ? 0.4 : 1.6)));
    }
    const fit = poissonFit(X, y);
    beta.forEach((b, j) => {
      expect(Math.abs(fit.beta[j]! - b), `β${j}`).toBeLessThan(3.5 * fit.se(j));
      expect(fit.se(j)).toBeGreaterThan(0);
      expect(fit.se(j)).toBeLessThan(0.15);
    });
  });

  it('avisa si dos columnas son la misma', () => {
    expect(() =>
      poissonFit(
        [
          [1, 2, 2],
          [1, 3, 3],
          [1, 5, 5],
          [1, 7, 7],
        ],
        [1, 2, 3, 4],
      ),
    ).toThrow(/singular/);
  });
});

describe('parámetros del análisis de sensibilidad', () => {
  it('una probabilidad alta se mueve por su complementaria y los tiempos enteros siguen siéndolo', () => {
    expect(scaled(0.2, 1.5, false)).toBeCloseTo(0.3);
    expect(scaled(0.95, 1.5, false)).toBeCloseTo(1 - 0.05 / 1.5);
    expect(scaled(0.95, 1 / 1.5, false)).toBeLessThan(1);
    expect(scaled(48, 1.3, true)).toBe(62);
    expect(scaled(2, 0.1, true)).toBe(1);
  });

  for (const sc of Object.values(scenarios))
    it(`${sc.id}: varía lo epidemiológico, no el diseño, y no toca el escenario original`, () => {
      const factors = factorsOf(sc);
      const paths = factors.map((f) => f.path);
      expect(factors.length).toBeGreaterThan(90);
      expect(new Set(paths).size).toBe(paths.length);
      expect(paths).toContain('pathogens.0.transmission.patientToHands');
      expect(paths.some((p) => /costs|amplification|meters|scoring|shifts/.test(p))).toBe(false);
      const before = JSON.stringify(sc);
      const other = perturb(
        sc,
        factors,
        factors.map((_, i) => (i % 2 ? 1.5 : 1 / 1.5)),
      );
      expect(JSON.stringify(sc)).toBe(before);
      expect(JSON.stringify(other)).not.toBe(before);
      // Con todo cambiado, la partida se puede jugar igual.
      const sim = createSim(other, 3, { ignoreGameOver: true });
      sim.run(10 * 24);
      expect(sim.state.tick).toBe(240);
      // Sin cambios (multiplicador 1), el escenario es el mismo.
      expect(
        JSON.stringify(
          perturb(
            sc,
            factors,
            factors.map(() => 1),
          ),
        ),
      ).toBe(before);
    });
});
