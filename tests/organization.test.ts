// Bloque D: organización del laboratorio (cupo, fin de semana, PCR), personajes que piden y deciden y
// notificación obligatoria a Salud Pública.

import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type EventId, type ScenarioDef, type Sim } from '../src/engine';
import { openDialog } from '../src/engine/events';
import { uciKpc } from '../src/scenarios';

const quiet: ScenarioDef = { ...uciKpc, events: [] };
const truth = (sim: Sim) => sim.getTruth() as Sim['state'];

/** Avanza hasta el día y la hora indicados. */
function runTo(sim: Sim, day: number, hour: number): void {
  sim.run(day * TICKS_PER_DAY + hour - sim.state.tick);
}

/** Pide un frotis a cada ingresado y devuelve los resultados de cribado que lleguen en los días siguientes. */
function screenAllAndCollect(sim: Sim, days: number) {
  sim.dispatch({ type: 'pointPrevalenceScreening' });
  const results = [];
  for (let i = 0; i < days * TICKS_PER_DAY; i++) {
    sim.step();
    for (const e of sim.state.events)
      if (e.type === 'labResult' && e.result.kind === 'screening' && e.result.reason === 'point')
        results.push({ ...e.result, deliveredTick: e.tick });
  }
  return results;
}

describe('laboratorio: cultivo, PCR, cupo y fin de semana', () => {
  it('la PCR llega en su plazo, también en fin de semana, y no tiene cupo', () => {
    const sim = createSim(quiet, 3);
    runTo(sim, 4, 9); // viernes por la mañana
    sim.dispatch({ type: 'setScreeningMethod', method: 'pcr' });
    sim.step();
    const tat = uciKpc.pathogens[0]!.lab.screening.pcr.turnaround;
    const results = screenAllAndCollect(sim, 3);
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.method).toBe('pcr');
      expect(r.delay).toBeNull();
      expect(r.deliveredTick - r.takenTick).toBeGreaterThanOrEqual(tat.min);
      expect(r.deliveredTick - r.takenTick).toBeLessThanOrEqual(tat.max);
    }
  });

  it('el cultivo de un viernes que tocaría leer en fin de semana sale el lunes a la hora de la tanda', () => {
    const sim = createSim(quiet, 3);
    runTo(sim, 4, 9);
    const results = screenAllAndCollect(sim, 4);
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.method).toBe('culture');
      const day = Math.floor(r.deliveredTick / TICKS_PER_DAY);
      expect(day % 7).toBe(0); // lunes
      expect(r.deliveredTick % TICKS_PER_DAY).toBe(uciKpc.labOps.mondayReleaseHour);
      expect(r.delay).not.toBeNull();
    }
  });

  it('pasado el cupo diario, los cultivos esperan al día siguiente', () => {
    const small: ScenarioDef = { ...quiet, labOps: { ...quiet.labOps, cultureCapacityPerDay: 3 } };
    const sim = createSim(small, 5);
    runTo(sim, 0, 9); // lunes: sin fin de semana de por medio
    const results = screenAllAndCollect(sim, 4);
    const tat = uciKpc.pathogens[0]!.lab.screening.turnaround;
    const waited = results.filter((r) => r.delay === 'capacity');
    expect(results.length).toBeGreaterThan(3);
    expect(results.filter((r) => r.delay === null)).toHaveLength(3);
    expect(waited.length).toBe(results.length - 3);
    for (const r of waited)
      expect(r.deliveredTick - r.takenTick).toBeGreaterThan(tat.min + TICKS_PER_DAY - 1);
  });

  it('cada técnica cobra su precio por muestra', () => {
    const c = uciKpc.economy.costs;
    expect(c.screeningPcrSample.euros).toBeGreaterThan(c.screeningSample.euros);
    for (const method of ['culture', 'pcr'] as const) {
      const sim = createSim(quiet, 4);
      sim.run(10);
      sim.dispatch({ type: 'setScreeningMethod', method });
      sim.step();
      const before = sim.state.ledger.byItem.screening ?? 0;
      const n = Object.keys(sim.state.patients).length;
      sim.dispatch({ type: 'pointPrevalenceScreening' });
      sim.step();
      const per = method === 'pcr' ? c.screeningPcrSample.euros : c.screeningSample.euros;
      expect((sim.state.ledger.byItem.screening ?? 0) - before).toBeCloseTo(n * per, 6);
    }
  });
});

