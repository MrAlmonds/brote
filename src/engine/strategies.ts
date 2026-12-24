// Estrategias automáticas (SPEC §7) para el balance headless y para la "estrategia experta" del debrief.
//
// Regla: una estrategia solo ve lo que ve el jugador (`SimView`), nunca la verdad. Decide cada pocas
// horas y cuando se abre un diálogo. Es determinista: su memoria es un objeto plano por partida.

import type { BedView, PatientView, SimView } from './view';
import { TRANSFER_EVENTS } from './events';
import { createSim, type Sim, type SimFactory } from './sim';
import { TICKS_PER_DAY } from './time';
import type { Action, BundleId, EventId, ScenarioDef } from './types';

export type StrategyId = 'nothing' | 'max' | 'reasonable' | 'late' | 'blind' | 'usual' | 'expert';
export const STRATEGIES: readonly StrategyId[] = [
  'nothing',
  'max',
  'reasonable',
  'late',
  'blind',
  'usual',
  'expert',
];

/** Memoria de una estrategia durante una partida. */
export interface StrategyMemory {
  flags: Record<string, number>;
  /** Habitación de cada positivo conocido presente (para desinfectar al alta). */
  positiveRooms: Record<string, { roomId: string; bedId: string }>;
}

export interface Strategy {
  id: StrategyId;
  decide(view: SimView, mem: StrategyMemory): Action[];
}

/** Cada cuántas horas decide una estrategia (además de cuando se abre un diálogo). */
export const DECISION_EVERY_TICKS = 6;

// ─── Utilidades sobre la vista ───────────────────────────────────────────────

const isPositive = (p: PatientView) =>
  Object.values(p.known).some((k) => k === 'colonized' || k === 'infected');
const occupied = (v: SimView) =>
  v.beds.filter((b): b is BedView & { patient: PatientView } => b.patient !== null);
const knownPositives = (v: SimView) => occupied(v).filter((b) => isPositive(b.patient));
const acquiredKnown = (v: SimView) =>
  v.surveillance.cases.filter((c) => c.acquired && c.kind === 'carrier').length;
const once = (mem: StrategyMemory, key: string, tick: number): boolean => {
  if (key in mem.flags) return false;
  mem.flags[key] = tick;
  return true;
};
const every = (mem: StrategyMemory, key: string, tick: number, ticks: number): boolean => {
  const last = mem.flags[key];
  if (last !== undefined && tick - last < ticks) return false;
  mem.flags[key] = tick;
  return true;
};
const day = (d: number) => d * TICKS_PER_DAY;

function answerDialogs(v: SimView, pick: (id: EventId, options: string[]) => string | null): Action[] {
  const out: Action[] = [];
  for (const d of v.dialogs.open) {
    const option = pick(d.eventId, d.options);
    if (option && d.options.includes(option)) out.push({ type: 'resolveEvent', dialogId: d.id, option });
  }
  return out;
}

/**
 * Vías y bacteriemia (solo si el escenario las modela): revisión de vías, retirar la que da signos,
 * hemocultivos ante la fiebre, tratamiento según el antibiograma y búsqueda de endocarditis.
 */
function lineManagement(v: SimView, mem: StrategyMemory): Action[] {
  const out: Action[] = [];
  if (!v.lineCare) return out;
  if (once(mem, 'lineCare', v.tick)) out.push({ type: 'setLineCare', enabled: true });
  for (const b of occupied(v)) {
    const p = b.patient;
    const l = p.lines;
    if (!l) continue;
    if (l.localSigns && l.pvc && once(mem, `rm:${p.id}:${l.pvcDays}`, v.tick))
      out.push({ type: 'removeLine', patientId: p.id, line: 'pvc' });
    if (
      l.febrile &&
      l.bloodstream !== 'confirmed' &&
      l.pendingCultures === 0 &&
      every(mem, `cx:${p.id}`, v.tick, day(1))
    )
      out.push({ type: 'bloodCultures', patientId: p.id });
    if (l.bloodstream === 'confirmed') {
      // Control del foco: fuera los catéteres que llevaba.
      if (once(mem, `focus:${p.id}`, v.tick)) {
        if (l.pvc && !l.localSigns) out.push({ type: 'removeLine', patientId: p.id, line: 'pvc' });
        if (p.devices.cvc) out.push({ type: 'removeLine', patientId: p.id, line: 'cvc' });
      }
      const want =
        l.organism === 'susceptible'
          ? 'betalactam'
          : l.organism === 'resistant'
            ? 'glycopeptide'
            : 'glycopeptide';
      if (!l.therapy || (l.organism !== 'unknown' && l.therapy.regimen !== want))
        out.push({ type: 'startTherapy', patientId: p.id, regimen: want });
      // Una bacteriemia por S. aureus pide buscar endocarditis; si la fiebre sigue, la prueba más sensible.
      if (!l.endocarditis && l.pendingImaging === 0) {
        if (once(mem, `tte:${p.id}`, v.tick))
          out.push({ type: 'orderImaging', patientId: p.id, test: 'tte' });
        else if (l.febrile && once(mem, `tee:${p.id}`, v.tick))
          out.push({ type: 'orderImaging', patientId: p.id, test: 'tee' });
      }
    }
  }
  return out;
}

