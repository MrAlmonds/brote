import { describe, expect, it } from 'vitest';
import {
  buildDebrief,
  createSim,
  filmReel,
  playStrategy,
  runCounterfactual,
  WARD_ROUTES,
  type FilmReel,
  type Sim,
} from '../src/engine';
import { cirugiaIsq, geriatriaCdiff, medicinaSarm, uciKpc } from '../src/scenarios';

const reelOf = (sim: Sim): FilmReel => filmReel(sim.state, sim.scenario.pathogens[0]!.id);

const cases = [
  { sc: uciKpc, seed: 42, strategy: 'nothing' },
  { sc: medicinaSarm, seed: 7, strategy: 'reasonable' },
  { sc: geriatriaCdiff, seed: 1, strategy: 'nothing' },
  { sc: cirugiaIsq, seed: 7, strategy: 'expert' },
] as const;

describe('la película del brote (motor)', () => {
  it.each(cases)('$sc.id: reconstruye cada contagio con su cama, su origen y su momento', (c) => {
    const sim = playStrategy(c.sc, c.seed, c.strategy, Infinity, createSim);
    const reel = reelOf(sim);
    const { acquisitions } = sim.state.stats;
    const caught = reel.carriers.filter((x) => WARD_ROUTES.has(x.route));
    // Tantos contagios como cuenta el motor, ni uno más.
    expect(caught.length).toBe(
      acquisitions.hands + acquisitions.environment + acquisitions.sink + acquisitions.equipment,
    );
    expect(caught.length).toBeGreaterThan(0);
    for (const x of reel.carriers) {
      // Estaba en esa cama en ese momento.
      expect(
        reel.stays.some(
          (s) =>
            s.patientId === x.patientId &&
            s.bedId === x.bedId &&
            s.from <= x.tick &&
            x.tick <= (s.to ?? reel.endTick),
        ),
        `${x.patientId} en ${x.bedId} a la hora ${x.tick}`,
      ).toBe(true);
      expect(x.from === null).toBe(x.fromBed === null);
      if (x.route === 'hands') expect(x.staff?.name).toBeTruthy();
      if (!WARD_ROUTES.has(x.route)) expect(x.from).toBeNull();
      for (const t of [x.infectedTick, x.knownTick, x.clearedTick])
        if (t !== null) expect(t).toBeGreaterThanOrEqual(x.tick);
    }
    // En orden, y quien se lo pasó ya lo llevaba.
    reel.carriers.forEach((x, i) => {
      if (i > 0) expect(x.tick).toBeGreaterThanOrEqual(reel.carriers[i - 1]!.tick);
      if (x.from) expect(reel.carriers.findIndex((p) => p.patientId === x.from)).toBeLessThan(i);
    });
  });

  it('cuenta los que cuelgan de cada portador, directa o indirectamente', () => {
    const reel = reelOf(playStrategy(geriatriaCdiff, 1, 'nothing', Infinity, createSim));
    const children = (id: string) => reel.carriers.filter((x) => x.from === id);
    const size = (id: string): number => children(id).reduce((n, x) => n + 1 + size(x.patientId), 0);
    // Quien lo coge dos veces reparte sus contagios entre las dos: se comprueba con quien lo tuvo una.
    const once = reel.carriers.filter(
      (x) => reel.carriers.filter((y) => y.patientId === x.patientId).length === 1,
    );
    const top = once.reduce((a, b) => (b.descendants > a.descendants ? b : a));
    expect(top.descendants).toBeGreaterThan(2);
    expect(top.descendants).toBe(size(top.patientId));
    const linked = reel.carriers.filter((x) => x.from !== null).length;
    const roots = reel.carriers.filter((x) => x.from === null);
    expect(roots.reduce((n, x) => n + x.descendants, 0)).toBe(linked);
  });

  it('lo que supo el equipo coincide con el informe, y la partida no enseña nada de esto', () => {
    const sim = playStrategy(geriatriaCdiff, 1, 'reasonable', Infinity, createSim);
    const d = buildDebrief(sim, { counterfactual: runCounterfactual(sim.scenario, 1, sim.state.tick) });
    const known = new Set(d.film.mine.carriers.filter((x) => x.knownTick !== null).map((x) => x.patientId));
    expect(known.size).toBe(d.detection.detectedCarriers);
    expect(new Set(d.film.mine.carriers.map((x) => x.patientId)).size).toBe(d.detection.realCarriers);
    expect(JSON.stringify(sim.getView())).not.toMatch(/descendants|fromBed|staffId":"[^"]+","from/);
    // La otra mitad de la pantalla: los mismos pacientes sin intervenir.
    expect(d.film.none!.endTick).toBe(d.film.mine.endTick);
    expect(d.film.none!.carriers.length).toBeGreaterThan(d.film.mine.carriers.length);
  });

  it('es determinista', () => {
    const make = () => JSON.stringify(reelOf(playStrategy(uciKpc, 42, 'reasonable', 24 * 30, createSim)));
    expect(make()).toBe(make());
  });
});
