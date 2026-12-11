import { describe, expect, it } from 'vitest';
import { createSim, replay, TICKS_PER_DAY, type Sim } from '../src/engine';
import { uciKpc } from '../src/scenarios';

// Proceso de ingresos sin eventos (la gripe y los traslados añaden llegadas fuera del proceso de Poisson).
const quiet = { ...uciKpc, events: [] };

function runWithClosure(seed: number, fromDay: number, toDay: number): Sim {
  const sim = createSim(uciKpc, seed);
  while (sim.state.status === 'running') {
    if (sim.state.tick === fromDay * TICKS_PER_DAY) sim.dispatch({ type: 'setAdmissionsOpen', open: false });
    if (sim.state.tick === toDay * TICKS_PER_DAY) sim.dispatch({ type: 'setAdmissionsOpen', open: true });
    sim.step();
  }
  return sim;
}

describe('determinismo', () => {
  it('misma semilla → mismo estado en cada día', () => {
    const a = createSim(uciKpc, 123);
    const b = createSim(uciKpc, 123);
    expect(a.hash()).toBe(b.hash());
    while (a.state.status === 'running') {
      a.run(TICKS_PER_DAY);
      b.run(TICKS_PER_DAY);
      expect(a.hash()).toBe(b.hash());
    }
  });

  it('semillas distintas → partidas distintas', () => {
    const a = createSim(uciKpc, 1);
    const b = createSim(uciKpc, 2);
    a.runToEnd();
    b.runToEnd();
    expect(a.hash()).not.toBe(b.hash());
  });

  it('misma semilla + mismas acciones → mismo resultado (replay)', () => {
    const original = runWithClosure(99, 10, 20);
    expect(original.state.actionLog).toHaveLength(2);
    const replayed = replay(uciKpc, 99, original.state.actionLog);
    expect(replayed.hash()).toBe(original.hash());
  });

  it('las acciones se aplican en el tick siguiente al dispatch y se registran con ese tick', () => {
    const sim = createSim(uciKpc, 5);
    sim.run(10);
    sim.dispatch({ type: 'setAdmissionsOpen', open: false });
    expect(sim.state.admissionsOpen).toBe(true);
    sim.step();
    expect(sim.state.admissionsOpen).toBe(false);
    expect(sim.state.actionLog).toEqual([{ tick: 10, action: { type: 'setAdmissionsOpen', open: false } }]);
  });
});

describe('números aleatorios comunes (base del contrafactual)', () => {
  it('cerrar ingresos no cambia quién llega ni sus atributos', () => {
    const base = createSim(uciKpc, 77);
    base.runToEnd();
    const closed = runWithClosure(77, 10, 20);
    expect(closed.state.stats.arrivals).toBe(base.state.stats.arrivals);
    expect(closed.state.stats.diverted).toBeGreaterThan(base.state.stats.diverted);

    // Un paciente que ingresa en ambas partidas tiene los mismos atributos.
    const byIndex = (sim: Sim) =>
      new Map(
        [...sim.state.departed, ...Object.values(sim.state.patients)].map(
          (p) => [p.arrivalIndex, p] as const,
        ),
      );
    const a = byIndex(base);
    const b = byIndex(closed);
    let compared = 0;
    for (const [idx, pa] of a) {
      const pb = b.get(idx);
      if (!pb || pa.admittedTick !== pb.admittedTick) continue;
      // Lo decidido al ingreso coincide; lo que pasa después (transmisión) puede diferir legítimamente.
      if (!pa.attributableDeath && !pb.attributableDeath) expect(pb.outcome).toBe(pa.outcome);
      const imported = (p: typeof pa) => Object.values(p.carriage).map((c) => c.acquiredBy === 'import');
      expect(imported(pb)).toEqual(imported(pa));
      compared++;
    }
    expect(compared).toBeGreaterThan(50);
  });
});

describe('conservación de pacientes', () => {
  it.each([1, 2, 3, 42, 2026])('semilla %i: invariantes en cada tick', (seed) => {
    const sim = runWithClosure(seed, 30, 33);
    // Repetimos el recorrido comprobando en cada tick.
    const check = createSim(uciKpc, seed);
    while (check.state.status === 'running') {
      if (check.state.tick === 30 * TICKS_PER_DAY) check.dispatch({ type: 'setAdmissionsOpen', open: false });
      if (check.state.tick === 33 * TICKS_PER_DAY) check.dispatch({ type: 'setAdmissionsOpen', open: true });
      check.step();
      const s = check.state;
      const census = Object.keys(s.patients).length;
      expect(s.stats.initialCensus + s.stats.admitted - s.stats.discharged - s.stats.died).toBe(census);
      expect(s.stats.arrivals).toBe(s.stats.admitted + s.stats.diverted);
      expect(s.departed).toHaveLength(s.stats.discharged + s.stats.died);

      const occupiedBeds = s.beds.filter((b) => b.patientId !== null);
      expect(occupiedBeds).toHaveLength(census);
      expect(census).toBeLessThanOrEqual(s.beds.filter((b) => b.open).length);
      for (const b of occupiedBeds) expect(s.patients[b.patientId!]!.bedId).toBe(b.id);
      expect(new Set(Object.values(s.patients).map((p) => p.bedId)).size).toBe(census);
    }
    expect(check.hash()).toBe(sim.hash());
    expect(check.state.tick).toBe(uciKpc.durationDays * TICKS_PER_DAY);
  });

  it('con ingresos cerrados todas las llegadas se desvían', () => {
    const sim = createSim(quiet, 8);
    sim.dispatch({ type: 'setAdmissionsOpen', open: false });
    sim.run(20 * TICKS_PER_DAY);
    expect(sim.state.stats.admitted).toBe(0);
    expect(sim.state.stats.diverted).toBe(sim.state.stats.arrivals);
  });
});

describe('dinámica de ingresos (comprobación estadística)', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
  const runs = seeds.map((s) => {
    const sim = createSim(quiet, s);
    sim.runToEnd();
    return sim.state;
  });

  it('las llegadas siguen la tasa del escenario', () => {
    const totalDays = uciKpc.durationDays * seeds.length;
    const rate = runs.reduce((acc, s) => acc + s.stats.arrivals, 0) / totalDays;
    const expected = uciKpc.services[0]!.admissionsPerDay;
    const se = Math.sqrt(expected / totalDays);
    expect(Math.abs(rate - expected)).toBeLessThan(4 * se);
  });

  it('la ocupación media es plausible para una UCI (60–100%)', () => {
    const beds = runs[0]!.beds.length;
    const occ = runs.reduce((acc, s) => acc + s.stats.patientTicks / s.endTick, 0) / runs.length / beds;
    expect(occ).toBeGreaterThan(0.6);
    expect(occ).toBeLessThanOrEqual(1);
  });
});

describe('separación entre verdad y vista', () => {
  it('la vista no expone colonización ni cepas', () => {
    const sim = createSim(uciKpc, 11);
    sim.run(30 * TICKS_PER_DAY);
    const json = JSON.stringify(sim.getView());
    expect(json).not.toMatch(/carriage|strain|outcome|plannedLeave|"status":"[CID]"/);
  });

  it('la vista es una copia: modificarla no altera el estado', () => {
    const sim = createSim(uciKpc, 11);
    sim.run(5);
    const before = sim.hash();
    const view = sim.getView();
    view.beds[0]!.open = false;
    const occupied = view.beds.find((b) => b.patient);
    if (occupied?.patient) occupied.patient.devices.cvc = !occupied.patient.devices.cvc;
    expect(sim.hash()).toBe(before);
  });
});
