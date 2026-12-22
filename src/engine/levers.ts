// Palancas del jugador (SPEC §3.7): coste, retraso, efecto, efectos secundarios y decaimiento.
//
// - Los costes puntuales se cobran al aplicar la acción; si no hay € o horas, la acción se rechaza.
// - Los costes continuos (precauciones, cohorte, limpieza reforzada) se cobran cada día y pueden dejar
//   el presupuesto en negativo (eso hunde la confianza de Dirección). Las horas semanales de las palancas
//   continuas (auditoría, PROA, bundles, investigación) se reservan al empezar cada semana; si no llegan,
//   la palanca se suspende.
// - Los efectos sobre el modelo se expresan en `state.modifiers`, que se recalcula cada hora.

import { openStay } from './agents/patients';
import { assignBeds } from './agents/staff';
import { supervisedCleaning } from './bedside';
import { clamp } from './math';
import type { RngStreams } from './rng';
import { TICKS_PER_DAY, TICKS_PER_WEEK } from './time';
import { reduceContamination } from './transmission';
import type {
  Action,
  Bed,
  BundleId,
  ClinicalRole,
  Cost,
  Patient,
  PatientId,
  ScenarioDef,
  SimEvent,
  SimState,
} from './types';
import { orderScreening } from './lab';
import { applyEscalation } from './deterioration';
import { linesWeeklyCommit } from './lines';
import { deepCleanOperatingRoom } from './surgery';

export const BUNDLES: readonly BundleId[] = ['cvc', 'urinary', 'mv', 'ssi'];

export { adjustMeter, canAfford, charge, pay } from './accounting';
import { adjustMeter, charge, pay } from './accounting';

// ─── Utilidades ──────────────────────────────────────────────────────────────

export const isCohortBed = (state: SimState, bed: Bed): boolean => state.levers.cohort && bed.cohortArea;

export function knownPositive(state: SimState, patientId: PatientId): boolean {
  const k = state.lab.known[patientId];
  return !!k && Object.values(k.status).some((s) => s === 'colonized' || s === 'infected');
}

/** Camas en las que puede ingresar un paciente nuevo (la cohorte se reserva a positivos conocidos). */
export function admissionBeds(state: SimState): string[] {
  return state.beds
    .filter((b) => b.open && b.patientId === null && b.hold === null && !isCohortBed(state, b))
    .map((b) => b.id);
}

/** Camas libres que no se pueden usar: ingresos cerrados o reservadas a la cohorte. */
export function lostBeds(state: SimState): number {
  const free = state.beds.filter((b) => b.open && b.patientId === null && b.hold === null);
  if (!state.admissionsOpen) return free.length;
  return free.filter((b) => isCohortBed(state, b)).length;
}

export function operativeBeds(state: SimState): number {
  return state.beds.filter((b) => b.open).length - lostBeds(state);
}

function patientOf(state: SimState, id: PatientId): Patient | undefined {
  return state.patients[id];
}

// ─── Acciones ────────────────────────────────────────────────────────────────

const LEVER_ACTIONS = new Set<Action['type']>([
  'hygieneCampaign',
  'setAudit',
  'setContactPrecautions',
  'setIsolation',
  'movePatient',
  'setCohort',
  'setReinforcedCleaning',
  'terminalClean',
  'uvDisinfection',
  'drainDisinfection',
  'setStewardship',
  'setSoapWater',
  'setFollowUp',
  'setBundle',
  'startInvestigation',
  'communicate',
  'decolonize',
  'setAdmissionsOpen',
  'escalateCare',
  'setOrTurnover',
  'deepCleanOr',
]);

export const isLeverAction = (a: Action): boolean => LEVER_ACTIONS.has(a.type);

