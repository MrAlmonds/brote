import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { acquisitionGrid, readSir } from '../src/ui/charts/data';
import {
  heatColor,
  linePath,
  linearScale,
  logScale,
  logTicks,
  niceStep,
  niceTicks,
} from '../src/ui/charts/scale';
import { toRule } from '../src/ui/alertRule';

describe('escalas', () => {
  it('lineal: extremos e inversión del eje y', () => {
    const y = linearScale([0, 10], [100, 0]);
    expect(y(0)).toBe(100);
    expect(y(10)).toBe(0);
    expect(y(5)).toBe(50);
  });

  it('logarítmica: décadas equidistantes', () => {
    const x = logScale([0.1, 10], [0, 200]);
    expect(x(0.1)).toBeCloseTo(0);
    expect(x(1)).toBeCloseTo(100);
    expect(x(10)).toBeCloseTo(200);
  });

  it('pasos y marcas «bonitos»', () => {
    expect(niceStep(10, 4)).toBe(5);
    expect(niceStep(0.9, 4)).toBe(0.5);
    expect(niceTicks(13, 4)).toEqual({ max: 15, ticks: [0, 5, 10, 15] });
    expect(niceTicks(0, 4).max).toBeGreaterThan(0);
    expect(niceTicks(2, 4, 1)).toEqual({ max: 2, ticks: [0, 1, 2] }); // recuentos: sin medios pacientes
    expect(logTicks(0.25, 12)).toEqual([0.5, 1, 2, 5, 10]);
  });

  it('la polilínea se corta en los valores no finitos', () => {
    expect(
      linePath([
        [0, 0],
        [1, 1],
        [NaN, 2],
        [3, 3],
      ]),
    ).toBe('M0,0L1,1M3,3');
  });

  it('el mapa de calor va de la superficie al rojo', () => {
    expect(heatColor(0)).toBe('#e6e3f3');
    expect(heatColor(1)).toBe('#f0785f');
    expect(heatColor(2)).toBe('#f0785f');
  });
});

describe('lectura del SIR', () => {
  it('por encima o por debajo solo si el IC excluye el 1', () => {
    expect(readSir(2.5, 1.2, 4)).toBe('above');
    expect(readSir(0.3, 0.1, 0.8)).toBe('below');
    expect(readSir(1.5, 0.6, 3)).toBe('compatible');
    expect(readSir(NaN, NaN, NaN)).toBe('none');
  });
});

describe('mapa de calor de adquisiciones', () => {
  const sim = createSim(uciKpc, 7);
  sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
  sim.run(TICKS_PER_DAY * 35);
  const v = sim.getView();
  const beds = v.beds.map((b) => b.id);
  const grid = acquisitionGrid(v.surveillance.cases, v.lab.results, beds, 12);

  it('cuenta exactamente las adquisiciones detectadas de la vigilancia', () => {
    const acquired = v.surveillance.cases.filter((c) => c.kind === 'carrier' && c.acquired).length;
    const total = grid.counts.flat().reduce((a, b) => a + b, 0);
    expect(total).toBe(acquired);
    expect(grid.counts).toHaveLength(beds.length);
    expect(grid.counts.every((r) => r.length === 12)).toBe(true);
    expect(grid.max).toBe(Math.max(0, ...grid.counts.flat()));
  });
});

describe('regla de alerta', () => {
  it('construye una regla válida para cada método', () => {
    const base = { metric: 'acquisition' as const, alpha: 0.01, minCases: 3, shiftRatio: 2, h: 4 };
    expect(toRule({ ...base, method: 'threshold' })).toEqual({
      method: 'threshold',
      metric: 'acquisition',
      alpha: 0.01,
      minCases: 3,
    });
    expect(toRule({ ...base, method: 'cusum' })).toEqual({
      method: 'cusum',
      metric: 'acquisition',
      shiftRatio: 2,
      h: 4,
    });
  });

  it('el motor la acepta y la expone en la vista', () => {
    const sim = createSim(uciKpc, 1);
    const rule = toRule({
      method: 'cusum',
      metric: 'infection',
      alpha: 0.05,
      minCases: 2,
      shiftRatio: 3,
      h: 5,
    });
    sim.dispatch({ type: 'setAlertRule', rule });
    sim.run(2);
    expect(sim.getView().surveillance.alertRule).toEqual(rule);
  });
});
