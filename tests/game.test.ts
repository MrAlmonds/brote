import { describe, expect, it } from 'vitest';
import {
  buildDebrief,
  createSim,
  replay,
  TICKS_PER_DAY,
  type Action,
  type PathogenDef,
  type ScenarioDef,
  type Sim,
  type SimEvent,
  type SimState,
} from '../src/engine';
import { EVENT_SPECS } from '../src/engine/events';
import { weeklyRenewal } from '../src/engine/levers';
import { infectionHazardPerDay } from '../src/engine/progression';
import { handHygieneCompliance } from '../src/engine/transmission';
import { uciKpc } from '../src/scenarios';

const base = uciKpc.pathogens[0]!;
const quiet: ScenarioDef = { ...uciKpc, events: [] };
const withPathogen = (
  patch: (p: PathogenDef) => PathogenDef,
  sc: Partial<ScenarioDef> = {},
): ScenarioDef => ({
  ...quiet,
  ...sc,
  pathogens: [patch(structuredClone(base))],
});

/** Juega hasta el final aplicando una política antes de cada tick. */
function play(sc: ScenarioDef, seed: number, policy: (sim: Sim) => void = () => {}, ticks = Infinity): Sim {
  const sim = createSim(sc, seed);
  for (let i = 0; i < ticks && sim.state.status === 'running'; i++) {
    policy(sim);
    sim.step();
  }
  return sim;
}

const rejectedReason = (sim: Sim, type: Action['type']) =>
  sim.state.events.find((e) => e.type === 'actionRejected' && e.action.type === type)?.type ===
  'actionRejected'
    ? (
        sim.state.events.find((e) => e.type === 'actionRejected' && e.action.type === type) as {
          reason: string;
        }
      ).reason
    : null;

describe('medidores y costes', () => {
  it('empieza con el presupuesto del mes y las horas de la semana', () => {
    const sim = createSim(uciKpc, 1);
    expect(sim.state.meters.budget).toBe(uciKpc.economy.monthlyBudget);
    expect(sim.state.meters.pciHours).toBe(uciKpc.economy.weeklyPciHours);
    expect(sim.state.meters.operativeBeds).toBe(12);
  });

  it('una campaña cobra € y horas, y erosiona un poco la confianza', () => {
    const sim = createSim(quiet, 2);
    const trust = sim.state.meters.trust;
    sim.dispatch({ type: 'hygieneCampaign' });
    sim.step();
    const c = uciKpc.economy.costs.hygieneCampaign;
    expect(sim.state.meters.budget).toBe(uciKpc.economy.monthlyBudget - c.euros);
    expect(sim.state.meters.pciHours).toBe(uciKpc.economy.weeklyPciHours - c.hours);
    expect(sim.state.ledger.spent).toBe(c.euros);
    expect(sim.state.meters.trust).toBeLessThan(trust);
  });

  it('sin presupuesto o sin horas la acción se rechaza y queda registrada', () => {
    const poor = { ...quiet, economy: { ...quiet.economy, monthlyBudget: 100 } };
    const sim = createSim(poor, 3);
    sim.dispatch({ type: 'hygieneCampaign' });
    sim.step();
    expect(rejectedReason(sim, 'hygieneCampaign')).toBe('noBudget');
    expect(sim.state.actionLog[0]!.rejected).toBe('noBudget');
    expect(sim.state.levers.campaigns).toHaveLength(0);

    const busy = { ...quiet, economy: { ...quiet.economy, weeklyPciHours: 1 } };
    const s2 = createSim(busy, 3);
    s2.dispatch({ type: 'startInvestigation' });
    s2.step();
    expect(rejectedReason(s2, 'startInvestigation')).toBe('noHours');
  });

  it('las horas se renuevan cada semana y las palancas continuas reservan las suyas', () => {
    const sim = createSim(quiet, 4);
    sim.dispatch({ type: 'setAudit', enabled: true });
    sim.run(7 * TICKS_PER_DAY + 1);
    const c = uciKpc.economy.costs.auditPerWeek;
    expect(sim.state.meters.pciHours).toBe(uciKpc.economy.weeklyPciHours - c.hours);
    expect(sim.state.levers.audit.active).toBe(true);
  });

  it('si no llegan las horas de la semana, la palanca continua se suspende', () => {
    const sim = createSim(quiet, 5);
    sim.dispatch({ type: 'setAudit', enabled: true });
    sim.dispatch({ type: 'setBundle', bundle: 'cvc', enabled: true });
    sim.step();
    // Una semana con menos horas (p. ej. si el equipo de PCI se reduce): la auditoría ya no cabe.
    const short = { ...quiet, economy: { ...quiet.economy, weeklyPciHours: 4 } };
    const events: SimEvent[] = [];
    weeklyRenewal(sim.state as SimState, short, sim.state.tick, events);
    expect(events).toContainEqual({
      type: 'leverSuspended',
      tick: sim.state.tick,
      lever: 'audit',
      reason: 'noHours',
    });
    expect(sim.state.levers.audit.active).toBe(false);
    expect(sim.state.levers.bundles.cvc.active).toBe(true);
  });

  it('las precauciones de contacto cuestan cada día por paciente', () => {
    const sim = createSim(quiet, 6);
    const ids = Object.keys(sim.state.patients).slice(0, 3);
    for (const id of ids) sim.dispatch({ type: 'setContactPrecautions', patientId: id, enabled: true });
    sim.run(TICKS_PER_DAY + 1);
    const still = ids.filter((id) => sim.state.patients[id]?.precautions.contact).length;
    expect(sim.state.ledger.byItem.contactPrecautions).toBe(
      still * uciKpc.economy.costs.contactPrecautionsPerPatientDay.euros,
    );
  });

  it('el presupuesto llega cada mes', () => {
    const sim = play(quiet, 7, () => {}, 28 * TICKS_PER_DAY + 2);
    expect(sim.state.meters.budget).toBe(2 * uciKpc.economy.monthlyBudget);
  });
});