const SENSIBLE: Partial<Record<EventId, string>> = {
  kpcTransfer: 'acceptPrecautions',
  mrsaTransfer: 'acceptPrecautions',
  cdiffTransfer: 'acceptPrecautions',
  abxPressure: 'negotiate',
  externalAudit: 'prepare',
  prevalenceSurvey: 'participate',
  fluWave: 'absorb',
  rubStockout: 'emergencyPurchase',
  newResident: 'training',
  surgicalPressure: 'negotiate',
  journalist: 'transparent',
  erBedRequest: 'negotiate',
  familyInfo: 'explain',
  dischargePressure: 'dischargeInformed',
  staffShortage: 'agency',
  proaRound: 'join',
  microbiologyCall: 'typeNow',
  infectionCommittee: 'present',
  skepticalChief: 'showData',
  labOutage: 'triage',
  redLine: 'removeAndSample',
  feverCase: 'cultureAndTherapy',
  echoRequest: 'tee',
  weeklyMeeting: 'handHygiene',
  residentChampion: 'support',
  residentCopied: 'session',
  residentHurt: 'listen',
  residenceCall: 'help',
  chiefAlly: 'jointSession',
  chiefSpreads: 'roundTogether',
};

/** Precauciones, aislamiento y traslado a box de los positivos conocidos; desinfección al alta. */
function targetedControl(v: SimView, mem: StrategyMemory, opts: { cohortAt?: number }): Action[] {
  const out: Action[] = [];
  const pos = knownPositives(v);
  // Con esporas, la solución hidroalcohólica no basta: con casos conocidos, agua y jabón en las habitaciones con precauciones.
  if ('soap' in mem.flags && pos.length > 0 && !v.levers.soapWater)
    out.push({ type: 'setSoapWater', enabled: true });
  const freeSingles = v.beds.filter((b) => b.open && !b.patient && b.roomKind === 'single');
  for (const b of pos) {
    const p = b.patient;
    if (!p.precautions.contact) out.push({ type: 'setContactPrecautions', patientId: p.id, enabled: true });
    if (b.roomKind === 'single' && !p.precautions.isolation)
      out.push({ type: 'setIsolation', patientId: p.id, enabled: true });
    else if (b.roomKind !== 'single' && !v.levers.cohort) {
      const to = freeSingles.shift();
      if (to) out.push({ type: 'movePatient', patientId: p.id, bedId: to.id });
    }
    mem.positiveRooms[p.id] = { roomId: b.roomId, bedId: b.id };
    // Donde la descolonización funciona (SARM), el equipo sensato trata a los portadores conocidos.
    if ('decolonize' in mem.flags && once(mem, `dec:${p.id}`, v.tick))
      out.push({ type: 'decolonize', patientId: p.id });
  }
  // Positivos que se han ido: limpieza terminal supervisada y desinfección del desagüe de su habitación.
  const present = new Set(occupied(v).map((b) => b.patient.id));
  for (const [id, where] of Object.entries(mem.positiveRooms)) {
    if (present.has(id)) continue;
    delete mem.positiveRooms[id];
    out.push({ type: 'terminalClean', bedId: where.bedId });
    out.push({ type: 'drainDisinfection', roomId: where.roomId });
  }
  if (opts.cohortAt !== undefined) {
    const inBay = pos.filter((b) => b.roomKind !== 'single').length;
    if (!v.levers.cohort && inBay >= opts.cohortAt) out.push({ type: 'setCohort', enabled: true });
    if (v.levers.cohort && inBay === 0) out.push({ type: 'setCohort', enabled: false });
  }
  return out;
}

/** Escala los cuidados de todo paciente que empeora (una vez por paciente): es atención clínica habitual. */
function escalateDeteriorating(v: SimView, mem: StrategyMemory): Action[] {
  const out: Action[] = [];
  for (const b of occupied(v))
    if (b.patient.deteriorating && !b.patient.escalated && once(mem, `esc:${b.patient.id}`, v.tick))
      out.push({ type: 'escalateCare', patientId: b.patient.id });
  return out;
}