/** Casos adquiridos conocidos recientes o alerta reciente: justifica comunicar. */
export function communicationJustified(state: SimState, scenario: ScenarioDef, tick: number): boolean {
  const since = tick - 28 * TICKS_PER_DAY;
  const threshold = scenario.surveillance.acquiredAfterHours;
  let recent = 0;
  const seen = new Set<string>();
  for (const r of state.lab.results) {
    if (!r.positive || r.resultTick < since || seen.has(r.patientId)) continue;
    const admitted = state.lab.known[r.patientId]?.admittedTick ?? r.takenTick;
    if (r.takenTick - admitted >= threshold) {
      seen.add(r.patientId);
      recent++;
    }
  }
  const recentAlert = state.surveillance.alerts.some((a) => a.tick >= tick - 14 * TICKS_PER_DAY);
  return recent >= 2 || recentAlert;
}

export function applyLeverAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): string | null {
  const c = scenario.economy.costs;
  const L = state.levers;
  switch (action.type) {
    case 'setAdmissionsOpen':
      if (action.open === state.admissionsOpen) return 'noChange';
      if (!action.open) {
        // Dirección recuerda los cierres: sin casos conocidos que los respalden, cuestan confianza.
        const justified = communicationJustified(state, scenario, tick);
        L.everClosed = true;
        L.memory.closures++;
        if (!justified) {
          L.memory.unjustifiedClosures++;
          adjustMeter(
            state,
            'trust',
            -scenario.meters.memory.unjustifiedClosureTrust,
            'unjustifiedClosure',
            tick,
            events,
          );
        }
      }
      state.admissionsOpen = action.open;
      return null;

    case 'hygieneCampaign': {
      const why = pay(state, scenario, c.hygieneCampaign, 'hygieneCampaign');
      if (why) return why;
      const cp = scenario.interventions.campaign;
      const repeat = L.campaigns.some((x) => tick - x.tick < cp.repeatWindowDays * TICKS_PER_DAY);
      // Con datos que la justifiquen la campaña cala mejor; «porque sí», el personal la vive como un trámite.
      const evidence = communicationJustified(state, scenario, tick)
        ? cp.withEvidenceFactor
        : cp.withoutEvidenceFactor;
      L.campaigns.push({ tick, strength: (repeat ? cp.repeatFactor : 1) * evidence });
      if (repeat)
        adjustMeter(state, 'morale', -scenario.meters.morale.campaignRepeat, 'campaignRepeat', tick, events);
      return null;
    }

    case 'setAudit':
      if (action.enabled === L.audit.active) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, c.auditPerWeek, 'audit');
        if (why) return why;
        L.audit = { active: true, since: tick, stopped: null };
      } else {
        L.audit = { ...L.audit, active: false, stopped: tick };
      }
      return null;

    case 'setContactPrecautions': {
      const p = patientOf(state, action.patientId);
      if (!p) return 'unknownPatient';
      if (!action.enabled && p.precautions.isolation) return 'isolated';
      p.precautions.contact = action.enabled;
      return null;
    }

    case 'setIsolation': {
      const p = patientOf(state, action.patientId);
      if (!p) return 'unknownPatient';
      if (action.enabled) {
        const bed = state.beds.find((b) => b.id === p.bedId);
        if (bed?.roomKind !== 'single') return 'notSingleRoom';
        p.precautions = { contact: true, isolation: true };
      } else {
        p.precautions.isolation = false;
      }
      return null;
    }

    case 'movePatient': {
      const p = patientOf(state, action.patientId);
      if (!p) return 'unknownPatient';
      const to = state.beds.find((b) => b.id === action.bedId);
      if (!to || !to.open || to.patientId !== null || to.hold !== null) return 'bedUnavailable';
      if (isCohortBed(state, to) && !knownPositive(state, p.id)) return 'notKnownPositive';
      const why = pay(state, scenario, c.movePatient, 'movePatient');
      if (why) return why;
      const from = state.beds.find((b) => b.id === p.bedId);
      if (from) from.patientId = null;
      to.patientId = p.id;
      p.bedId = to.id;
      openStay(state, p, tick);
      if (to.roomKind !== 'single') p.precautions.isolation = false;
      return null;
    }

    case 'setCohort':
      if (action.enabled === L.cohort) return 'noChange';
      if (!state.beds.some((b) => b.cohortArea)) return 'noCohortArea';
      L.cohort = action.enabled;
      assignBeds(state);
      return null;

    case 'setReinforcedCleaning':
      if (action.enabled === L.reinforcedCleaning) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, c.reinforcedCleaningReviewPerWeek, 'reinforcedCleaningReview');
        if (why) return why;
      }
      L.reinforcedCleaning = action.enabled;
      return null;

    case 'terminalClean': {
      const bed = state.beds.find((b) => b.id === action.bedId);
      if (!bed) return 'unknownBed';
      const why = pay(state, scenario, c.terminalCleaning, 'terminalClean');
      if (why) return why;
      for (const p of scenario.pathogens)
        reduceContamination(state.environment.surfaces[bed.id]![p.id]!, p.cleaningEfficacy.terminal);
      supervisedCleaning(state, bed.id, tick);
      events.push({ type: 'cleaning', tick, bedId: bed.id, kind: 'terminal' });
      return null;
    }

    case 'uvDisinfection': {
      const beds = state.beds.filter((b) => b.roomId === action.roomId);
      if (beds.length === 0) return 'unknownRoom';
      if (beds.some((b) => b.patientId !== null)) return 'roomOccupied';
      const why = pay(state, scenario, c.uvDisinfection, 'uvDisinfection');
      if (why) return why;
      for (const bed of beds) {
        for (const p of scenario.pathogens)
          reduceContamination(state.environment.surfaces[bed.id]![p.id]!, p.cleaningEfficacy.uv);
        events.push({ type: 'cleaning', tick, bedId: bed.id, kind: 'uv' });
      }
      return null;
    }

    case 'drainDisinfection': {
      const sinks = state.environment.sinks[action.roomId];
      if (!sinks) return 'noSink';
      const why = pay(state, scenario, c.drainDisinfection, 'drainDisinfection');
      if (why) return why;
      for (const p of scenario.pathogens) {
        const s = sinks[p.id];
        if (s) reduceContamination(s, scenario.interventions.drainDisinfectionEfficacy);
      }
      for (const bed of state.beds.filter((b) => b.roomId === action.roomId))
        events.push({ type: 'cleaning', tick, bedId: bed.id, kind: 'drain' });
      return null;
    }

    case 'setSoapWater':
      if (action.enabled === L.soapWater) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, c.soapWaterPerWeek, 'soapWater');
        if (why) return why;
      }
      L.soapWater = action.enabled;
      return null;

    case 'setFollowUp':
      if (!scenario.postDischarge) return 'notApplicable';
      if (action.enabled === L.followUp) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, c.followUpPerWeek, 'followUp');
        if (why) return why;
      }
      L.followUp = action.enabled;
      return null;

    case 'setStewardship':
      if (action.enabled === L.stewardship.active) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, c.stewardshipPerWeek, 'stewardship');
        if (why) return why;
        L.stewardship = { active: true, since: tick };
      } else L.stewardship = { active: false, since: null };
      return null;

    case 'setBundle': {
      const b = L.bundles[action.bundle];
      if (action.enabled === b.active) return 'noChange';
      if (action.enabled) {
        const why = pay(state, scenario, c.bundlePerWeek, `bundle:${action.bundle}`);
        if (why) return why;
        L.bundles[action.bundle] = { active: true, since: tick };
      } else L.bundles[action.bundle] = { active: false, since: null };
      return null;
    }

    case 'startInvestigation': {
      if (L.investigationTick !== null) return 'alreadyOpen';
      const why = pay(state, scenario, c.investigation, 'investigation');
      if (why) return why;
      L.investigationTick = tick;
      return null;
    }

    case 'communicate': {
      const last = L.communications[action.to];
      if (last !== null && tick - last < 14 * TICKS_PER_DAY) return 'tooSoon';
      const why = pay(state, scenario, c.communication, `communicate:${action.to}`);
      if (why) return why;
      L.communications[action.to] = tick;
      const justified = communicationJustified(state, scenario, tick);
      const n = L.notification;
      if (action.to === 'publicHealth' && n.openedTick !== null && n.notifiedTick === null) {
        n.notifiedTick = tick;
        if (!n.overdue)
          adjustMeter(state, 'trust', scenario.notification.onTime.trust, 'notificationOnTime', tick, events);
      }
      if (action.to === 'management') {
        adjustMeter(state, 'trust', justified ? 8 : -5, 'communicateManagement', tick, events);
      } else if (justified) {
        const mgmt = L.communications.management;
        const backed = mgmt !== null && tick - mgmt < 28 * TICKS_PER_DAY;
        adjustMeter(state, 'reputation', 3, 'communicatePublicHealth', tick, events);
        if (!backed) adjustMeter(state, 'trust', -3, 'communicatePublicHealth', tick, events);
      } else {
        adjustMeter(state, 'trust', -4, 'communicatePublicHealth', tick, events);
      }
      return null;
    }

    case 'decolonize': {
      const p = patientOf(state, action.patientId);
      if (!p) return 'unknownPatient';
      const k = state.lab.known[p.id];
      const target = scenario.pathogens.find(
        (x) => k?.status[x.id] === 'colonized' || k?.status[x.id] === 'infected',
      );
      if (!target) return 'notKnownPositive';
      const why = pay(state, scenario, c.decolonization, 'decolonization');
      if (why) return why;
      L.decolonizations.push({
        patientId: p.id,
        pathogen: target.id,
        dueTick: tick + target.decolonization.delayDays * TICKS_PER_DAY,
        treatment: L.decolonizationCount[p.id] ?? 0,
      });
      L.decolonizationCount[p.id] = (L.decolonizationCount[p.id] ?? 0) + 1;
      return null;
    }

    case 'escalateCare': {
      const p = patientOf(state, action.patientId);
      if (!p) return 'unknownPatient';
      if (!p.deterioration) return 'notDeteriorating';
      if (p.deterioration.escalated) return 'noChange';
      const why = pay(state, scenario, c.escalateCare, 'escalateCare');
      if (why) return why;
      applyEscalation(state, scenario, streams, p, tick, events);
      return null;
    }

    case 'setOrTurnover':
      if (!scenario.surgery) return 'noSurgery';
      if (state.orTurnover === action.mode) return 'noChange';
      state.orTurnover = action.mode;
      return null;

    case 'deepCleanOr': {
      if (!scenario.surgery) return 'noSurgery';
      const or = state.operatingRooms.find((o) => o.roomId === action.roomId);
      if (!or) return 'unknownRoom';
      if (or.patientId) return 'roomOccupied';
      const why = pay(state, scenario, c.orDeepClean, 'orDeepClean');
      if (why) return why;
      return deepCleanOperatingRoom(state, scenario, action.roomId, tick, events);
    }

    default:
      return 'notLever';
  }
}

