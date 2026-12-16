import { describe, expect, it } from 'vitest';
import {
  createSim,
  replay,
  TICKS_PER_DAY,
  type PathogenDef,
  type ScenarioDef,
  type Sim,
} from '../src/engine';
import { cloneLabel, WEEKLY_SCREENING_HOUR } from '../src/engine/lab';
import { uciKpc } from '../src/scenarios';

const base = uciKpc.pathogens[0]!;
// Mecánica del laboratorio aislada: sin eventos (el traslado guionizado añadiría portadores).
const withPathogen = (patch: (p: PathogenDef) => PathogenDef): ScenarioDef => ({
  ...uciKpc,
  events: [],
  pathogens: [patch(structuredClone(base))],
});
const highPrev = withPathogen((p) => ({ ...p, importPrevalence: 0.15 }));

/** Comprueba en cada tick que lo conocido se apoya en resultados entregados. */
function assertKnowledgeBackedByResults(sim: Sim): void {
  const s = sim.state;
  const byPatient = new Map<string, { positive: boolean; kind: string; reason: string }[]>();
  for (const r of s.lab.results) {
    const list = byPatient.get(r.patientId) ?? [];
    list.push(r);
    byPatient.set(r.patientId, list);
  }
  for (const [pid, k] of Object.entries(s.lab.known)) {
    const status = k.status.kpc;
    const results = byPatient.get(pid) ?? [];
    // Un cultivo clínico negativo no descarta nada: el paciente sigue «sin cribar».
    if (status === 'unknown')
      expect(
        results.some((r) => r.positive),
        pid,
      ).toBe(false);
    if (status === 'negative') {
      expect(results.some((r) => !r.positive && r.kind === 'screening')).toBe(true);
      expect(results.every((r) => !r.positive)).toBe(true);
    }
    if (status === 'colonized') expect(results.some((r) => r.positive)).toBe(true);
    if (status === 'infected')
      expect(results.some((r) => r.positive && r.kind === 'clinical' && r.reason === 'infection')).toBe(true);
  }
}

describe('niebla de guerra: no hay detección sin cultivo o cribado', () => {
  it('lo conocido siempre se apoya en un resultado de laboratorio entregado', () => {
    for (const seed of [1, 2, 3]) {
      const sim = createSim(highPrev, seed);
      sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
      sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
      while (sim.state.status === 'running') {
        sim.step();
        if (sim.state.tick % 12 === 0) assertKnowledgeBackedByResults(sim);
      }
      assertKnowledgeBackedByResults(sim);
      expect(Object.values(sim.state.lab.known).some((k) => k.status.kpc === 'colonized')).toBe(true);
    }
  });

  it('sin cultivos ni cribados nunca se detecta nada, aunque haya portadores', () => {
    const blind = withPathogen((p) => ({
      ...p,
      importPrevalence: 0.15,
      lab: {
        ...p.lab,
        clinical: { ...p.lab.clinical, requestProbOnInfection: 0, backgroundPerPatientDay: 0 },
      },
    }));
    const sim = createSim(blind, 5);
    sim.runToEnd();
    expect(sim.state.stats.acquisitions.import).toBeGreaterThan(10);
    expect(sim.state.lab.results).toHaveLength(0);
    for (const k of Object.values(sim.state.lab.known)) expect(k.status.kpc).toBe('unknown');
    for (const b of sim.getView().beds) if (b.patient) expect(b.patient.known.kpc).toBe('unknown');
  });

  it('sin activar el cribado no se toma ningún frotis', () => {
    const sim = createSim(highPrev, 6);
    sim.runToEnd();
    expect(sim.state.stats.samples.screening).toBe(0);
    expect(sim.state.stats.samples.clinical).toBeGreaterThan(0);
  });
});

