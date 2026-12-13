import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type PathogenDef, type ScenarioDef, type Sim } from '../src/engine';
import { infectionHazardPerDay } from '../src/engine/progression';
import { uciKpc } from '../src/scenarios';

const base = uciKpc.pathogens[0]!;

function withPathogen(
  patch: (p: PathogenDef) => PathogenDef,
  scenarioPatch: Partial<ScenarioDef> = {},
): ScenarioDef {
  // Mecánica aislada: sin eventos (el traslado guionizado añadiría una cepa no importada).
  return { ...uciKpc, events: [], ...scenarioPatch, pathogens: [patch(structuredClone(base))] };
}

function totalTransmitted(sim: Sim): number {
  const a = sim.state.stats.acquisitions;
  return a.hands + a.environment + a.sink;
}

function meanOver(seeds: number, scenario: ScenarioDef, f: (sim: Sim) => number): number {
  let s = 0;
  for (let i = 1; i <= seeds; i++) {
    const sim = createSim(scenario, i);
    sim.runToEnd();
    s += f(sim);
  }
  return s / seeds;
}

describe('transmisión: coherencia básica', () => {
  it('sin colonizados importados no hay ninguna adquisición ni contaminación', () => {
    const sc = withPathogen((p) => ({ ...p, importPrevalence: 0 }));
    for (const seed of [1, 2, 3]) {
      const sim = createSim(sc, seed);
      while (sim.state.status === 'running') {
        sim.step();
        for (const s of sim.state.staff) expect(s.hands.kpc).toBeNull();
      }
      expect(sim.state.stats.acquisitions.import).toBe(0);
      expect(totalTransmitted(sim)).toBe(0);
      expect(sim.state.stats.infections).toBe(0);
    }
  });

  it('con probabilidades de transmisión nulas solo hay importaciones', () => {
    const sc = withPathogen((p) => ({
      ...p,
      importPrevalence: 0.2,
      transmission: {
        ...p.transmission,
        handsToPatient: 0,
        environmentToPatientPerDay: 0,
        sinkToPatientPerDay: 0,
      },
    }));
    const sim = createSim(sc, 4);
    sim.runToEnd();
    expect(sim.state.stats.acquisitions.import).toBeGreaterThan(10);
    expect(totalTransmitted(sim)).toBe(0);
  });

  it('toda cepa adquirida procede de un paciente importado', () => {
    const sc = withPathogen((p) => ({ ...p, importPrevalence: 0.05 }));
    const sim = createSim(sc, 9);
    const imported = new Set<string>();
    const acquired: string[] = [];
    while (sim.state.status === 'running') {
      sim.step();
      for (const p of Object.values(sim.state.patients)) {
        const c = p.carriage.kpc!;
        if (c.acquiredBy === 'import' && c.strainId) imported.add(c.strainId);
      }
      for (const e of sim.state.events) if (e.type === 'acquisition') acquired.push(e.strainId);
    }
    expect(acquired.length).toBeGreaterThan(0);
    for (const s of acquired) expect(imported.has(s), s).toBe(true);
  });

  it('las manos solo llevan cepas que existen en algún paciente o superficie', () => {
    const sc = withPathogen((p) => ({ ...p, importPrevalence: 0.05 }));
    const sim = createSim(sc, 10);
    const seen = new Set<string>();
    while (sim.state.status === 'running') {
      sim.step();
      for (const p of Object.values(sim.state.patients))
        if (p.carriage.kpc!.strainId) seen.add(p.carriage.kpc!.strainId);
      for (const s of sim.state.staff) if (s.hands.kpc) expect(seen.has(s.hands.kpc)).toBe(true);
    }
  });
});