// ─── Costes y horas periódicos ───────────────────────────────────────────────

/** Al empezar cada semana: se renuevan las horas y se reservan las de las palancas continuas. */
export function weeklyRenewal(
  state: SimState,
  scenario: ScenarioDef,
  tick: number,
  events: SimEvent[],
): void {
  const c = scenario.economy.costs;
  const L = state.levers;
  state.meters.pciHours = scenario.economy.weeklyPciHours;
  const commit = (cost: Cost, item: string, stop: () => void) => {
    const why = pay(state, scenario, cost, item);
    if (why) {
      stop();
      events.push({ type: 'leverSuspended', tick, lever: item, reason: why as 'noHours' | 'noBudget' });
    }
  };
  if (L.audit.active)
    commit(c.auditPerWeek, 'audit', () => (L.audit = { ...L.audit, active: false, stopped: tick }));
  if (L.reinforcedCleaning)
    commit(c.reinforcedCleaningReviewPerWeek, 'reinforcedCleaning', () => (L.reinforcedCleaning = false));
  // Buscar casos no es gratis: leer los frotis, localizar a los pacientes y gestionar los resultados lleva horas.
  if (state.lab.screening.weekly)
    commit(c.weeklyScreeningReviewPerWeek, 'weeklyScreening', () => (state.lab.screening.weekly = false));
  if (state.lab.screening.onAdmission)
    commit(
      c.admissionScreeningReviewPerWeek,
      'admissionScreening',
      () => (state.lab.screening.onAdmission = false),
    );
  if (L.soapWater) commit(c.soapWaterPerWeek, 'soapWater', () => (L.soapWater = false));
  if (L.followUp) commit(c.followUpPerWeek, 'followUp', () => (L.followUp = false));
  if (L.stewardship.active)
    commit(c.stewardshipPerWeek, 'stewardship', () => (L.stewardship = { active: false, since: null }));
  for (const b of BUNDLES)
    if (L.bundles[b].active)
      commit(c.bundlePerWeek, `bundle:${b}`, () => (L.bundles[b] = { active: false, since: null }));
  if (L.investigationTick !== null)
    commit(c.investigationPerWeek, 'investigation', () => (L.investigationTick = null));
  linesWeeklyCommit(state, scenario, commit);
}

