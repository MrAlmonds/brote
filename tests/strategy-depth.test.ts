import { describe, expect, it } from 'vitest';
import {
  computeResult,
  createSim,
  TICKS_PER_DAY,
  truthSummary,
  type Alert,
  type ScenarioDef,
  type Sim,
} from '../src/engine';
import { openDialog } from '../src/engine/events';
import { labDelayTicks } from '../src/engine/lab';
import { weeklyRenewal } from '../src/engine/levers';
import { uciKpc } from '../src/scenarios';

const quiet: ScenarioDef = { ...uciKpc, events: [] };

/** Una alerta de vigilancia reciente: lo que «justifica» actuar con lo que sabe la unidad. */
function withRecentAlert(sim: Sim): void {
  const alert: Alert = {
    id: 'AL001',
    tick: sim.state.tick,
    week: 0,
    metric: 'acquisition',
    method: 'threshold',
    observed: 3,
    expected: 0.5,
    statistic: 0.01,
  };
  sim.state.surveillance.alerts.push(alert);
}

describe('la campaña de higiene sirve más con datos que la justifiquen', () => {
  const cp = quiet.interventions.campaign;

  it('sin casos conocidos ni alerta, rinde menos', () => {
    const sim = createSim(quiet, 3);
    sim.run(30);
    sim.dispatch({ type: 'hygieneCampaign' });
    sim.step();
    expect(sim.state.levers.campaigns.at(-1)!.strength).toBeCloseTo(cp.withoutEvidenceFactor);
  });

  it('con una alerta reciente, rinde más', () => {
    const sim = createSim(quiet, 3);
    sim.run(30);
    withRecentAlert(sim);
    sim.dispatch({ type: 'hygieneCampaign' });
    sim.step();
    expect(sim.state.levers.campaigns.at(-1)!.strength).toBeCloseTo(cp.withEvidenceFactor);
    expect(cp.withEvidenceFactor).toBeGreaterThan(cp.withoutEvidenceFactor);
  });
});

describe('Dirección recuerda los cierres de ingresos', () => {
  const memory = quiet.meters.memory;

  it('cerrar sin casos que lo respalden cuesta confianza; con una alerta, no', () => {
    const a = createSim(quiet, 4);
    a.run(30);
    const before = a.state.meters.trust;
    a.dispatch({ type: 'setAdmissionsOpen', open: false });
    a.step();
    expect(a.state.levers.memory).toEqual({ closures: 1, unjustifiedClosures: 1 });
    expect(a.state.meters.trust).toBeLessThanOrEqual(before - memory.unjustifiedClosureTrust + 1);

    const b = createSim(quiet, 4);
    b.run(30);
    withRecentAlert(b);
    const beforeB = b.state.meters.trust;
    b.dispatch({ type: 'setAdmissionsOpen', open: false });
    b.step();
    expect(b.state.levers.memory).toEqual({ closures: 1, unjustifiedClosures: 0 });
    expect(b.state.meters.trust).toBeGreaterThan(beforeB - memory.unjustifiedClosureTrust);
  });

  it('cada cierre anterior encarece el siguiente día con los ingresos cerrados', () => {
    const lossOverDay = (closuresBefore: number): number => {
      const sim = createSim(quiet, 5);
      sim.run(30);
      withRecentAlert(sim);
      sim.state.levers.memory.closures = closuresBefore;
      sim.dispatch({ type: 'setAdmissionsOpen', open: false });
      sim.step();
      const t0 = sim.state.meters.trust;
      sim.run(TICKS_PER_DAY);
      return t0 - sim.state.meters.trust;
    };
    expect(lossOverDay(3)).toBeGreaterThan(lossOverDay(0));
  });

  it('repetir la orden sin cambios se rechaza', () => {
    const sim = createSim(quiet, 6);
    sim.dispatch({ type: 'setAdmissionsOpen', open: true });
    sim.step();
    expect(sim.state.actionLog.at(-1)?.rejected).toBe('noChange');
  });
});