describe('efectos de las palancas', () => {
  it('la campaña sube el cumplimiento tras el retraso y el efecto decae', () => {
    const sim = createSim(quiet, 8);
    const before = handHygieneCompliance(sim.state, quiet, 'nurse', 'before');
    sim.dispatch({ type: 'hygieneCampaign' });
    sim.run(TICKS_PER_DAY);
    expect(sim.state.modifiers.hygieneBoost).toBe(0); // aún dentro del retraso
    sim.run(3 * TICKS_PER_DAY);
    const peak = sim.state.modifiers.hygieneBoost;
    // Sin casos conocidos que la justifiquen, la campaña llega «porque sí» y rinde menos.
    const cp = quiet.interventions.campaign;
    expect(peak).toBeGreaterThan(0.8 * cp.boost * cp.withoutEvidenceFactor);
    expect(handHygieneCompliance(sim.state, quiet, 'nurse', 'before')).toBeGreaterThan(before);
    sim.run(30 * TICKS_PER_DAY);
    expect(sim.state.modifiers.hygieneBoost).toBeLessThan(peak / 2);
  });

  it('las precauciones de contacto (guantes y bata) reducen la transmisión por manos', () => {
    const sc = withPathogen((p) => ({ ...p, importPrevalence: 0.15, ppeEfficacy: 1 }), {
      staffing: { ...quiet.staffing, ppeCompliance: 1 },
    });
    const everyone = (sim: Sim) => {
      if (sim.state.tick % 6 !== 0) return;
      for (const p of Object.values(sim.state.patients))
        if (!p.precautions.contact)
          sim.dispatch({ type: 'setContactPrecautions', patientId: p.id, enabled: true });
    };
    let none = 0;
    let all = 0;
    for (let s = 1; s <= 12; s++) {
      none += play(sc, s, () => {}, 40 * TICKS_PER_DAY).state.stats.acquisitions.hands;
      all += play(sc, s, everyone, 40 * TICKS_PER_DAY).state.stats.acquisitions.hands;
    }
    expect(none).toBeGreaterThan(10);
    expect(all).toBeLessThan(none * 0.35);
  });

  it('el aislamiento exige habitación individual e implica precauciones de contacto', () => {
    const sim = createSim(quiet, 9);
    const inBay = Object.values(sim.state.patients).find(
      (p) => sim.state.beds.find((b) => b.id === p.bedId)!.roomKind === 'bay',
    );
    const inBox = Object.values(sim.state.patients).find(
      (p) => sim.state.beds.find((b) => b.id === p.bedId)!.roomKind === 'single',
    )!;
    if (inBay) sim.dispatch({ type: 'setIsolation', patientId: inBay.id, enabled: true });
    sim.dispatch({ type: 'setIsolation', patientId: inBox.id, enabled: true });
    sim.step();
    if (inBay) expect(rejectedReason(sim, 'setIsolation')).toBe('notSingleRoom');
    expect(sim.state.patients[inBox.id]!.precautions).toEqual({ contact: true, isolation: true });
  });

  it('la cohorte reserva la sala a positivos conocidos y le dedica una enfermera', () => {
    const sim = createSim(quiet, 10);
    sim.dispatch({ type: 'setCohort', enabled: true });
    sim.step();
    const bay = new Set(sim.state.beds.filter((b) => b.roomKind === 'bay').map((b) => b.id));
    const cohortNurse = sim.state.staff.find((s) => s.onDuty && s.role === 'nurse' && s.cohort)!;
    expect(new Set(cohortNurse.assignedBeds)).toEqual(bay);
    // Ningún ingreso nuevo va a la sala y la enfermera de cohorte solo toca camas de la sala.
    for (let i = 0; i < 10 * TICKS_PER_DAY; i++) {
      sim.step();
      for (const e of sim.state.events) {
        if (e.type === 'admission') expect(bay.has(e.bedId)).toBe(false);
        if (e.type === 'contact') {
          const st = sim.state.staff.find((s) => s.id === e.staffId)!;
          if (st.cohort && st.role === 'nurse') expect(bay.has(e.bedId)).toBe(true);
        }
      }
    }
    expect(sim.state.stats.lostBedTicks).toBeGreaterThan(0);
  });

  it('mover a la cohorte exige ser positivo conocido', () => {
    const sim = createSim(quiet, 11);
    sim.dispatch({ type: 'setCohort', enabled: true });
    sim.step();
    const freeBay = sim.state.beds.find((b) => b.roomKind === 'bay' && b.patientId === null);
    const outside = Object.values(sim.state.patients).find(
      (p) => sim.state.beds.find((b) => b.id === p.bedId)!.roomKind !== 'bay',
    )!;
    if (!freeBay) return;
    sim.dispatch({ type: 'movePatient', patientId: outside.id, bedId: freeBay.id });
    sim.step();
    expect(rejectedReason(sim, 'movePatient')).toBe('notKnownPositive');
  });

  it('los bundles reducen el riesgo de infección asociado al dispositivo', () => {
    const sim = createSim(quiet, 12);
    const p = { ...Object.values(sim.state.patients)[0]!, devices: { cvc: true, urinary: false, mv: false } };
    const before = infectionHazardPerDay(p, base, sim.state.modifiers);
    sim.dispatch({ type: 'setBundle', bundle: 'cvc', enabled: true });
    sim.run(6 * TICKS_PER_DAY);
    const after = infectionHazardPerDay(p, base, sim.state.modifiers);
    expect(after).toBeLessThan(before);
    expect(after).toBeGreaterThan(before / base.progression.relativeRisk.cvc); // no llega a quitar todo el riesgo
  });

  it('el PROA desescala el antibiótico de amplio espectro', () => {
    const broad = (sim: Sim) => Object.values(sim.state.patients).filter((p) => p.abx.broad).length;
    let off = 0;
    let on = 0;
    for (let s = 1; s <= 10; s++) {
      off += broad(play(quiet, s, () => {}, 20 * TICKS_PER_DAY));
      on += broad(
        play(
          quiet,
          s,
          (sim) => sim.state.tick === 0 && sim.dispatch({ type: 'setStewardship', enabled: true }),
          20 * TICKS_PER_DAY,
        ),
      );
    }
    expect(on).toBeLessThan(off);
  });

  it('cerrar ingresos hunde la confianza cada día', () => {
    const sim = createSim(quiet, 13);
    const t0 = sim.state.meters.trust;
    sim.dispatch({ type: 'setAdmissionsOpen', open: false });
    sim.run(5 * TICKS_PER_DAY);
    expect(sim.state.meters.trust).toBeLessThan(t0 - 7);
    expect(sim.state.levers.everClosed).toBe(true);
  });

  it('la desinfección UV exige la habitación vacía', () => {
    const sim = createSim(quiet, 14);
    const occupied = sim.state.beds.find((b) => b.patientId)!;
    sim.dispatch({ type: 'uvDisinfection', roomId: occupied.roomId });
    sim.step();
    expect(rejectedReason(sim, 'uvDisinfection')).toBe('roomOccupied');
  });

  it('la descolonización exige un positivo conocido', () => {
    const sim = createSim(quiet, 15);
    sim.dispatch({ type: 'decolonize', patientId: Object.keys(sim.state.patients)[0]! });
    sim.step();
    expect(rejectedReason(sim, 'decolonize')).toBe('notKnownPositive');
  });
});

