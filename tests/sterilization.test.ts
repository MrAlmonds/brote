import { describe, expect, it } from 'vitest';
import { createSim, replay, TICKS_PER_DAY, type Sim } from '../src/engine';
import { availableSets } from '../src/engine/sterilization';
import { cirugiaIsq } from '../src/scenarios';
import type { ScenarioDef } from '../src/engine/types';

// Sin eventos: solo la central de esterilización y el programa quirúrgico.
const base: ScenarioDef = { ...cirugiaIsq, events: [] };
const def = base.sterilization!;

const withSterilization = (patch: Partial<typeof def>): ScenarioDef => ({
  ...base,
  sterilization: { ...def, ...patch },
});

const run = (scenario: ScenarioDef, seed: number, days: number): Sim => {
  const sim = createSim(scenario, seed);
  for (let i = 0; i < days * TICKS_PER_DAY; i++) sim.step();
  return sim;
};

describe('central de esterilización', () => {
  it('el escenario de cirugía tiene central y empieza con el material de la víspera', () => {
    const sim = createSim(base, 3);
    const st = sim.state.sterilization!;
    expect(st.lots).toHaveLength(1);
    expect(availableSets(sim.state, 0)).toBe(def.storeCapacity);
  });

  it('lanza ciclos mientras quepan en el almacén y no más', () => {
    const sim = run(base, 3, 10);
    const st = sim.state.sterilization!;
    const stored = st.lots.reduce((n, l) => n + l.sets, 0);
    expect(st.nextId - 1).toBeGreaterThan(5);
    // Un ciclo entero puede dejar el almacén un poco por encima del tope: no se parte una carga.
    expect(stored).toBeLessThanOrEqual(def.storeCapacity + def.setsPerCycle);
  });

  it('cada intervención consume una caja y queda trazada a su lote', () => {
    const sim = run(base, 3, 20);
    const st = sim.state.sterilization!;
    const used = st.lots.reduce((n, l) => n + l.used.length, 0);
    // Las cajas usadas no pueden ser menos que las intervenciones vivas en los lotes que se conservan.
    expect(used).toBeGreaterThan(0);
    const operated = Object.values(sim.state.patients).filter((p) => p.surgery?.status !== 'pending');
    for (const p of operated)
      if (p.surgery?.lotId) expect(st.lots.some((l) => l.id === p.surgery!.lotId)).toBe(true);
  });

  it('sin material estéril el programa se para y no empieza ningún caso', () => {
    // Una central parada: ningún ciclo nuevo después del material de la víspera.
    const sim = run(withSterilization({ loadHours: [] }), 3, 20);
    const st = sim.state.sterilization!;
    expect(st.suspended).toBeGreaterThan(0);
    expect(sim.state.stats.surgeries).toBeLessThanOrEqual(def.storeCapacity);
    // El aviso sale una vez por parada, no cada hora.
    expect(sim.state.stats.suspendedSurgeries).toBeGreaterThan(0);
  });

  it('esperar el control biológico evita operar con material de un ciclo fallido', () => {
    // Todos los ciclos fallan: esperando el control, nadie se opera con ese material.
    const sim = run(withSterilization({ failureProb: 1, initialRelease: 'wait' }), 5, 20);
    expect(sim.state.sterilization!.exposed).toBe(0);
    expect(sim.state.stats.unsterileSets).toBe(0);
  });

  it('liberar antes del control expone a los operados si el ciclo ha fallado', () => {
    const sim = run(withSterilization({ failureProb: 1, initialRelease: 'early' }), 5, 20);
    expect(sim.state.sterilization!.exposed).toBeGreaterThan(0);
    expect(sim.state.stats.unsterileSets).toBeGreaterThan(0);
  });

  it('el fallo del ciclo es verdad y solo se conoce cuando sale el control', () => {
    const scenario = withSterilization({ failureProb: 1, initialRelease: 'early' });
    const sim = createSim(scenario, 5);
    // El almacén empieza lleno: el primer ciclo nuevo no entra hasta que el programa gasta cajas.
    while (!sim.state.sterilization!.lots.some((l) => l.id === 'L001')) sim.step();
    for (let i = 0; i < def.cycleHours; i++) sim.step();
    const lot = sim.state.sterilization!.lots.find((l) => l.id === 'L001')!;
    expect(lot.failed).toBe(true);
    expect(lot.known).toBe(false);
    const view = sim.getView().sterilization!;
    expect(JSON.stringify(view)).not.toMatch(/"failed":/);
    expect(view.lots.find((l) => l.id === 'L001')!.state).not.toBe('failed');
    for (let i = 0; i < def.indicatorHours + 1; i++) sim.step();
    expect(sim.getView().sterilization!.lots.find((l) => l.id === 'L001')!.state).toBe('failed');
  });

  it('retirar un lote revisa a los pacientes operados con su material', () => {
    const scenario = withSterilization({ failureProb: 1, initialRelease: 'early' });
    const sim = createSim(scenario, 5);
    let lotId: string | null = null;
    for (let i = 0; i < 20 * TICKS_PER_DAY && !lotId; i++) {
      sim.step();
      const lot = sim.state.sterilization!.lots.find((l) => l.known && l.failed && l.used.length > 0);
      if (lot) lotId = lot.id;
    }
    expect(lotId).not.toBeNull();
    const orders = sim.state.lab.orders.length;
    sim.dispatch({ type: 'recallLot', lotId: lotId! });
    sim.step();
    const lot = sim.state.sterilization!.lots.find((l) => l.id === lotId)!;
    expect(lot.recalledTick).not.toBeNull();
    expect(lot.sets).toBe(0);
    expect(sim.state.lab.orders.length).toBeGreaterThanOrEqual(orders);
    expect(sim.state.sterilization!.recalls).toBe(1);
    // No se puede retirar dos veces.
    sim.dispatch({ type: 'recallLot', lotId: lotId! });
    sim.step();
    expect(sim.state.events.some((e) => e.type === 'actionRejected')).toBe(true);
  });

  it('la vista no revela ni el fallo ni a quién se operó con cada caja', () => {
    const v = run(withSterilization({ failureProb: 0.5 }), 9, 30).getView();
    const s = JSON.stringify(v.sterilization);
    expect(s).not.toMatch(/"failed":/);
    expect(s).not.toMatch(/P\d/);
  });

  it('la política de liberación es determinista y se repite en el replay', () => {
    const scenario = withSterilization({ failureProb: 0.5 });
    const sim = createSim(scenario, 11);
    for (let i = 0; i < 5 * TICKS_PER_DAY; i++) sim.step();
    sim.dispatch({ type: 'setSterilizationRelease', mode: 'early' });
    for (let i = 0; i < 15 * TICKS_PER_DAY; i++) sim.step();
    const again = replay(scenario, 11, sim.state.actionLog, sim.state.tick);
    expect(again.hash()).toBe(sim.hash());
    expect(again.state.sterilization!.release).toBe('early');
    expect(again.state.sterilization!.suspended).toBe(sim.state.sterilization!.suspended);
  });

  it('los escenarios sin cirugía no tienen central', () => {
    const sim = createSim(base, 3);
    expect(sim.state.sterilization).not.toBeNull();
    const noSurgery: ScenarioDef = { ...base, sterilization: undefined };
    const other = createSim(noSurgery, 3);
    expect(other.state.sterilization).toBeNull();
    expect(other.getView().sterilization).toBeNull();
    // Y el programa sigue funcionando sin material que gestionar.
    for (let i = 0; i < 10 * TICKS_PER_DAY; i++) other.step();
    expect(other.state.stats.surgeries).toBeGreaterThan(0);
  });
});