describe('transmisión: rutas ambientales', () => {
  function checkRoute(route: 'sink' | 'environment', sc: ScenarioDef, seeds: number[]) {
    let found = 0;
    for (const seed of seeds) {
      const sim = createSim(sc, seed);
      while (sim.state.status === 'running') {
        // Reservorios con cepa antes del tick.
        const before = new Map<string, string>();
        for (const [room, s] of Object.entries(sim.state.environment.sinks))
          if (s.kpc!.strainId) before.set(`room:${room}`, s.kpc!.strainId);
        for (const [bed, s] of Object.entries(sim.state.environment.surfaces))
          if (s.kpc!.strainId) before.set(`bed:${bed}`, s.kpc!.strainId);
        sim.step();
        for (const e of sim.state.events) {
          if (e.type !== 'acquisition' || e.route !== route) continue;
          found++;
          const p = sim.state.patients[e.patientId]!;
          const bed = sim.state.beds.find((b) => b.id === p.bedId)!;
          const key = route === 'sink' ? `room:${bed.roomId}` : `bed:${bed.id}`;
          expect(before.get(key), `${route} en ${key}`).toBe(e.strainId);
        }
      }
    }
    expect(found).toBeGreaterThan(0);
  }

  it('las colonizaciones por desagüe vienen del lavabo de la propia habitación', () => {
    const sc = withPathogen((p) => ({
      ...p,
      importPrevalence: 0.05,
      transmission: {
        ...p.transmission,
        handsToPatient: 0,
        environmentToPatientPerDay: 0,
        sinkToPatientPerDay: 0.5,
      },
    }));
    checkRoute('sink', sc, [1, 2, 3]);
  });

  it('las colonizaciones por entorno vienen de la superficie de la propia cama', () => {
    const sc = withPathogen((p) => ({
      ...p,
      importPrevalence: 0.05,
      cleaningEfficacy: { ...p.cleaningEfficacy, terminal: 0.1, routine: 0.1 },
      transmission: {
        ...p.transmission,
        handsToPatient: 0,
        sinkToPatientPerDay: 0,
        environmentToPatientPerDay: 2,
      },
    }));
    checkRoute('environment', sc, [1, 2, 3]);
  });
});

describe('transmisión: monotonía con las medidas', () => {
  const highPrev = (p: PathogenDef): PathogenDef => ({ ...p, importPrevalence: 0.05 });

  it('más cumplimiento de higiene de manos → menos transmisión por manos', () => {
    const compliance = (v: number) => ({
      before: { nurse: v, aux: v, doctor: v },
      after: { nurse: v, aux: v, doctor: v },
    });
    const low = withPathogen(highPrev, { staffing: { ...uciKpc.staffing, compliance: compliance(0.1) } });
    const high = withPathogen(highPrev, { staffing: { ...uciKpc.staffing, compliance: compliance(0.9) } });
    const lowHands = meanOver(30, low, (s) => s.state.stats.acquisitions.hands);
    const highHands = meanOver(30, high, (s) => s.state.stats.acquisitions.hands);
    expect(highHands).toBeLessThan(lowHands * 0.5);
  });

  it('más eficacia de la limpieza → menos contaminación de superficies', () => {
    const level = (sim: Sim) =>
      Object.values(sim.state.environment.surfaces).reduce((acc, s) => acc + s.kpc!.level, 0);
    const sampleLevel = (sc: ScenarioDef) => {
      let total = 0;
      for (let seed = 1; seed <= 15; seed++) {
        const sim = createSim(sc, seed);
        for (let d = 0; d < 40; d++) {
          sim.run(TICKS_PER_DAY);
          total += level(sim);
        }
      }
      return total;
    };
    const poor = withPathogen((p) => ({
      ...highPrev(p),
      cleaningEfficacy: { ...p.cleaningEfficacy, routine: 0.1 },
    }));
    const good = withPathogen((p) => ({
      ...highPrev(p),
      cleaningEfficacy: { ...p.cleaningEfficacy, routine: 0.9 },
    }));
    expect(sampleLevel(good)).toBeLessThan(sampleLevel(poor));
  });
});