/** Partida en la que la vigilancia acaba de dar una alerta: hay sospecha de brote. */
function withSuspicion(seed = 2): Sim {
  const sim = createSim(quiet, seed);
  sim.run(24);
  const s = truth(sim);
  s.surveillance.alerts.push({
    id: 'A-test',
    tick: s.tick,
    week: 0,
    metric: 'acquisition',
    method: 'threshold',
    observed: 3,
    expected: 0.5,
    statistic: 0.01,
  });
  sim.step();
  return sim;
}

describe('notificación obligatoria a Salud Pública', () => {
  it('sin sospecha de brote no corre ningún plazo', () => {
    const sim = createSim(quiet, 2);
    sim.run(48);
    expect(sim.state.levers.notification.openedTick).toBeNull();
  });

  it('con una alerta empieza el plazo; si vence sin notificar, baja la confianza', () => {
    const sim = withSuspicion();
    const n = sim.state.levers.notification;
    expect(n.openedTick).not.toBeNull();
    expect(n.dueTick).toBe(n.openedTick! + uciKpc.notification.deadlineHours);
    let overdue = 0;
    let trust = 0;
    while (sim.state.tick <= n.dueTick! + 1) {
      sim.step();
      for (const e of sim.state.events) {
        if (e.type === 'notificationOverdue') overdue++;
        if (e.type === 'meterDelta' && e.source === 'notificationOverdue' && e.meter === 'trust')
          trust += e.amount;
      }
    }
    expect(overdue).toBe(1);
    expect(trust).toBe(-uciKpc.notification.overdue.trust);
    expect(sim.state.levers.notification.overdue).toBe(true);
  });

  it('notificar dentro de plazo cumple la obligación y suma confianza', () => {
    const sim = withSuspicion();
    sim.dispatch({ type: 'communicate', to: 'publicHealth' });
    sim.step();
    const onTime = sim.state.events.filter(
      (e) => e.type === 'meterDelta' && e.source === 'notificationOnTime',
    );
    expect(onTime).toHaveLength(1);
    sim.run(uciKpc.notification.deadlineHours + 2);
    expect(sim.state.levers.notification.notifiedTick).not.toBeNull();
    expect(sim.state.levers.notification.overdue).toBe(false);
  });
});

function decide(id: EventId, option: string, prepare?: (s: Sim) => void): Sim {
  const sim = createSim(quiet, 1);
  sim.run(10);
  prepare?.(sim);
  const s = truth(sim);
  const d = openDialog({ state: s, scenario: quiet, tick: s.tick, events: [] }, id);
  sim.dispatch({ type: 'resolveEvent', dialogId: d.id, option });
  sim.step();
  return sim;
}

describe('personajes que piden y deciden', () => {
  it('sumarse a la ronda del PROA reduce el amplio espectro tres semanas', () => {
    const sim = decide('proaRound', 'join');
    const e = sim.state.dialogs.effects.find((x) => x.source === 'proaRound');
    expect(e?.kind).toBe('broadAbx');
    expect(e!.amount).toBeLessThan(0);
    expect(e!.untilTick - sim.state.tick).toBeGreaterThan(20 * TICKS_PER_DAY);
  });

  it('Microbiología tipa los aislados sin cobrar el tipado', () => {
    const sim = decide('microbiologyCall', 'typeNow', (x) => {
      const s = truth(x);
      for (const id of ['I1', 'I2'])
        s.lab.isolates[id] = { id, pathogen: 'kpc', patientId: 'P0001', takenTick: 0, strainId: 'kpc-1' };
    });
    expect(sim.state.lab.typingPending).toHaveLength(1);
    expect(sim.state.lab.typingPending[0]!.isolateIds).toEqual(['I1', 'I2']);
    expect(sim.state.ledger.byItem.typing ?? 0).toBe(0);
  });

  it('ceder ante el jefe escéptico baja la higiene de los médicos', () => {
    const sim = decide('skepticalChief', 'giveIn');
    const e = sim.state.dialogs.effects.find((x) => x.source === 'skepticalChief');
    expect(e).toMatchObject({ kind: 'roleHygiene', role: 'doctor' });
    expect(e!.amount).toBeLessThan(0);
  });

  it('no presentarse a la comisión de infecciones resta confianza', () => {
    const sim = decide('infectionCommittee', 'skip');
    const d = sim.state.events.find((e) => e.type === 'meterDelta' && e.source === 'infectionCommittee');
    expect(d).toMatchObject({ meter: 'trust', amount: -4 });
  });
});