/**
 * A pie de cama: mirar con la linterna algunas limpiezas (las primeras seguidas, que es cuando más se aprende;
 * después, de vez en cuando para no perderlo) y acompañar a la enfermera con más camas del turno.
 */
function bedsideRounds(
  v: SimView,
  mem: StrategyMemory,
  opts: { checkDays: number; coachDays: number | null },
): Action[] {
  const out: Action[] = [];
  const due = v.beds.find((b) => b.terminal?.checkable);
  const pace = v.bedside.checks.length < 4 ? 2 : opts.checkDays;
  if (due && every(mem, 'checkCleaning', v.tick, day(pace)))
    out.push({ type: 'checkCleaning', bedId: due.id });
  if (opts.coachDays === null || v.bedside.watching) return out;
  const seen = new Set(v.bedside.sessions.filter((s) => v.tick - s.tick < day(28)).map((s) => s.staffId));
  const next = v.staff
    .filter((s) => s.role === 'nurse' && !seen.has(s.id))
    .sort((a, b) => b.assignedBeds.length - a.assignedBeds.length)[0];
  if (next && every(mem, 'coach', v.tick, day(opts.coachDays)))
    out.push({ type: 'coachStaff', staffId: next.id });
  return out;
}

/** Quirófanos: limpieza profunda de la sala donde se agrupan los casos conocidos (como mucho cada dos semanas). */
function orCluster(v: SimView, mem: StrategyMemory, opts: { clusterAt: number }): Action[] {
  const out: Action[] = [];
  for (const or of v.operatingRooms)
    if (
      or.state === 'free' &&
      or.knownPositive >= opts.clusterAt &&
      every(mem, `orclean:${or.roomId}`, v.tick, day(14))
    )
      out.push({ type: 'deepCleanOr', roomId: or.roomId });
  return out;
}

/** Respuesta escalonada a los casos adquiridos conocidos y a las alertas. */
function escalation(
  v: SimView,
  mem: StrategyMemory,
  opts: { weeklyAt: number; investigateAt: number },
): Action[] {
  const out: Action[] = [];
  const acq = acquiredKnown(v);
  const t = v.tick;
  if (acq >= opts.weeklyAt && !v.lab.screening.weekly)
    out.push({ type: 'setWeeklyScreening', enabled: true });
  if (acq >= 1 && every(mem, 'campaign', t, day(35))) out.push({ type: 'hygieneCampaign' });
  if (acq >= opts.investigateAt) {
    if (v.levers.investigationTick === null && once(mem, 'investigation', t))
      out.push({ type: 'startInvestigation' });
    if (once(mem, 'commManagement', t)) out.push({ type: 'communicate', to: 'management' });
    if (!v.levers.audit.active && once(mem, 'audit', t)) out.push({ type: 'setAudit', enabled: true });
  }
  const n = v.levers.notification;
  const mustNotify = n.openedTick !== null && n.notifiedTick === null;
  if ((mustNotify || acq >= opts.investigateAt + 1) && once(mem, 'commPublicHealth', t))
    out.push({ type: 'communicate', to: 'publicHealth' });
  // Tipado de los aislados nuevos (como mucho cada dos semanas).
  const typed = new Set(v.lab.typingResults.flatMap((r) => r.isolateIds));
  for (const p of v.lab.typingPending) for (const id of p.isolateIds) typed.add(id);
  const untyped = v.lab.isolates.filter((i) => !typed.has(i.id)).map((i) => i.id);
  if (untyped.length >= 2 && every(mem, 'typing', t, day(14)))
    out.push({ type: 'requestTyping', isolateIds: untyped });
  // Una alerta nueva: búsqueda activa puntual.
  const lastAlert = v.surveillance.alerts.at(-1);
  if (lastAlert && once(mem, `alert:${lastAlert.id}`, t) && every(mem, 'point', t, day(10)))
    out.push({ type: 'pointPrevalenceScreening' });
  return out;
}

// ─── Estrategias ─────────────────────────────────────────────────────────────

const nothing: Strategy = { id: 'nothing', decide: () => [] };

