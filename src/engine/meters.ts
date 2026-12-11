// Medidores (SPEC §3.6): presupuesto, horas de PCI, camas operativas, confianza de Dirección,
// moral del personal y reputación pública. Game over si la confianza o la reputación llegan a 0.

import { adjustMeter, BUNDLES, dailyCosts, lostBeds, operativeBeds } from './levers';
import { clamp } from './math';
import { dayOf, TICKS_PER_DAY, TICKS_PER_WEEK } from './time';
import type { DailyRecord, Meters, ScenarioDef, SimEvent, SimState, TruthDailyRecord } from './types';

export const DAYS_PER_MONTH = 28;

export function initialMeters(scenario: ScenarioDef, beds: number): Meters {
  const m = scenario.meters.initial;
  return {
    budget: scenario.economy.monthlyBudget,
    pciHours: scenario.economy.weeklyPciHours,
    trust: m.trust,
    morale: m.morale,
    reputation: m.reputation,
    operativeBeds: beds,
  };
}

/** Cada hora: camas operativas y camas perdidas. */
export function hourlyMeters(state: SimState): void {
  state.meters.operativeBeds = operativeBeds(state);
  state.stats.lostBedTicks += lostBeds(state);
  if (!state.admissionsOpen) state.stats.closedTicks++;
}

/** A medianoche: costes diarios, moral y confianza. */
export function dailyMeters(state: SimState, scenario: ScenarioDef, tick: number, events: SimEvent[]): void {
  const mt = scenario.meters;
  const L = state.levers;
  dailyCosts(state, scenario);
  if (tick % (DAYS_PER_MONTH * TICKS_PER_DAY) === 0) state.meters.budget += scenario.economy.monthlyBudget;

  // Moral: vuelve hacia la basal y baja con la carga de las medidas.
  const patients = Object.values(state.patients);
  const precautions = patients.filter((p) => p.precautions.contact).length;
  const nurses = state.staff.filter((s) => s.onDuty && s.role === 'nurse').length;
  const perNurse = patients.length / Math.max(1, nurses);
  const effects = state.dialogs.effects
    .filter((e) => e.kind === 'morale' && e.untilTick > tick)
    .reduce((s, e) => s + e.amount, 0);
  const bundles = BUNDLES.filter((b) => L.bundles[b].active).length;
  const load =
    mt.morale.perPrecautionPatientDay * precautions +
    (L.cohort ? mt.morale.cohortPerDay : 0) +
    (L.audit.active ? mt.morale.auditPerDay : 0) +
    (L.stewardship.active ? mt.morale.stewardshipPerDay : 0) +
    0.1 * bundles +
    mt.morale.workloadPerDay * Math.max(0, perNurse - scenario.staffing.workloadReference);
  const m = state.meters.morale;
  state.meters.morale = clamp(
    m + mt.morale.recoveryPerDay * (mt.morale.baseline - m) - load + effects,
    0,
    100,
  );

  // Confianza de Dirección.
  let trust = 0;
  if (!state.admissionsOpen) trust -= mt.trust.closedAdmissionsPerDay;
  trust -= mt.trust.blockedBedPerDay * (state.admissionsOpen ? lostBeds(state) : 0);
  if (state.meters.budget < 0) trust -= mt.trust.negativeBudgetPerDay;
  if (trust !== 0) adjustMeter(state, 'trust', trust, 'daily', tick, events);
}

/** Al cerrar la semana (después de evaluar las alertas): Dirección mira los indicadores. */
export function weeklyTrust(
  state: SimState,
  scenario: ScenarioDef,
  week: number,
  tick: number,
  events: SimEvent[],
): void {
  const alert = state.surveillance.alerts.some((a) => a.week === week);
  const t = scenario.meters.trust;
  adjustMeter(
    state,
    'trust',
    alert ? t.alertWeek : t.quietWeek,
    alert ? 'alertWeek' : 'quietWeek',
    tick,
    events,
  );
}

/** Registro diario (al final de la última hora del día). */
export function recordDay(state: SimState, tick: number): void {
  const day = dayOf(tick);
  const known = state.lab.known;
  const patients = Object.values(state.patients);
  const rec: DailyRecord = {
    day,
    meters: { ...state.meters },
    census: patients.length,
    knownPositive: patients.filter((p) =>
      Object.values(known[p.id]?.status ?? {}).some((s) => s === 'colonized' || s === 'infected'),
    ).length,
    spent: state.ledger.spent,
  };
  state.history.push(rec);
  const a = state.stats.acquisitions;
  const truth: TruthDailyRecord = {
    day,
    colonized: patients.filter((p) => Object.values(p.carriage).some((c) => c.status === 'C')).length,
    infected: patients.filter((p) => Object.values(p.carriage).some((c) => c.status === 'I')).length,
    cumAcquired: a.hands + a.environment + a.sink,
    cumInfections: state.stats.infections,
    cumAttributableDeaths: state.stats.attributableDeaths,
  };
  state.truthHistory.push(truth);
}

/** ¿Te cesan? */
export function checkGameOver(state: SimState, tick: number, events: SimEvent[]): boolean {
  const cause = state.meters.trust <= 0 ? 'trust' : state.meters.reputation <= 0 ? 'reputation' : null;
  if (!cause) return false;
  state.outcome = { reason: 'fired', cause, tick };
  events.push({ type: 'gameOver', tick, cause });
  return true;
}

export const isEndOfWeek = (tick: number): boolean => (tick + 1) % TICKS_PER_WEEK === 0;
