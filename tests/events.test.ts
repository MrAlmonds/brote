import { describe, expect, it } from 'vitest';
import {
  createSim,
  EVENT_SPECS,
  replay,
  runFuture,
  summarizeFutures,
  TICKS_PER_DAY,
  truthSummary,
  type EventId,
  type ScenarioDef,
  type Sim,
} from '../src/engine';
import { openDialog } from '../src/engine/events';
import { uciKpc } from '../src/scenarios';

const quiet: ScenarioDef = { ...uciKpc, events: [] };

/** Partida sin eventos propios, con el aviso `id` abierto a mano. */
function withDialog(id: EventId, seed = 1): { sim: Sim; dialogId: string } {
  const sim = createSim(quiet, seed);
  sim.run(10);
  const state = sim.getTruth() as Sim['state'];
  const dialog = openDialog({ state, scenario: quiet, tick: state.tick, events: [] }, id);
  return { sim, dialogId: dialog.id };
}

function choose(id: EventId, option: string, prepare?: (s: Sim) => void): Sim {
  const { sim, dialogId } = withDialog(id);
  prepare?.(sim);
  sim.dispatch({ type: 'resolveEvent', dialogId, option });
  sim.step();
  return sim;
}

const paid = Object.entries(EVENT_SPECS).flatMap(([id, spec]) =>
  Object.entries(spec.costs ?? {}).map(([option, cost]) => ({ id: id as EventId, option, cost: cost! })),
);

describe('opciones de los avisos', () => {
  it('hay opciones con coste en los avisos que lo anuncian', () => {
    expect(paid.map((p) => `${p.id}.${p.option}`).sort()).toEqual([
      'abxPressure.negotiate',
      'airborneCase.maskAndSingle',
      'airborneCase.negativeRoom',
      'buildingWorks.filters',
      'buildingWorks.seal',
      'chiefAlly.jointSession',
      'chiefSpreads.memo',
      'chiefSpreads.roundTogether',
      'dischargePressure.dischargeInformed',
      'echoRequest.tee',
      'echoRequest.tte',
      'erBedRequest.negotiate',
      'externalAudit.prepare',
      'familyInfo.explain',
      'feverCase.cultureAndTherapy',
      'feverCase.cultures',
      'infectionCommittee.present',
      'infectionCommittee.sendWritten',
      'labOutage.externalLab',
      'labOutage.triage',
      'microbiologyCall.typeNow',
      'newResident.training',
      'prevalenceSurvey.participate',
      'proaRound.delegate',
      'proaRound.join',
      'redLine.removeAndSample',
      'redLine.removeOnly',
      'residenceCall.help',
      'residentChampion.support',
      'residentCopied.session',
      'residentCopied.talk',
      'residentHurt.listen',
      'rubStockout.emergencyPurchase',
      'skepticalChief.showData',
      'staffShortage.agency',
      'surgicalPressure.negotiate',
      'waterSample.flush',
      'waterSample.sample',
      'weeklyMeeting.antibiotics',
      'weeklyMeeting.handHygiene',
      'weeklyMeeting.team',
    ]);
  });

  it.each(paid)('$id → $option cobra lo que anuncia', ({ id, option, cost }) => {
    const before = withDialog(id).sim.state.meters;
    const sim = choose(id, option);
    expect(sim.state.dialogs.resolved.at(-1)).toMatchObject({ eventId: id, option, auto: false });
    expect(sim.state.meters.pciHours).toBeCloseTo(before.pciHours - cost.hours, 6);
    expect(sim.state.meters.budget).toBeCloseTo(before.budget - cost.euros, 6);
  });

  it.each(paid)('$id → $option sin recursos se rechaza y el aviso sigue abierto', ({ id, option, cost }) => {
    const sim = choose(id, option, (s) => {
      const m = (s.getTruth() as Sim['state']).meters;
      m.budget = 0;
      m.pciHours = 0;
    });
    expect(sim.state.dialogs.open.map((d) => d.eventId)).toContain(id);
    expect(sim.state.actionLog.at(-1)?.rejected).toBe(cost.euros > 0 ? 'noBudget' : 'noHours');
  });

  it('participar en el corte de prevalencia criba a todos', () => {
    const sim = choose('prevalenceSurvey', 'participate');
    expect(sim.state.stats.samples.screening).toBe(Object.keys(sim.state.patients).length);
  });

  it('formar al residente corta su efecto en un día; la compra urgente, la rotura', () => {
    const trained = choose('newResident', 'training');
    const e1 = trained.state.dialogs.effects.find((e) => e.source === 'newResident')!;
    expect(e1.untilTick - trained.state.tick).toBeLessThanOrEqual(TICKS_PER_DAY);
    const bought = choose('rubStockout', 'emergencyPurchase');
    const e2 = bought.state.dialogs.effects.find((e) => e.source === 'rubStockout')!;
    expect(e2.untilTick - bought.state.tick).toBeLessThanOrEqual(12);
  });

  it('negociar con cirugía cuesta menos confianza que negarse', () => {
    const trust = (o: string) => choose('surgicalPressure', o).state.meters.trust;
    expect(trust('negotiate')).toBeGreaterThan(trust('refuse'));
  });

  it('preparar la auditoría sube el cumplimiento medido', () => {
    const measured = (o: string) =>
      choose('externalAudit', o).state.dialogs.resolved.at(-1)!.data.measured as number;
    expect(measured('prepare')).toBeGreaterThan(measured('asUsual'));
  });
});