/** Todo al máximo, para todos y desde el principio (y cerrar ingresos en cuanto hay casos). */
const max: Strategy = {
  id: 'max',
  decide(v, mem) {
    const out: Action[] = [];
    if (once(mem, 'start', v.tick)) {
      out.push(
        { type: 'setAdmissionScreening', enabled: true },
        { type: 'setWeeklyScreening', enabled: true },
        { type: 'setAudit', enabled: true },
        { type: 'setCohort', enabled: true },
        { type: 'setReinforcedCleaning', enabled: true },
        { type: 'setStewardship', enabled: true },
        ...('soap' in mem.flags ? [{ type: 'setSoapWater', enabled: true } as const] : []),
        ...('followUp' in mem.flags ? [{ type: 'setFollowUp', enabled: true } as const] : []),
        { type: 'startInvestigation' },
        ...(['cvc', 'urinary', 'mv', 'ssi'] as BundleId[]).map((bundle): Action => ({
          type: 'setBundle',
          bundle,
          enabled: true,
        })),
      );
    }
    if (v.operatingRooms.length > 0 && once(mem, 'orThorough', v.tick))
      out.push({ type: 'setOrTurnover', mode: 'thorough' });
    out.push(...lotRecalls(v));
    out.push(...escalateDeteriorating(v, mem), ...bedsideRounds(v, mem, { checkDays: 2, coachDays: 3 }));
    if (every(mem, 'campaign', v.tick, day(14))) out.push({ type: 'hygieneCampaign' });
    for (const b of occupied(v))
      if (!b.patient.precautions.contact)
        out.push({ type: 'setContactPrecautions', patientId: b.patient.id, enabled: true });
    if (knownPositives(v).length >= 1 && v.admissionsOpen)
      out.push({ type: 'setAdmissionsOpen', open: false });
    if (v.surveillance.alerts.length > 0 && every(mem, 'point', v.tick, day(7)))
      out.push({ type: 'pointPrevalenceScreening' });
    out.push(...answerDialogs(v, (_id, options) => options[0] ?? null));
    return out;
  },
};

/** Respuesta razonable y rápida: cribado al ingreso y medidas dirigidas en cuanto hay casos. */
const reasonable: Strategy = {
  id: 'reasonable',
  decide(v, mem) {
    const out: Action[] = [];
    if (once(mem, 'start', v.tick)) {
      out.push(
        { type: 'setAdmissionScreening', enabled: true },
        { type: 'setBundle', bundle: 'cvc', enabled: true },
        { type: 'setBundle', bundle: 'mv', enabled: true },
        ...('followUp' in mem.flags
          ? [
              { type: 'setBundle', bundle: 'ssi', enabled: true } as const,
              { type: 'setFollowUp', enabled: true } as const,
            ]
          : []),
      );
    }
    out.push(...targetedControl(v, mem, { cohortAt: 3 }), ...lotRecalls(v));
    out.push(...escalateDeteriorating(v, mem), ...orCluster(v, mem, { clusterAt: 2 }));
    out.push(...lineManagement(v, mem), ...bedsideRounds(v, mem, { checkDays: 10, coachDays: null }));
    out.push(...escalation(v, mem, { weeklyAt: 1, investigateAt: 2 }));
    out.push(...answerDialogs(v, (id) => SENSIBLE[id] ?? null));
    return out;
  },
};

/** La misma respuesta, pero empieza tarde (día 35). */
const LATE_START_DAY = 35;
const late: Strategy = {
  id: 'late',
  decide(v, mem) {
    if (v.day < LATE_START_DAY) return [];
    return reasonable.decide(v, mem);
  },
};

/** Ciega a la vigilancia: medidas generales por calendario, sin cribado ni medidas dirigidas. */
const blind: Strategy = {
  id: 'blind',
  decide(v, mem) {
    const out: Action[] = [];
    if (once(mem, 'start', v.tick)) {
      out.push(
        { type: 'setReinforcedCleaning', enabled: true },
        { type: 'setBundle', bundle: 'cvc', enabled: true },
        { type: 'setBundle', bundle: 'mv', enabled: true },
        { type: 'setStewardship', enabled: true },
        ...('soap' in mem.flags ? [{ type: 'setSoapWater', enabled: true } as const] : []),
        ...('followUp' in mem.flags ? [{ type: 'setFollowUp', enabled: true } as const] : []),
      );
    }
    if (every(mem, 'campaign', v.tick, day(28))) out.push({ type: 'hygieneCampaign' });
    out.push(...escalateDeteriorating(v, mem));
    out.push(
      ...answerDialogs(v, (id) => (TRANSFER_EVENTS.includes(id) ? 'acceptStandard' : (SENSIBLE[id] ?? null))),
    );
    return out;
  },
};

/**
 * Atención habitual: sin buscar casos. Reacciona a los cultivos clínicos con precauciones de contacto
 * y responde a los avisos como lo haría un equipo sin programa de PCI reforzado.
 */
