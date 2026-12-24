// El edificio: la obra de fuera (Aspergillus por el aire) y la red de agua caliente (Legionella).
// Comprueba que las medidas hacen lo que dicen, que el jugador solo ve lo que se ha medido y que el
// registro de acciones sigue reproduciendo la partida igual.

import { describe, expect, it } from 'vitest';
import { buildDebrief, createSim, replay, type Sim } from '../src/engine';
import { worksToday } from '../src/engine/building';
import { oncoAspergillus } from '../src/scenarios';
import { oncoAir } from '../src/scenarios/onco-aspergillus/rules';

const truth = (sim: Sim) => sim.getTruth() as Sim['state'];

/** Juega la partida entera; `act` puede dar órdenes en cada tick. */
function play(seed: number, act?: (sim: Sim) => void): Sim {
  const sim = createSim(oncoAspergillus, seed);
  while (sim.state.status === 'running') {
    act?.(sim);
    sim.step();
  }
  return sim;
}

describe('aire y agua del edificio', () => {
  it('la obra solo remueve tierra dentro de su ventana', () => {
    const { fromDay, toDay } = oncoAir.works;
    expect(worksToday(oncoAir, (fromDay - 1) * 24)).toBe(false);
    expect(worksToday(oncoAir, fromDay * 24)).toBe(true);
    expect(worksToday(oncoAir, toDay * 24)).toBe(true);
    expect(worksToday(oncoAir, (toDay + 1) * 24)).toBe(false);
  });

  it('sin hacer nada, la obra sube las esporas y deja casos por el aire', () => {
    const sim = play(7);
    const b = truth(sim).building!;
    expect(b.peakSpores).toBeGreaterThan(oncoAir.baseline);
    expect(b.airCases).toBeGreaterThan(0);
    expect(truth(sim).stats.acquisitions.air).toBe(b.airCases);
  });

  it('sellar la obra y cambiar los filtros evitan la mayoría de los casos por el aire', () => {
    let sealed = 0;
    let open = 0;
    for (const seed of [7, 11, 23]) {
      const loose = truth(play(seed)).building!.airCases;
      const safe = truth(
        play(seed, (sim) => {
          if (sim.state.tick === 0) {
            sim.dispatch({ type: 'sealWorks' });
            sim.dispatch({ type: 'upgradeFilters' });
          }
        }),
      ).building!;
      expect(safe.sealed).toBe(true);
      expect(safe.hepa).toBe(true);
      expect(safe.airCases).toBeLessThanOrEqual(loose);
      sealed += safe.airCases;
      open += loose;
    }
    expect(sealed * 2).toBeLessThan(open);
  });

  it('la red de agua se coloniza sola y las purgas la bajan', () => {
    const quiet = truth(play(3)).building!;
    expect(quiet.legionella).toBeGreaterThan(0.5);
    expect(quiet.waterCases).toBeGreaterThan(0);
    let next = 0;
    const flushed = truth(
      play(3, (sim) => {
        if (sim.state.tick >= next) {
          sim.dispatch({ type: 'flushWater' });
          next = sim.state.tick + 21 * 24;
        }
      }),
    ).building!;
    expect(flushed.flushes).toBeGreaterThan(2);
    expect(flushed.legionella).toBeLessThan(quiet.legionella);
    expect(flushed.waterCases).toBeLessThan(quiet.waterCases);
  });

  it('la vista solo enseña lo que se ha hecho y lo último que se midió', () => {
    const sim = createSim(oncoAspergillus, 5);
    sim.run(24 * 30);
    const view = sim.getView().building!;
    expect(view.measured).toBeNull();
    expect(view.protectedBeds.total).toBe(6);
    expect(Object.keys(view)).not.toContain('legionella');
    expect(Object.keys(view)).not.toContain('spores');
    sim.dispatch({ type: 'flushWater' });
    sim.step();
    expect(sim.getView().building!.daysSinceFlush).toBe(0);
  });

  it('las acciones del edificio se registran y la partida se reproduce igual', () => {
    const sim = play(9, (s) => {
      if (s.state.tick === 48) s.dispatch({ type: 'sealWorks' });
      if (s.state.tick === 72) s.dispatch({ type: 'upgradeFilters' });
      if (s.state.tick === 96) s.dispatch({ type: 'flushWater' });
    });
    const log = truth(sim).actionLog;
    expect(log.filter((a) => a.action.type === 'sealWorks')).toHaveLength(1);
    const again = replay(oncoAspergillus, 9, log, truth(sim).tick);
    expect((again.getTruth() as Sim['state']).building).toEqual(truth(sim).building);
  });

  it('el informe final cuenta el aire y el agua de verdad', () => {
    const sim = play(13);
    const d = buildDebrief(sim);
    expect(d.building).not.toBeNull();
    expect(d.building!.airCases + d.building!.waterCases).toBeGreaterThan(0);
    expect(d.building!.protectedDays).toBeGreaterThan(0);
    expect(d.building!.spores.peak).toBeGreaterThanOrEqual(d.building!.spores.final);
  });
});