describe('progresión a infección', () => {
  it('solo se infectan pacientes previamente colonizados', () => {
    const sc = withPathogen((p) => ({ ...p, importPrevalence: 0.1 }));
    let infections = 0;
    for (const seed of [1, 2, 3, 4]) {
      const sim = createSim(sc, seed);
      sim.runToEnd();
      const all = [...sim.state.departed, ...Object.values(sim.state.patients)];
      for (const p of all) {
        const c = p.carriage.kpc!;
        if (c.infectedTick !== null) {
          infections++;
          expect(c.colonizedTick).not.toBeNull();
          expect(c.colonizedTick!).toBeLessThanOrEqual(c.infectedTick);
          expect(c.site).not.toBeNull();
        }
        if (p.attributableDeath) {
          expect(c.infectedTick).not.toBeNull();
          expect(p.outcome).toBe('death');
        }
      }
      expect(sim.state.stats.infections).toBeLessThanOrEqual(
        sim.state.stats.acquisitions.import + totalTransmitted(sim),
      );
    }
    expect(infections).toBeGreaterThan(0);
  });

  it('los dispositivos y los antibióticos aumentan el riesgo de infección', () => {
    const patient = {
      devices: { cvc: false, urinary: false, mv: false },
      abx: { active: false, broad: false, days: 0 },
      surgical: false,
      severity: 2 as const,
    };
    const h0 = infectionHazardPerDay(patient as never, base);
    const h1 = infectionHazardPerDay(
      {
        ...patient,
        devices: { cvc: true, urinary: true, mv: true },
        abx: { active: true, broad: true, days: 3 },
      } as never,
      base,
    );
    expect(h0).toBeCloseTo(base.progression.infectionPerDay, 10);
    expect(h1).toBeCloseTo(h0 * base.progression.maxRelativeRisk, 10);
  });
});

describe('personal y contactos', () => {
  it('el personal de turno coincide con la plantilla de cada franja', () => {
    const sim = createSim(uciKpc, 3);
    for (let h = 0; h < 48; h++) {
      sim.step();
      const shift = uciKpc.staffing.shifts[sim.state.activeShift]!;
      const on = sim.state.staff.filter((s) => s.onDuty);
      expect(on.filter((s) => s.role === 'nurse')).toHaveLength(shift.nurse);
      expect(on.filter((s) => s.role === 'doctor')).toHaveLength(shift.doctor);
      for (const s of sim.state.staff.filter((x) => !x.onDuty)) expect(s.hands.kpc).toBeNull();
      // Todas las camas tienen una enfermera asignada.
      const assigned = new Set(on.flatMap((s) => s.assignedBeds));
      expect(assigned.size).toBe(sim.state.beds.length);
    }
  });

  it('los contactos van a camas ocupadas y la enfermera es la asignada', () => {
    const sim = createSim(uciKpc, 6);
    let contacts = 0;
    for (let h = 0; h < 72; h++) {
      sim.step();
      for (const e of sim.state.events) {
        if (e.type !== 'contact') continue;
        contacts++;
        const bed = sim.state.beds.find((b) => b.id === e.bedId)!;
        expect(bed.patientId).not.toBeNull();
        const staff = sim.state.staff.find((s) => s.id === e.staffId)!;
        expect(staff.onDuty).toBe(true);
        if (staff.role === 'nurse') expect(staff.assignedBeds).toContain(e.bedId);
      }
    }
    expect(contacts).toBeGreaterThan(100);
  });

  it('la vista no expone el estado de las manos ni las adquisiciones', () => {
    const sc = withPathogen((p) => ({ ...p, importPrevalence: 0.2 }));
    const sim = createSim(sc, 2);
    for (let d = 0; d < 20; d++) {
      sim.run(TICKS_PER_DAY);
      const json = JSON.stringify(sim.getView());
      // "reason":"infection" (motivo de un cultivo clínico) sí es observable; el evento real de infección no.
      expect(json).not.toMatch(
        /"hands"|"type":"acquisition"|"type":"infection"|strain|surfaces|sinks|carriage/,
      );
    }
  });
});