const usual: Strategy = {
  id: 'usual',
  decide(v, mem) {
    const out: Action[] = [];
    // Atención habitual: el material sale del autoclave al quirófano sin esperar al control.
    if (v.sterilization && v.sterilization.release === 'wait' && once(mem, 'release', v.tick))
      out.push({ type: 'setSterilizationRelease', mode: 'early' });
    for (const b of knownPositives(v))
      if (!b.patient.precautions.contact)
        out.push({ type: 'setContactPrecautions', patientId: b.patient.id, enabled: true });
    out.push(...escalateDeteriorating(v, mem));
    out.push(...answerDialogs(v, (id) => (TRANSFER_EVENTS.includes(id) ? 'acceptStandard' : null)));
    return out;
  },
};

/**
 * Esterilización: retirar y revisar todo lote con el control positivo cuyo material ya se usó. Lo hace
 * cualquier respuesta sensata en cuanto el laboratorio lo informa.
 */
function lotRecalls(v: SimView): Action[] {
  const lots = v.sterilization?.lots ?? [];
  return lots
    .filter((l) => l.state === 'failed' && (l.exposed ?? 0) > 0)
    .map((l): Action => ({ type: 'recallLot', lotId: l.id }));
}

/** Referencia experta: cribado al ingreso y semanal desde el principio, control dirigido y cohorte pronta. */
const expert: Strategy = {
  id: 'expert',
  decide(v, mem) {
    const out: Action[] = [];
    if (once(mem, 'start', v.tick)) {
      out.push(
        { type: 'setAdmissionScreening', enabled: true },
        { type: 'setWeeklyScreening', enabled: true },
        { type: 'setBundle', bundle: 'cvc', enabled: true },
        { type: 'setBundle', bundle: 'mv', enabled: true },
        { type: 'setStewardship', enabled: true },
        { type: 'hygieneCampaign' },
        ...('followUp' in mem.flags
          ? [
              { type: 'setBundle', bundle: 'ssi', enabled: true } as const,
              { type: 'setFollowUp', enabled: true } as const,
            ]
          : []),
      );
    }
    if (v.operatingRooms.length > 0 && once(mem, 'orThorough', v.tick))
      out.push({ type: 'setOrTurnover', mode: 'thorough' });
    out.push(...targetedControl(v, mem, { cohortAt: 2 }), ...lotRecalls(v));
    out.push(...escalateDeteriorating(v, mem), ...orCluster(v, mem, { clusterAt: 2 }));
    out.push(...lineManagement(v, mem), ...bedsideRounds(v, mem, { checkDays: 7, coachDays: 7 }));
    out.push(...escalation(v, mem, { weeklyAt: 0, investigateAt: 1 }));
    out.push(...answerDialogs(v, (id) => SENSIBLE[id] ?? null));
    return out;
  },
};

export const STRATEGY_BY_ID: Record<StrategyId, Strategy> = {
  nothing,
  max,
  reasonable,
  late,
  blind,
  usual,
  expert,
};

export function newMemory(scenario?: ScenarioDef): StrategyMemory {
  const p = scenario?.pathogens[0];
  const flags: Record<string, number> = {};
  // La descolonización solo entra en las estrategias si tiene una eficacia razonable en el escenario.
  if (p && p.decolonization.successProb >= 0.3) flags.decolonize = 0;
  // El agua y jabón solo, si la solución hidroalcohólica falla frente al microorganismo (esporas).
  if (p && p.handHygieneEfficacy.soapAndWater - p.handHygieneEfficacy.alcoholRub > 0.2) flags.soap = 0;
  // El seguimiento tras el alta solo existe en los escenarios con infecciones que aparecen en casa.
  if (scenario?.postDischarge) flags.followUp = 0;
  return { flags, positiveRooms: {} };
}

/** Juega una partida completa con una estrategia. */
export function playStrategy(
  scenario: ScenarioDef,
  seed: number,
  id: StrategyId,
  untilTick = Infinity,
  factory: SimFactory = createSim,
): Sim {
  const sim = factory(scenario, seed, { ignoreGameOver: untilTick !== Infinity });
  const strategy = STRATEGY_BY_ID[id];
  const mem = newMemory(scenario);
  let answered = '';
  while (sim.state.status === 'running' && sim.state.tick < untilTick) {
    const openIds = sim.state.dialogs.open.map((d) => d.id).join(',');
    if (id !== 'nothing' && (sim.state.tick % DECISION_EVERY_TICKS === 0 || openIds !== answered)) {
      for (const a of strategy.decide(sim.getView(), mem)) sim.dispatch(a);
      answered = openIds;
    }
    sim.step();
  }
  return sim;
}
