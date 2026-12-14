import { describe, expect, it } from 'vitest';
import { createSim, replay, TICKS_PER_DAY, type Sim } from '../src/engine';
import { parseMap } from '../src/engine/map';
import { cirugiaIsq, geriatriaCdiff, medicinaSarm, uciKpc } from '../src/scenarios';

// Sin eventos: solo el circuito quirúrgico.
const scenario = { ...cirugiaIsq, events: [] };
const SEED = 7;

/** Avanza hasta que haya una intervención en curso y devuelve el quirófano. */
function untilInOr(sim: Sim) {
  for (let i = 0; i < 6 * TICKS_PER_DAY; i++) {
    sim.step();
    const or = sim.state.operatingRooms.find((o) => o.patientId);
    if (or) return or;
  }
  throw new Error('nadie entró en quirófano');
}

describe('quirófanos', () => {
  it('el mapa de cirugía tiene dos quirófanos y los demás escenarios, ninguno', () => {
    const rooms = parseMap(cirugiaIsq.map).rooms.filter((r) => r.kind === 'operating');
    expect(rooms.map((r) => r.id)).toEqual(['or1', 'or2']);
    expect(createSim(cirugiaIsq, 1).state.operatingRooms).toHaveLength(2);
    for (const sc of [uciKpc, medicinaSarm, geriatriaCdiff])
      expect(createSim(sc, 1).state.operatingRooms).toHaveLength(0);
  });

  it('los pacientes quirúrgicos se operan dentro del horario y vuelven a su cama', () => {
    const sim = createSim(scenario, SEED);
    const or = untilInOr(sim);
    const hour = sim.state.tick - 1;
    expect(hour % 24).toBeGreaterThanOrEqual(scenario.surgery!.hours.from);
    expect(hour % 24).toBeLessThan(scenario.surgery!.hours.to);
    const patient = sim.state.patients[or.patientId!]!;
    expect(patient.surgery?.status).toBe('inOr');
    expect(patient.surgery?.orId).toBe(or.roomId);
    // Fuera de la cama: la vista lo dice y el paciente sigue teniendo cama asignada.
    expect(sim.getView().beds.find((b) => b.id === patient.bedId)?.patient?.surgery?.status).toBe('inOr');
    sim.run(or.busyUntilTick - sim.state.tick + 1);
    expect(sim.state.patients[patient.id]?.surgery?.status).toBe('done');
    expect(sim.state.stats.surgeries).toBeGreaterThan(0);
  });

  it('antes de operar no hay riesgo de ISQ: el factor quirúrgico solo cuenta con la herida', async () => {
    const { infectionHazardPerDay } = await import('../src/engine/progression');
    const sim = createSim(scenario, SEED);
    const p = Object.values(sim.state.patients).find((x) => x.surgical && x.surgery?.status === 'pending')!;
    const pathogen = scenario.pathogens[0]!;
    const before = infectionHazardPerDay(p, pathogen);
    p.surgery!.status = 'done';
    expect(infectionHazardPerDay(p, pathogen)).toBeGreaterThan(before);
  });

  it('un portador contamina el quirófano y la limpieza minuciosa lo deja más limpio que la rutinaria', () => {
    const level = (mode: 'standard' | 'thorough') => {
      const sim = createSim(scenario, SEED);
      sim.dispatch({ type: 'setOrTurnover', mode });
      const or = untilInOr(sim);
      const patient = sim.state.patients[or.patientId!]!;
      const ps = patient.carriage[scenario.pathogens[0]!.id]!;
      ps.status = 'C';
      ps.strainId = 'test';
      while (or.patientId) sim.step();
      return or.contamination[scenario.pathogens[0]!.id]!.level;
    };
    const standard = level('standard');
    const thorough = level('thorough');
    expect(standard).toBeGreaterThan(0);
    expect(thorough).toBeLessThan(standard);
  });

  it('la limpieza profunda deja el quirófano fuera de servicio y casi sin contaminación', () => {
    const sim = createSim(scenario, SEED);
    const or = sim.state.operatingRooms[0]!;
    const id = scenario.pathogens[0]!.id;
    or.contamination[id] = { level: 0.8, strainId: 'x' };
    sim.dispatch({ type: 'deepCleanOr', roomId: or.roomId });
    sim.step();
    expect(or.contamination[id]!.level).toBeLessThan(0.05);
    expect(or.cleaning).toBe(true);
    expect(sim.getView().operatingRooms[0]?.state).toBe('cleaning');
    expect(sim.state.actionLog.at(-1)?.rejected).toBeUndefined();
  });

  it('no se puede limpiar a fondo un quirófano ocupado ni en un escenario sin quirófanos', () => {
    const sim = createSim(scenario, SEED);
    const or = untilInOr(sim);
    sim.dispatch({ type: 'deepCleanOr', roomId: or.roomId });
    sim.step();
    expect(sim.state.actionLog.at(-1)?.rejected).toBe('roomOccupied');
    const other = createSim(uciKpc, 1);
    other.dispatch({ type: 'setOrTurnover', mode: 'thorough' });
    other.step();
    expect(other.state.actionLog.at(-1)?.rejected).toBe('noSurgery');
  });

  it('la vista no enseña la contaminación real del quirófano', () => {
    const sim = createSim(scenario, SEED);
    sim.state.operatingRooms[0]!.contamination[scenario.pathogens[0]!.id] = { level: 0.9, strainId: 'x' };
    const json = JSON.stringify(sim.getView());
    expect(json).not.toContain('contamination');
    expect(json).not.toContain('strainId');
  });

  it('es determinista y se puede reproducir con las acciones', () => {
    const a = createSim(scenario, 3);
    a.dispatch({ type: 'setOrTurnover', mode: 'thorough' });
    a.run(20 * TICKS_PER_DAY);
    const b = replay(scenario, 3, a.state.actionLog, 20 * TICKS_PER_DAY);
    expect(b.hash()).toBe(a.hash());
  });
});
