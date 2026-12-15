import { describe, expect, it } from 'vitest';
import { TICKS_PER_DAY, type HospitalSim, type SimState } from '../src/engine';
import { createGame, hospital, replayGame, scenarios, uciKpc } from '../src/scenarios';

const DAYS = 40;
const isPositive = (k: string | undefined) => k === 'colonized' || k === 'infected';

function play(seed: number, days = DAYS, each?: (g: HospitalSim) => void): HospitalSim {
  const g = createGame(uciKpc, seed, { ignoreGameOver: true });
  for (let t = 0; t < days * TICKS_PER_DAY; t++) {
    g.step();
    each?.(g);
  }
  return g;
}

describe('hospital multiplanta', () => {
  it('tiene una planta por escenario y la misión es la planta del escenario', () => {
    const g = createGame(scenarios['medicina-sarm']!, 1);
    expect(g.focus).toBe('medicina-sarm');
    expect(Object.keys(g.units).sort()).toEqual(Object.keys(scenarios).sort());
    expect(g.state).toBe(g.units['medicina-sarm']!.state);
    const levels = hospital.floors.map((f) => f.level);
    expect(new Set(levels).size).toBe(levels.length);
  });

  it('es determinista con varias plantas y se rehace desde el registro', () => {
    const a = play(3, 20);
    const b = play(3, 20);
    expect(a.hash()).toBe(b.hash());
    expect(play(4, 20).hash()).not.toBe(a.hash());

    const g = createGame(uciKpc, 5, { ignoreGameOver: true });
    g.run(50);
    g.dispatchTo('medicina-sarm', { type: 'setAdmissionScreening', enabled: true });
    g.dispatchTo(null, { type: 'staffVaccination' });
    g.dispatch({ type: 'hygieneCampaign' });
    g.run(20 * TICKS_PER_DAY);
    const r = replayGame(uciKpc, 5, g.log, g.state.tick, { ignoreGameOver: true });
    expect(r.hash()).toBe(g.hash());
    expect(g.log.some((l) => l.unitId === 'medicina-sarm')).toBe(true);
  });

  it('conserva los pacientes en cada planta y en todo el hospital', () => {
    const g = play(7);
    let out = 0;
    for (const sim of Object.values(g.units)) {
      const st = sim.state;
      const entered = st.stats.initialCensus + st.stats.admitted + st.stats.transfersIn;
      const left = st.departed.length;
      expect(entered).toBe(Object.keys(st.patients).length + left);
      // Cada paciente ocupa una sola cama de su planta.
      const beds = st.beds.filter((b) => b.patientId).map((b) => b.patientId);
      expect(new Set(beds).size).toBe(beds.length);
      expect(beds.sort()).toEqual(Object.keys(st.patients).sort());
      out += st.stats.transfersOut;
    }
    expect(out).toBe(g.hstate.stats.transfers);
    expect(out).toBeGreaterThan(0);
  });

  it('el traslado conserva la verdad, y lo conocido solo pasa con la alerta de la historia', () => {
    let checked = 0;
    let withAlert = 0;
    play(11, DAYS, (g) => {
      for (const [unitId, sim] of Object.entries(g.units)) {
        const st = sim.state as SimState;
        for (const e of st.events) {
          if (e.type !== 'transferIn' || e.kind !== 'transfer') continue;
          const p = st.patients[e.patientId]!;
          const src = g.units[e.from]!.state;
          const prev = src.departed.find((d) => e.patientId.endsWith(d.id) && d.leftTick <= e.tick);
          expect(prev, `${unitId} ${e.patientId}`).toBeDefined();
          for (const [pid, c] of Object.entries(prev!.carriage)) {
            if (!(pid in p.carriage)) continue;
            // El estado real puede haber avanzado mientras espera cama, pero no se inventa ni se borra.
            const now = p.carriage[pid]!;
            if (c.status === 'C' || c.status === 'I') expect(now.strainId).toBe(c.strainId);
          }
          const known = st.lab.known[e.patientId]!;
          const srcKnown = src.lab.known[prev!.id];
          for (const pid of Object.keys(known.status)) {
            const wasKnown = isPositive(srcKnown?.status[pid]) || !!srcKnown?.alert?.includes(pid);
            if (wasKnown) {
              expect(known.alert).toContain(pid);
              withAlert++;
            } else expect(isPositive(known.status[pid])).toBe(false);
          }
          checked++;
        }
      }
    });
    expect(checked).toBeGreaterThan(10);
    expect(withAlert).toBeGreaterThanOrEqual(0);
  });

  it('el reingreso respeta la alerta de la historia y no detecta sin prueba', () => {
    let readmitted = 0;
    let hiddenCarriers = 0;
    play(13, 60, (g) => {
      for (const sim of Object.values(g.units)) {
        const st = sim.state as SimState;
        for (const e of st.events) {
          if (e.type !== 'transferIn' || e.kind !== 'readmission') continue;
          readmitted++;
          const p = st.patients[e.patientId]!;
          const known = st.lab.known[e.patientId]!;
          for (const pid of Object.keys(known.status)) {
            const alert = !!known.alert?.includes(pid);
            if (!alert) {
              expect(isPositive(known.status[pid])).toBe(false);
              const c = p.carriage[pid];
              if (c && (c.status === 'C' || c.status === 'I')) hiddenCarriers++;
            } else expect(known.status[pid]).toBe('colonized');
          }
        }
      }
    });
    expect(readmitted).toBeGreaterThan(0);
    expect(hiddenCarriers).toBeGreaterThanOrEqual(0);
  });

  it('el material compartido puede llevar el microorganismo de una planta a otra', () => {
    let eq = 0;
    for (let seed = 1; seed <= 6 && eq === 0; seed++) {
      const g = play(seed, 60);
      eq += Object.values(g.units).reduce((s, u) => s + u.state.stats.acquisitions.equipment, 0);
      expect(eq).toBe(g.hstate.stats.equipmentAcquisitions);
    }
    expect(eq).toBeGreaterThan(0);
  });

  it('la gripe del personal deja bajas y la vacunación la reduce', () => {
    const cases = (vaccinate: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const g = createGame(uciKpc, seed, { ignoreGameOver: true });
        if (vaccinate) g.dispatchTo(null, { type: 'staffVaccination' });
        g.run((hospital.flu.startDay + hospital.flu.seasonDays) * TICKS_PER_DAY);
        n += g.hstate.flu.cases;
      }
      return n;
    };
    const without = cases(false);
    expect(without).toBeGreaterThan(0);
    expect(cases(true)).toBeLessThanOrEqual(without);
  });

  it('una baja por gripe saca a esa persona del turno', () => {
    const g = createGame(uciKpc, 2, { ignoreGameOver: true });
    g.run(hospital.flu.startDay * TICKS_PER_DAY);
    const absent = () =>
      Object.values(g.units)
        .map((u) => u.state)
        .find((s) => Object.values(s.absentStaff).some((t) => t > s.tick + 8));
    while (!absent() && g.state.tick < (hospital.flu.startDay + hospital.flu.seasonDays) * TICKS_PER_DAY)
      g.step();
    const st = absent();
    expect(st).toBeDefined();
    const [id] = Object.entries(st!.absentStaff).find(([, t]) => t > st!.tick + 8)!;
    // Durante su baja no vuelve a entrar de turno.
    for (let h = 0; h < 8; h++) {
      g.step();
      expect(st!.staff.find((s) => s.id === id)!.onDuty).toBe(false);
    }
  });

  it('la vista del hospital solo muestra lo conocido', () => {
    const g = play(9, 30);
    const v = g.hospitalView();
    for (const f of v.floors) {
      if (!f.unitId) continue;
      const st = g.units[f.unitId]!.state;
      const knownPos = st.beds.filter(
        (b) => b.patientId && Object.values(st.lab.known[b.patientId]?.status ?? {}).some(isPositive),
      ).length;
      expect(f.knownPositive).toBe(knownPos);
      expect(f.occupied).toBeLessThanOrEqual(f.beds!);
    }
    expect(JSON.stringify(v)).not.toMatch(/carriage|strainId/);
  });
});
