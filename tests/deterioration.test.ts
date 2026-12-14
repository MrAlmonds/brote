import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type Sim } from '../src/engine';
import { uciKpc } from '../src/scenarios';

const scenario = { ...uciKpc, events: [] };
const warning = scenario.deterioration.warningHours;

/** Paciente que va a morir, con la muerte prevista dentro de `hours` horas. */
function dying(sim: Sim, hours: number) {
  const p = Object.values(sim.state.patients)[0]!;
  p.outcome = 'death';
  p.deathCause = { kind: 'cardiac' };
  p.plannedLeaveTick = sim.state.tick + hours;
  return p;
}

describe('causa de muerte y deterioro', () => {
  it('el paciente que va a morir empeora a la vista unas horas antes', () => {
    const sim = createSim(scenario, 5);
    const p = dying(sim, warning + 10);
    sim.run(5);
    expect(sim.getView().beds.find((b) => b.id === p.bedId)?.patient?.deteriorating).toBe(false);
    sim.run(10);
    const view = sim.getView().beds.find((b) => b.id === p.bedId)?.patient;
    expect(view?.deteriorating).toBe(true);
    // La vista dice que empeora, no por qué ni si va a morir.
    expect(JSON.stringify(view)).not.toContain('fatal');
  });

  it('al morir, el cuerpo sigue en la cama hasta que se lo llevan y la cama no se puede ocupar', () => {
    const sim = createSim(scenario, 5);
    const p = dying(sim, 3);
    const bed = sim.state.beds.find((b) => b.id === p.bedId)!;
    sim.run(4);
    expect(sim.state.patients[p.id]).toBeUndefined();
    expect(bed.hold?.patientId).toBe(p.id);
    expect(bed.patientId).toBeNull();
    expect(sim.getView().beds.find((b) => b.id === bed.id)?.deceased).toBe(true);
    // Mientras dura, ningún ingreso ni traslado puede usar la cama.
    for (let i = 0; i < scenario.deterioration.bodyRemovalHours - 1; i++) {
      sim.step();
      expect(sim.state.beds.find((b) => b.id === bed.id)?.patientId).toBeNull();
    }
    sim.run(2);
    expect(bed.hold).toBeNull();
    expect(sim.getView().beds.find((b) => b.id === bed.id)?.deceased).toBe(false);
  });

  it('la muerte consta con su causa; una infección no detectada consta como fallo multiorgánico', () => {
    const seen = (sim2: Sim) => sim2.getView().events.find((e) => e.type === 'death');
    const sim2 = createSim(scenario, 5);
    const q = dying(sim2, 2);
    q.deathCause = { kind: 'infection', site: 'bloodstream', pathogen: scenario.pathogens[0]!.id };
    let undetected;
    for (let i = 0; i < 4 && !undetected; i++) {
      sim2.step();
      undetected = seen(sim2);
    }
    expect(undetected && 'cause' in undetected && undetected.cause.kind).toBe('multiOrgan');

    const sim3 = createSim(scenario, 5);
    const r = dying(sim3, 2);
    r.deathCause = { kind: 'infection', site: 'bloodstream', pathogen: scenario.pathogens[0]!.id };
    sim3.state.lab.known[r.id]!.status[scenario.pathogens[0]!.id] = 'infected';
    let detected;
    for (let i = 0; i < 4 && !detected; i++) {
      sim3.step();
      detected = seen(sim3);
    }
    expect(detected && 'cause' in detected && detected.cause).toMatchObject({
      kind: 'infection',
      site: 'bloodstream',
    });
  });

  it('escalar cuidados a tiempo puede evitar una muerte por infección y siempre cuesta recursos', () => {
    let rescued = 0;
    const N = 60;
    for (let seed = 1; seed <= N; seed++) {
      const sim = createSim(scenario, seed);
      const p = dying(sim, warning);
      p.deathCause = { kind: 'infection', site: 'urinary', pathogen: scenario.pathogens[0]!.id };
      sim.step();
      const budget = sim.state.meters.budget;
      sim.dispatch({ type: 'escalateCare', patientId: p.id });
      sim.step();
      expect(sim.state.actionLog.at(-1)?.rejected).toBeUndefined();
      expect(sim.state.meters.budget).toBeLessThan(budget);
      if (p.outcome === 'discharge') rescued++;
    }
    // Probabilidad base 0,5 (REF_TODO) con la ventana casi entera: ni nunca ni siempre.
    expect(rescued).toBeGreaterThan(5);
    expect(rescued).toBeLessThan(N - 5);
  });

  it('solo se puede escalar a quien empeora y una vez por episodio', () => {
    const sim = createSim(scenario, 5);
    const p = Object.values(sim.state.patients)[0]!;
    sim.dispatch({ type: 'escalateCare', patientId: p.id });
    sim.step();
    expect(sim.state.actionLog.at(-1)?.rejected).toBe('notDeteriorating');
    const q = dying(sim, warning - 1);
    sim.step();
    sim.dispatch({ type: 'escalateCare', patientId: q.id });
    sim.step();
    sim.dispatch({ type: 'escalateCare', patientId: q.id });
    sim.step();
    expect(sim.state.actionLog.at(-1)?.rejected).toBe('noChange');
  });

  it('escalar es determinista: el mismo paciente se salva o no igual con la misma semilla', () => {
    const run = () => {
      const sim = createSim(scenario, 11);
      const p = dying(sim, warning);
      p.deathCause = { kind: 'infection', site: 'urinary', pathogen: scenario.pathogens[0]!.id };
      sim.step();
      sim.dispatch({ type: 'escalateCare', patientId: p.id });
      sim.run(TICKS_PER_DAY * 3);
      return sim.hash();
    };
    expect(run()).toBe(run());
  });

  it('la causa posoperatoria solo existe en pacientes quirúrgicos', () => {
    const lethal = (surgicalProb: number) => ({
      ...scenario,
      services: scenario.services.map((x) => ({ ...x, baselineMortality: 1, surgicalProb })),
    });
    const causes = (sc: typeof scenario) => {
      const sim = createSim(sc, 2);
      return new Set(Object.values(sim.state.patients).map((p) => p.deathCause?.kind));
    };
    expect(causes(lethal(0)).has('postoperative')).toBe(false);
    expect(causes(lethal(1)).has('postoperative')).toBe(true);
  });
});