/** Costes diarios en € de las palancas continuas (pueden dejar el presupuesto en negativo). */
export function dailyCosts(state: SimState, scenario: ScenarioDef): void {
  const c = scenario.economy.costs;
  for (const p of Object.values(state.patients)) {
    if (p.precautions.contact)
      charge(state, scenario, c.contactPrecautionsPerPatientDay, 'contactPrecautions');
    if (p.precautions.isolation) charge(state, scenario, c.isolationPerPatientDay, 'isolation');
  }
  if (state.levers.cohort) charge(state, scenario, c.cohortPerDay, 'cohort');
  if (state.levers.reinforcedCleaning)
    charge(state, scenario, c.reinforcedCleaningPerDay, 'reinforcedCleaning');
}

/** Cribados: cada muestra de cribado cuesta (se cobra al tomarla); la PCR, más. */
export function chargeScreeningSamples(
  state: SimState,
  scenario: ScenarioDef,
  n: number,
  method: 'culture' | 'pcr' = 'culture',
): void {
  if (n > 0) {
    const c = scenario.economy.costs;
    const s = method === 'pcr' ? c.screeningPcrSample : c.screeningSample;
    charge(state, scenario, { euros: s.euros * n, hours: s.hours * n }, 'screening');
  }
}

export { orderScreening };