describe('eventos con diálogo', () => {
  it('el traslado colonizado llega en su ventana y, sin decisión, se aplica la opción por defecto a las 48 h', () => {
    const sim = createSim(uciKpc, 16);
    const day = sim.state.dialogs.scriptedDay.kpcTransfer!;
    expect(day).toBeGreaterThanOrEqual(6);
    expect(day).toBeLessThanOrEqual(12);
    sim.run((day + 3) * TICKS_PER_DAY);
    const r = sim.state.dialogs.resolved.find((d) => d.eventId === 'kpcTransfer')!;
    expect(r.auto).toBe(true);
    expect(r.option).toBe('acceptStandard');
    expect(r.resolvedTick - r.openedTick).toBe(48);
    expect(sim.state.stats.acquisitions.scripted).toBe(1);
  });

  it('resolver un diálogo es una acción más: el replay lo reproduce exacto', () => {
    const policy = (sim: Sim) => {
      for (const d of sim.state.dialogs.open)
        if (!sim.state.pendingActions.length)
          sim.dispatch({ type: 'resolveEvent', dialogId: d.id, option: d.options.at(-1)! });
    };
    const sim = play(uciKpc, 17, policy, 60 * TICKS_PER_DAY);
    expect(sim.state.dialogs.resolved.some((d) => !d.auto)).toBe(true);
    const again = replay(uciKpc, 17, sim.state.actionLog, sim.state.tick);
    expect(again.hash()).toBe(sim.hash());
  });

  it('rechazar el traslado evita el paciente pero cuesta confianza', () => {
    const sim = play(
      uciKpc,
      18,
      (s) => {
        const d = s.state.dialogs.open.find((x) => x.eventId === 'kpcTransfer');
        if (d) s.dispatch({ type: 'resolveEvent', dialogId: d.id, option: 'refuse' });
      },
      20 * TICKS_PER_DAY,
    );
    expect(sim.state.stats.acquisitions.scripted).toBe(0);
    expect(sim.state.dialogs.resolved.find((d) => d.eventId === 'kpcTransfer')!.option).toBe('refuse');
  });

  it('los eventos aleatorios ocurren el mismo día haga lo que haga el jugador', () => {
    const days = (sim: Sim) =>
      sim.state.dialogs.resolved
        // Los que dependen de lo que se sabe (aislados sin tipar, precauciones) pueden no darse.
        .filter((d) => d.eventId !== 'journalist' && !EVENT_SPECS[d.eventId].requires)
        .map((d) => [d.eventId, d.openedTick]);
    for (const seed of [19, 20, 21]) {
      const a = play(uciKpc, seed);
      const b = play(uciKpc, seed, (s) => s.state.tick === 0 && s.dispatch({ type: 'hygieneCampaign' }));
      expect(days(b)).toEqual(days(a));
    }
  });

  it('una opción inexistente se rechaza', () => {
    const sim = createSim(uciKpc, 22);
    const day = sim.state.dialogs.scriptedDay.kpcTransfer!;
    sim.run(day * TICKS_PER_DAY + 10);
    const d = sim.state.dialogs.open[0]!;
    sim.dispatch({ type: 'resolveEvent', dialogId: d.id, option: 'inventada' });
    sim.step();
    expect(rejectedReason(sim, 'resolveEvent')).toBe('invalidOption');
  });

  it('se disparan al menos 6 tipos de evento a lo largo de muchas partidas', () => {
    const seen = new Set<string>();
    for (let s = 1; s <= 25; s++) for (const d of play(uciKpc, s).state.dialogs.resolved) seen.add(d.eventId);
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });
});