describe('buscar casos cuesta horas del equipo', () => {
  const costs = quiet.economy.costs;

  it('activar el cribado semanal y el del ingreso gasta horas al momento y cada semana', () => {
    const sim = createSim(quiet, 7);
    const h0 = sim.state.meters.pciHours;
    sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
    sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
    sim.step();
    expect(sim.state.meters.pciHours).toBeCloseTo(
      h0 - costs.weeklyScreeningReviewPerWeek.hours - costs.admissionScreeningReviewPerWeek.hours,
    );
    // Al empezar la semana siguiente se renuevan las horas y se vuelve a reservar lo del cribado.
    const events: Parameters<typeof weeklyRenewal>[3] = [];
    weeklyRenewal(sim.state, quiet, sim.state.tick, events);
    expect(sim.state.meters.pciHours).toBeCloseTo(
      quiet.economy.weeklyPciHours -
        costs.weeklyScreeningReviewPerWeek.hours -
        costs.admissionScreeningReviewPerWeek.hours,
    );
    expect(sim.state.lab.screening.weekly).toBe(true);
  });

  it('sin horas, el cribado semanal se suspende al empezar la semana', () => {
    const sim = createSim(quiet, 7);
    sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
    sim.step();
    const tight: ScenarioDef = {
      ...quiet,
      economy: { ...quiet.economy, weeklyPciHours: costs.weeklyScreeningReviewPerWeek.hours - 1 },
    };
    const events: Parameters<typeof weeklyRenewal>[3] = [];
    weeklyRenewal(sim.state, tight, sim.state.tick, events);
    expect(sim.state.lab.screening.weekly).toBe(false);
    expect(events.some((e) => e.type === 'leverSuspended' && e.lever === 'weeklyScreening')).toBe(true);
  });

  it('la limpieza reforzada también necesita supervisión', () => {
    const sim = createSim(quiet, 7);
    const h0 = sim.state.meters.pciHours;
    sim.dispatch({ type: 'setReinforcedCleaning', enabled: true });
    sim.step();
    expect(sim.state.meters.pciHours).toBeCloseTo(h0 - costs.reinforcedCleaningReviewPerWeek.hours);
    expect(sim.state.levers.reinforcedCleaning).toBe(true);
  });
});

describe('avería del laboratorio', () => {
  function outage(option?: string): Sim {
    const sim = createSim(quiet, 8);
    sim.run(10);
    const state = sim.state;
    const dialog = openDialog({ state, scenario: quiet, tick: state.tick, events: [] }, 'labOutage');
    if (option) {
      sim.dispatch({ type: 'resolveEvent', dialogId: dialog.id, option });
      sim.step();
    }
    return sim;
  }

  it('retrasa los resultados días si nadie hace nada', () => {
    const sim = outage();
    expect(labDelayTicks(sim.state, sim.state.tick)).toBe(2 * TICKS_PER_DAY);
  });

  it('el laboratorio externo y la priorización lo acortan', () => {
    const external = labDelayTicks(outage('externalLab').state, 11);
    const triage = labDelayTicks(outage('triage').state, 11);
    expect(external).toBeLessThan(triage);
    expect(triage).toBeLessThan(2 * TICKS_PER_DAY);
  });

  it('pasada una semana, vuelve la normalidad', () => {
    const sim = outage();
    sim.run(8 * TICKS_PER_DAY);
    expect(labDelayTicks(sim.state, sim.state.tick)).toBe(0);
  });
});

describe('objetivos que chocan y detección en la puntuación', () => {
  const cf = { acquired: 5, infections: 1, attributableDeaths: 0 };
  const sustainable = (s: ScenarioDef) => s.objectives.find((o) => o.id === 'sustainableCare')!;

  it('cuidar sin paralizar el hospital falla con demasiados días-cama perdidos o ingresos cerrados', () => {
    const sim = createSim(quiet, 9);
    const o = sustainable(quiet);
    if (o.id !== 'sustainableCare') throw new Error('objetivo inesperado');
    sim.state.meters.morale = o.minMorale + 10;
    const ok = computeResult(sim.state, quiet, cf).objectives.find((x) => x.id === 'sustainableCare')!;
    expect(ok.met).toBe(true);
    sim.state.stats.lostBedTicks = (o.maxLostBedDays + 1) * TICKS_PER_DAY;
    expect(computeResult(sim.state, quiet, cf).objectives.find((x) => x.id === 'sustainableCare')!.met).toBe(
      false,
    );
    sim.state.stats.lostBedTicks = 0;
    sim.state.stats.closedTicks = (o.maxClosedDays + 1) * TICKS_PER_DAY;
    expect(computeResult(sim.state, quiet, cf).objectives.find((x) => x.id === 'sustainableCare')!.met).toBe(
      false,
    );
    sim.state.stats.closedTicks = 0;
    sim.state.meters.morale = o.minMorale - 1;
    expect(computeResult(sim.state, quiet, cf).objectives.find((x) => x.id === 'sustainableCare')!.met).toBe(
      false,
    );
  });

  it('un brote sin detectar resta el tope de días; sin brote no resta nada', () => {
    const sim = createSim(quiet, 9);
    const sc = quiet.scoring;
    const noOutbreak = computeResult(sim.state, quiet, cf).items.find((i) => i.id === 'detection')!;
    expect(noOutbreak.points).toBe(0);
    sim.state.stats.transmittedStrains = { S1: 1 };
    sim.state.stats.outbreakStartTick = 0;
    const undetected = computeResult(sim.state, quiet, cf).items.find((i) => i.id === 'detection')!;
    expect(undetected.value).toBe(sc.detectionCapDays);
    expect(undetected.points).toBe(-sc.perDetectionDay * sc.detectionCapDays);
    expect(truthSummary(sim.state).acquired).toBe(0);
  });
});