// ─── Notificación obligatoria ────────────────────────────────────────────────

/**
 * Notificación de un brote a Salud Pública. En cuanto lo que se sabe justifica sospechar un brote (dos
 * casos adquiridos conocidos en 28 días o una alerta de vigilancia), empieza a correr un plazo. Si ya se
 * había avisado hace poco, la obligación está cumplida. Se abre una sola vez por partida y solo mira lo
 * conocido: un brote que nadie ha detectado no obliga a nada (pero tampoco protege ante la prensa).
 */
export function notificationHour(
  state: SimState,
  scenario: ScenarioDef,
  tick: number,
  events: SimEvent[],
): void {
  const n = state.levers.notification;
  const def = scenario.notification;
  if (n.openedTick === null) {
    if (!communicationJustified(state, scenario, tick)) return;
    n.openedTick = tick;
    n.dueTick = tick + def.deadlineHours;
    const last = state.levers.communications.publicHealth;
    if (last !== null && tick - last < 28 * TICKS_PER_DAY) {
      n.notifiedTick = last;
      return;
    }
    events.push({ type: 'notificationRequired', tick, dueTick: n.dueTick });
    return;
  }
  if (n.notifiedTick !== null || n.overdue || n.dueTick === null || tick < n.dueTick) return;
  n.overdue = true;
  adjustMeter(state, 'trust', -def.overdue.trust, 'notificationOverdue', tick, events);
  adjustMeter(state, 'reputation', -def.overdue.reputation, 'notificationOverdue', tick, events);
  events.push({ type: 'notificationOverdue', tick });
}

// ─── Modificadores ───────────────────────────────────────────────────────────