describe('retrasos del laboratorio', () => {
  it('los resultados llegan dentro del plazo y nunca antes', () => {
    const sim = createSim(highPrev, 7);
    sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
    const taken = new Map<string, number>();
    let checked = 0;
    while (sim.state.status === 'running') {
      sim.step();
      for (const e of sim.state.events) {
        if (e.type === 'sampleTaken') taken.set(e.sampleId, e.tick);
        if (e.type === 'labResult') {
          const r = e.result;
          const tat = base.lab[r.kind === 'clinical' ? 'clinical' : 'screening'].turnaround;
          expect(taken.get(r.sampleId)).toBe(r.takenTick);
          expect(e.tick - r.takenTick).toBeGreaterThanOrEqual(tat.min);
          // Los retenidos por el fin de semana o por el cupo salen más tarde (se comprueba aparte).
          if (r.delay === null) {
            expect(e.tick - r.takenTick).toBeLessThanOrEqual(tat.max);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('el cultivo clínico tarda 48–72 h (SPEC §3.4)', () => {
    expect(base.lab.clinical.turnaround).toEqual({ min: 48, max: 72 });
  });

  it('los resultados de pacientes ya dados de alta también llegan', () => {
    const sim = createSim(highPrev, 8);
    sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
    sim.runToEnd();
    const departed = new Set(sim.state.departed.map((p) => p.id));
    const late = sim.state.lab.results.filter((r) => {
      const d = sim.state.departed.find((p) => p.id === r.patientId);
      return d && r.resultTick > d.leftTick;
    });
    expect(departed.size).toBeGreaterThan(0);
    expect(late.length).toBeGreaterThan(0);
  });
});

describe('sensibilidad y especificidad del cribado', () => {
  it('se aproximan a los parámetros', () => {
    let tp = 0,
      fn = 0,
      fp = 0,
      tn = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = createSim(highPrev, seed);
      for (let w = 0; w < 12; w++) {
        sim.dispatch({ type: 'pointPrevalenceScreening' });
        sim.step();
        for (const e of sim.state.events) {
          if (e.type !== 'sampleTaken' || e.kind !== 'screening') continue;
          const sample = sim.state.lab.samples.find((x) => x.id === e.sampleId)!;
          const status = sim.state.patients[e.patientId]!.carriage.kpc!.status;
          const carrier = status === 'C' || status === 'I';
          const positive = sample.outcome.kpc !== null;
          if (carrier && positive) tp++;
          else if (carrier) fn++;
          else if (positive) fp++;
          else tn++;
        }
        sim.run(7 * TICKS_PER_DAY - 1);
      }
    }
    const sens = tp / (tp + fn);
    const spec = tn / (tn + fp);
    expect(tp + fn).toBeGreaterThan(100);
    expect(sens).toBeGreaterThan(0.7);
    expect(sens).toBeLessThan(0.92);
    // Especificidad del parámetro ± 1,5 puntos (n ≈ 1.000 no portadores).
    expect(Math.abs(spec - base.lab.screening.specificity)).toBeLessThan(0.015);
  });

  it('con especificidad < 1 aparecen falsos positivos; con 1, ninguno', () => {
    const count = (specificity: number) => {
      const sc = withPathogen((p) => ({
        ...p,
        importPrevalence: 0,
        lab: { ...p.lab, screening: { ...p.lab.screening, specificity } },
      }));
      let positives = 0;
      for (let seed = 1; seed <= 5; seed++) {
        const sim = createSim(sc, seed);
        sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
        sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
        sim.runToEnd();
        positives += sim.state.lab.results.filter((r) => r.positive).length;
      }
      return positives;
    };
    expect(count(0.95)).toBeGreaterThan(0);
    expect(count(1)).toBe(0);
  });
});

describe('modos de cribado', () => {
  it('al ingreso: cada paciente admitido tiene un frotis tomado en su llegada', () => {
    const sim = createSim(uciKpc, 9);
    sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
    const admitted: { id: string; tick: number }[] = [];
    const screened = new Map<string, number>();
    while (sim.state.status === 'running') {
      sim.step();
      for (const e of sim.state.events) {
        if (e.type === 'admission') admitted.push({ id: e.patientId, tick: e.tick });
        if (e.type === 'sampleTaken' && e.kind === 'screening') screened.set(e.patientId, e.tick);
      }
    }
    expect(admitted.length).toBeGreaterThan(50);
    for (const a of admitted) expect(screened.get(a.id), a.id).toBe(a.tick);
  });

  it('semanal: todos los presentes el primer día de cada semana a la hora fijada', () => {
    const sim = createSim(uciKpc, 10);
    sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
    while (sim.state.status === 'running') {
      sim.step();
      const tick = sim.state.tick - 1;
      const screenedNow = sim.state.events.filter((e) => e.type === 'sampleTaken' && e.kind === 'screening');
      const isWeekly =
        Math.floor(tick / TICKS_PER_DAY) % 7 === 0 && tick % TICKS_PER_DAY === WEEKLY_SCREENING_HOUR;
      if (isWeekly) expect(screenedNow.length).toBe(Object.keys(sim.state.patients).length);
      else expect(screenedNow).toHaveLength(0);
    }
  });

  it('un paciente que no existe genera un rechazo y no rompe el replay', () => {
    const sim = createSim(uciKpc, 11);
    sim.run(5);
    sim.dispatch({ type: 'screenPatient', patientId: 'P9999' });
    sim.step();
    expect(sim.state.events.some((e) => e.type === 'actionRejected')).toBe(true);
    sim.run(100);
    const again = replay(uciKpc, 11, sim.state.actionLog, sim.state.tick);
    expect(again.hash()).toBe(sim.hash());
  });
});

describe('tipado molecular', () => {
  it('agrupa por clon con etiquetas estables entre informes', () => {
    const sc = withPathogen((p) => ({
      ...p,
      importPrevalence: 0.15,
      lab: { ...p.lab, screening: { ...p.lab.screening, specificity: 1 } },
    }));
    const sim = createSim(sc, 12);
    sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
    sim.run(40 * TICKS_PER_DAY);
    const isolates = Object.values(sim.state.lab.isolates);
    expect(isolates.length).toBeGreaterThan(3);
    const half = Math.ceil(isolates.length / 2);
    sim.dispatch({ type: 'requestTyping', isolateIds: isolates.slice(0, half).map((i) => i.id) });
    sim.step();
    sim.dispatch({ type: 'requestTyping', isolateIds: isolates.map((i) => i.id) });
    sim.step();
    expect(sim.state.lab.typingPending).toHaveLength(2);
    sim.run(11 * TICKS_PER_DAY);
    expect(sim.state.lab.typingResults).toHaveLength(2);

    const [first, second] = sim.state.lab.typingResults;
    for (const tr of [first!, second!]) {
      expect(tr.resultTick - tr.requestedTick).toBeGreaterThanOrEqual(base.lab.typing.turnaround.min);
      expect(tr.resultTick - tr.requestedTick).toBeLessThanOrEqual(base.lab.typing.turnaround.max);
      for (const a of tr.isolateIds)
        for (const b of tr.isolateIds) {
          const sameStrain = sim.state.lab.isolates[a]!.strainId === sim.state.lab.isolates[b]!.strainId;
          expect(tr.clusters[a] === tr.clusters[b]).toBe(sameStrain);
        }
    }
    // Estabilidad: un aislado tipado en los dos informes tiene la misma etiqueta.
    for (const id of first!.isolateIds) expect(second!.clusters[id]).toBe(first!.clusters[id]);
  });

  it('rechaza aislados inexistentes', () => {
    const sim = createSim(uciKpc, 13);
    sim.dispatch({ type: 'requestTyping', isolateIds: ['no-existe'] });
    sim.step();
    expect(sim.state.lab.typingPending).toHaveLength(0);
    expect(sim.state.events.find((e) => e.type === 'actionRejected')).toMatchObject({
      reason: 'unknownIsolate',
    });
  });

  it('etiquetas de clon: A, B, ..., Z, AA', () => {
    expect([0, 1, 25, 26, 27].map(cloneLabel)).toEqual(['A', 'B', 'Z', 'AA', 'AB']);
  });

  it('la vista muestra aislados y tipado, pero no la cepa', () => {
    const sim = createSim(highPrev, 14);
    sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
    sim.run(30 * TICKS_PER_DAY);
    const view = sim.getView();
    expect(view.lab.isolates.length).toBeGreaterThan(0);
    expect(JSON.stringify(view)).not.toMatch(/strain|"outcome"|kpc-imp/);
  });
});