describe('game over', () => {
  const fragile: ScenarioDef = {
    ...quiet,
    meters: { ...quiet.meters, initial: { ...quiet.meters.initial, trust: 5 } },
  };

  it('si la confianza llega a 0 te cesan y la partida termina', () => {
    const sim = createSim(fragile, 23);
    sim.dispatch({ type: 'setAdmissionsOpen', open: false });
    sim.runToEnd();
    expect(sim.state.outcome?.reason).toBe('fired');
    expect(sim.state.outcome?.cause).toBe('trust');
    expect(sim.state.tick).toBeLessThan(sim.state.endTick);
    expect(sim.state.events.some((e) => e.type === 'gameOver')).toBe(true);
    const debrief = buildDebrief(sim);
    expect(debrief.result.stars).toBe(0);
  });

  it('una partida completa termina con desenlace "completed"', () => {
    const sim = play(quiet, 24);
    expect(sim.state.outcome).toEqual({ reason: 'completed', cause: null, tick: sim.state.endTick });
  });
});

describe('contrafactual, puntuación y debrief', () => {
  it('sin acciones, la partida ES su contrafactual (números aleatorios comunes)', () => {
    for (const seed of [25, 26, 27]) {
      const d = buildDebrief(play(uciKpc, seed));
      expect(d.result.player).toEqual(d.result.counterfactual);
      expect(
        d.timeline.every((t) => t.counterfactual && t.real.cumAcquired === t.counterfactual.cumAcquired),
      ).toBe(true);
    }
  });

  it('intervenir pronto reduce la transmisión frente al contrafactual', () => {
    let player = 0;
    let cf = 0;
    for (let s = 1; s <= 8; s++) {
      const d = buildDebrief(
        play(uciKpc, s, (sim) => {
          if (sim.state.tick === 0) {
            sim.dispatch({ type: 'hygieneCampaign' });
            sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
            sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
          }
          if (sim.state.tick % 12 === 0)
            for (const p of Object.values(sim.state.patients))
              if (
                !p.precautions.contact &&
                Object.values(sim.state.lab.known[p.id]!.status).some(
                  (x) => x !== 'unknown' && x !== 'negative',
                )
              )
                sim.dispatch({ type: 'setContactPrecautions', patientId: p.id, enabled: true });
        }),
      );
      player += d.result.player.acquired;
      cf += d.result.counterfactual.acquired;
    }
    expect(player).toBeLessThan(cf);
  });

  it('la puntuación suma sus componentes y las estrellas cuentan objetivos cumplidos', () => {
    const d = buildDebrief(play(uciKpc, 28));
    const r = d.result;
    expect(r.score).toBe(
      Math.max(
        0,
        r.items.reduce((s, i) => s + i.points, 0),
      ),
    );
    expect(r.stars).toBe(r.objectives[0]!.met ? r.objectives.filter((o) => o.met).length : 0);
    expect(r.objectives.map((o) => o.id)).toEqual([
      'controlTransmission',
      'earlyDetection',
      'sustainableCare',
    ]);
  });

  it('el debrief cuenta portadores reales y detectados, y clasifica las alertas', () => {
    const sim = play(
      withPathogen((p) => ({ ...p, importPrevalence: 0.06 })),
      29,
      (s) => {
        if (s.state.tick === 0) s.dispatch({ type: 'setWeeklyScreening', enabled: true });
      },
    );
    const d = buildDebrief(sim);
    expect(d.timeline).toHaveLength(uciKpc.durationDays);
    expect(d.detection.realCarriers).toBeGreaterThan(0);
    expect(d.detection.detectedCarriers).toBeLessThanOrEqual(d.detection.realCarriers);
    expect(d.detection.neverDetected).toBe(d.detection.realCarriers - d.detection.detectedCarriers);
    for (const a of d.alerts) {
      expect(a.realCasesInAlert).toBeLessThanOrEqual(a.casesInAlert);
      expect(a.verdict === 'truePositive').toBe(
        a.realCasesInAlert > 0 && 2 * a.realCasesInAlert >= a.casesInAlert,
      );
    }
    expect(d.decisions[0]!.action.type).toBe('setWeeklyScreening');
  });
});

describe('determinismo y vista', () => {
  it('misma semilla y mismas acciones → mismo estado', () => {
    const policy = (sim: Sim) => {
      if (sim.state.tick === 30) sim.dispatch({ type: 'setCohort', enabled: true });
      if (sim.state.tick === 50) sim.dispatch({ type: 'hygieneCampaign' });
      if (sim.state.tick === 70) sim.dispatch({ type: 'setStewardship', enabled: true });
    };
    expect(play(uciKpc, 30, policy, 30 * TICKS_PER_DAY).hash()).toBe(
      play(uciKpc, 30, policy, 30 * TICKS_PER_DAY).hash(),
    );
  });

  it('la vista incluye medidores, palancas y diálogos, pero no la verdad', () => {
    const sim = play(uciKpc, 31, () => {}, 20 * TICKS_PER_DAY);
    const view = sim.getView();
    expect(view.meters.budget).toBe(sim.state.meters.budget);
    expect(view.dialogs.resolved.length).toBeGreaterThan(0);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/carriage|strain|transfer-|truthHistory|cumAcquired|"hands"/);
  });
});