describe('rechazar el traslado', () => {
  it('la cepa puede llegar después, sin aviso ni precauciones', () => {
    const always: ScenarioDef = {
      ...quiet,
      transferPatient: { ...quiet.transferPatient, refusedReturnProb: 1 },
    };
    const sim = createSim(always, 4);
    sim.run(10);
    const state = sim.getTruth() as Sim['state'];
    const d = openDialog({ state, scenario: always, tick: state.tick, events: [] }, 'kpcTransfer');
    sim.dispatch({ type: 'resolveEvent', dialogId: d.id, option: 'refuse' });
    sim.run(24 * TICKS_PER_DAY);
    expect(sim.state.stats.acquisitions.scripted).toBe(1);
    const all = [...Object.values(sim.state.patients), ...sim.state.departed];
    const p = all.find((x) => x.carriage.kpc!.acquiredBy === 'scripted')!;
    expect(p.admittedTick).toBeGreaterThan(d.openedTick + 5 * TICKS_PER_DAY);
    if ('transferIn' in p) expect(p.transferIn).toBe(false);
  });
});

describe('repetir con otro azar', () => {
  it('cambia lo que pasa dentro, no quién llega, y es determinista', () => {
    const end = 40 * TICKS_PER_DAY;
    const runs = [1, 2, 3, 4, 5, 6].map((c) => runFuture(uciKpc, 22, end, c));
    expect(runs).toEqual([1, 2, 3, 4, 5, 6].map((c) => runFuture(uciKpc, 22, end, c)));
    expect(new Set(runs).size).toBeGreaterThan(1);
    const a = createSim(uciKpc, 22);
    const b = createSim(uciKpc, 22, { chance: 3 });
    a.run(end);
    b.run(end);
    expect(b.state.stats.arrivals).toBe(a.state.stats.arrivals);
    expect(runFuture(uciKpc, 22, end, 0)).toBe(truthSummary(a.state).acquired);
  });

  it('resume los futuros con mediana e intervalo', () => {
    const xs = Array.from({ length: 21 }, (_, i) => 20 - i);
    expect(summarizeFutures(xs)).toEqual({ n: 21, low: 1, median: 10, high: 19 });
    expect(summarizeFutures([])).toBeNull();
  });
});

describe('partidas con órdenes al azar', () => {
  it('siempre terminan, sin valores imposibles, y se reproducen', () => {
    for (const seed of [31, 32, 33]) {
      const sim = createSim(uciKpc, seed);
      let x = seed;
      const rnd = (n: number) => (x = (x * 48271) % 2147483647) % n;
      while (sim.state.status === 'running') {
        if (sim.state.tick % 5 === 0) {
          const v = sim.getView();
          const beds = v.beds.filter((b) => b.patient);
          const bed = beds[rnd(Math.max(1, beds.length))];
          const id = bed?.patient?.id ?? 'P0001';
          const all = [
            { type: 'screenPatient', patientId: id },
            { type: 'setContactPrecautions', patientId: id, enabled: rnd(2) === 0 },
            { type: 'decolonize', patientId: id },
            { type: 'movePatient', patientId: id, bedId: v.beds[rnd(v.beds.length)]!.id },
            { type: 'setCohort', enabled: rnd(2) === 0 },
            { type: 'setAudit', enabled: rnd(2) === 0 },
            { type: 'hygieneCampaign' },
          ] as const;
          sim.dispatch(all[rnd(all.length)]!);
          const d = v.dialogs.open[0];
          if (d)
            sim.dispatch({ type: 'resolveEvent', dialogId: d.id, option: d.options[rnd(d.options.length)]! });
        }
        sim.step();
        const m = sim.state.meters;
        for (const k of ['trust', 'morale', 'reputation'] as const) {
          expect(m[k]).toBeGreaterThanOrEqual(0);
          expect(m[k]).toBeLessThanOrEqual(100);
        }
        expect(Number.isFinite(m.budget) && m.pciHours >= -1e-9).toBe(true);
      }
      expect(replay(uciKpc, seed, sim.state.actionLog, sim.state.tick).hash()).toBe(sim.hash());
    }
  });
});

describe('pedido de gel', () => {
  const run = (option: 'emergencyPurchase' | 'soapAndWater') => {
    const sim = choose('rubStockout', option);
    const seen: string[] = [];
    let shortHours = 0;
    for (let i = 0; i < 24 * 14; i++) {
      sim.step();
      for (const e of sim.getView().events) if (e.type === 'supply') seen.push(e.state);
      if (!sim.state.modifiers.rubAvailable) shortHours++;
    }
    return { seen, shortHours };
  };

  it('esperando, el gel falta una semana después y luego llega el pedido', () => {
    const r = run('soapAndWater');
    expect(r.seen).toEqual(['runout', 'arrived']);
    expect(r.shortHours).toBeGreaterThan(0);
  });

  it('con compra urgente llega antes de que falte', () => {
    expect(run('emergencyPurchase')).toEqual({ seen: ['arrived'], shortHours: 0 });
  });
});