const halfLife = (dtTicks: number, days: number) => Math.pow(0.5, dtTicks / (days * TICKS_PER_DAY));

export function campaignBoost(state: SimState, scenario: ScenarioDef, tick: number): number {
  const cp = scenario.interventions.campaign;
  let sum = 0;
  for (const x of state.levers.campaigns) {
    const dt = tick - (x.tick + cp.delayDays * TICKS_PER_DAY);
    if (dt >= 0) sum += cp.boost * x.strength * halfLife(dt, cp.halfLifeDays);
  }
  return sum;
}

export function auditBoost(state: SimState, scenario: ScenarioDef, tick: number): number {
  const a = scenario.interventions.audit;
  const { since, stopped, active } = state.levers.audit;
  if (since === null) return 0;
  const ramp = (until: number) => a.boost * Math.min(1, (until - since) / (a.rampDays * TICKS_PER_DAY));
  if (active) return ramp(tick);
  if (stopped === null) return 0;
  return ramp(stopped) * halfLife(tick - stopped, a.halfLifeAfterStopDays);
}

export function updateModifiers(state: SimState, scenario: ScenarioDef, tick: number): void {
  const iv = scenario.interventions;
  const L = state.levers;
  const m = state.modifiers;
  const active = state.dialogs.effects.filter((e) => e.untilTick > tick && (e.fromTick ?? 0) <= tick);
  const sumOf = (kind: string, role?: ClinicalRole) =>
    active.filter((e) => e.kind === kind && e.role === role).reduce((s, e) => s + e.amount, 0);

  m.fatigue = clamp(100 - state.meters.morale, 0, 100);
  m.rubAvailable = !active.some((e) => e.kind === 'stockout');
  m.hygieneBoost =
    campaignBoost(state, scenario, tick) +
    auditBoost(state, scenario, tick) +
    (L.investigationTick !== null ? iv.investigationBoost : 0) +
    sumOf('hygiene') -
    (m.rubAvailable ? 0 : iv.stockoutCompliancePenalty);
  for (const role of ['nurse', 'aux', 'doctor'] as const) m.roleHygiene[role] = sumOf('roleHygiene', role);
  m.cleaning = L.reinforcedCleaning ? 'reinforced' : 'routine';

  // Los bundles se cumplen peor con fatiga.
  const adherence = 1 - (scenario.staffing.fatiguePenalty * m.fatigue) / 100;
  for (const b of BUNDLES) {
    const st = L.bundles[b];
    const on = st.active && st.since !== null && tick >= st.since + iv.bundles[b].delayDays * TICKS_PER_DAY;
    m.bundleRisk[b] = on ? 1 - iv.bundles[b].riskReduction * adherence : 1;
    if (b !== 'ssi') m.bundleRemoval[b] = on ? iv.bundles[b].removalMultiplier : 1;
  }
  const sw = L.stewardship;
  m.stewardship =
    sw.active && sw.since !== null && tick >= sw.since + iv.stewardship.delayDays * TICKS_PER_DAY;
}

/** Descolonizaciones que llegan a su fecha (generador derivado por tratamiento: números comunes). */
export function processDecolonizations(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
): void {
  const L = state.levers;
  if (!L.decolonizations.some((d) => d.dueTick <= tick)) return;
  L.decolonizations = L.decolonizations.filter((d) => {
    if (d.dueTick > tick) return true;
    const p = state.patients[d.patientId];
    const def = scenario.pathogens.find((x) => x.id === d.pathogen);
    const ps = p?.carriage[d.pathogen];
    if (p && def && ps?.status === 'C') {
      const r = streams.derive(`decol:${p.arrivalIndex}:${d.pathogen}:${d.treatment}`);
      if (r.bernoulli(def.decolonization.successProb)) {
        ps.status = 'D';
        ps.strainId = null;
        ps.sinceTick = tick;
        state.stats.decolonized++;
      }
    }
    return false;
  });
}

export const isWeekStart = (tick: number): boolean => tick > 0 && tick % TICKS_PER_WEEK === 0;
