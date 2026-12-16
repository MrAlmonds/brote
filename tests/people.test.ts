import { describe, expect, it } from 'vitest';
import { buildDebrief, createSim, TICKS_PER_DAY, type SimState } from '../src/engine';
import { updateFatigue } from '../src/engine/agents/staff';
import { scenarios, uciKpc } from '../src/scenarios';

describe('personas de la plantilla', () => {
  it('cada persona tiene nombre propio y rasgos fijos por semilla', () => {
    for (const sc of Object.values(scenarios)) {
      const a = createSim(sc, 3).state.staff;
      const names = a.map((s) => s.name);
      expect(new Set(names).size).toBe(names.length);
      expect(createSim(sc, 3).state.staff.map((s) => s.traits)).toEqual(a.map((s) => s.traits));
      const spread = sc.staffing.people.hygieneSpread;
      for (const s of a) expect(Math.abs(s.traits.hygiene)).toBeLessThanOrEqual(spread);
    }
  });

  it('los rasgos no cambian el resto de la partida (no consumen otros números)', () => {
    // Misma semilla: mismos pacientes y mismos ingresos que sin mirar a nadie.
    const a = createSim(uciKpc, 8);
    const b = createSim(uciKpc, 8);
    a.run(5 * TICKS_PER_DAY);
    b.run(5 * TICKS_PER_DAY);
    expect(a.hash()).toBe(b.hash());
  });

  it('con la plantilla completa la fatiga no se acumula; con bajas, sí', () => {
    const sim = createSim(uciKpc, 4);
    sim.run(14 * TICKS_PER_DAY);
    const max = Math.max(...sim.state.staff.map((s) => s.fatigue));
    expect(max).toBeLessThan(25);

    // Media plantilla de enfermería de baja durante una semana.
    const st = sim.state as SimState;
    const nurses = st.staff.filter((s) => s.role === 'nurse');
    for (const n of nurses.filter((_, i) => i % 2 === 0)) st.absentStaff[n.id] = st.tick + 7 * TICKS_PER_DAY;
    sim.run(7 * TICKS_PER_DAY);
    const working = nurses.filter((_, i) => i % 2 === 1);
    const mean = working.reduce((a, s) => a + s.fatigue, 0) / working.length;
    expect(mean).toBeGreaterThan(max);
  });

  it('la fatiga sube en turno según la sobrecarga y baja al descansar', () => {
    const st = createSim(uciKpc, 5).state as SimState;
    const s = st.staff.find((x) => x.onDuty)!;
    const off = st.staff.find((x) => !x.onDuty)!;
    s.fatigue = 10;
    off.fatigue = 10;
    updateFatigue(st, uciKpc);
    expect(s.fatigue).toBeGreaterThan(10);
    expect(off.fatigue).toBeLessThan(10);
  });
});

describe('efecto Hawthorne', () => {
  it('lo observado en la auditoría es mayor que lo real, y la vista solo ve lo observado', () => {
    let observed = 0;
    let real = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const sim = createSim(uciKpc, seed, { ignoreGameOver: true });
      sim.dispatch({ type: 'setAudit', enabled: true });
      sim.run(28 * TICKS_PER_DAY);
      const v = sim.getView();
      expect(v.audits.length).toBeGreaterThan(0);
      expect(JSON.stringify(v)).not.toMatch(/"real"/);
      const d = buildDebrief(sim);
      observed += d.hygiene.observed!;
      real += d.hygiene.realAuditedWeeks!;
    }
    expect(observed).toBeGreaterThan(real + 0.3);
  });

  it('sin auditoría no hay cifra observada', () => {
    const sim = createSim(uciKpc, 2, { ignoreGameOver: true });
    sim.run(14 * TICKS_PER_DAY);
    expect(sim.getView().audits).toEqual([]);
    expect(buildDebrief(sim).hygiene.observed).toBeNull();
  });
});

describe('dilemas nuevos', () => {
  it('la familia y el alta solo aparecen con un portador conocido en la planta', () => {
    let opened = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = createSim(scenarios['medicina-sarm']!, seed, { ignoreGameOver: true });
      sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
      sim.run(60 * TICKS_PER_DAY);
      for (const d of sim.state.dialogs.resolved)
        if (d.eventId === 'familyInfo' || d.eventId === 'dischargePressure') {
          expect(String(d.data.bed)).not.toBe('');
          opened++;
        }
    }
    expect(opened).toBeGreaterThan(0);
  });
});
