// Contrafactual y datos del debrief (SPEC §3.10). Aquí SÍ se usa la verdad: el debrief es el único
// sitio del juego donde el jugador ve lo que pasó realmente.
//
// Contrafactual: misma semilla, ninguna acción; los diálogos caducan con su opción por defecto.
// Gracias a los números aleatorios comunes, los mismos pacientes llegan igual: la diferencia
// se debe a las decisiones, no a otro sorteo.

import { computeResult, truthSummary, type GameResult, type TruthSummary } from './scoring';
import { TRANSFER_EVENTS } from './events';
import { filmReel, type FilmReel } from './film';
import { createSim, type Sim, type SimFactory } from './sim';
import type { Crossing, HospitalSim } from './hospital';
import { playStrategy } from './strategies';
import { reviewLines, type LinesReview } from './linesReview';
import { funnelLimit } from './surveillance';
import { countsFor, detectedCases } from './surveillance/cases';
import { dayOf, TICKS_PER_DAY, TICKS_PER_WEEK } from './time';
import type {
  Action,
  Alert,
  BaselineDeathCause,
  DailyRecord,
  ResolvedDialog,
  ScenarioDef,
  TruthDailyRecord,
} from './types';

export interface CounterfactualRun {
  summary: TruthSummary;
  truthHistory: TruthDailyRecord[];
  /** La planta sin intervenir, para verla al lado de la del jugador. */
  film?: FilmReel;
}

export function runCounterfactual(
  scenario: ScenarioDef,
  seed: number,
  untilTick: number,
  factory: SimFactory = createSim,
): CounterfactualRun {
  const sim = factory(scenario, seed, { ignoreGameOver: true });
  while (sim.state.status === 'running' && sim.state.tick < untilTick) sim.step();
  return {
    summary: truthSummary(sim.state),
    truthHistory: structuredClone(sim.state.truthHistory),
    film: filmReel(sim.state, scenario.pathogens[0]!.id),
  };
}

/** Adquisiciones sin intervenir si se repite con los mismos pacientes y otro azar (n.º `chance` ≥ 1). */
export function runFuture(
  scenario: ScenarioDef,
  seed: number,
  untilTick: number,
  chance: number,
  factory: SimFactory = createSim,
): number {
  const sim = factory(scenario, seed, { ignoreGameOver: true, chance });
  while (sim.state.status === 'running' && sim.state.tick < untilTick) sim.step();
  return truthSummary(sim.state).acquired;
}

export interface ChanceRange {
  n: number;
  low: number;
  median: number;
  high: number;
}

/** Mediana e intervalo central del 90 % de los futuros sin intervención. */
export function summarizeFutures(acquired: readonly number[]): ChanceRange | null {
  const n = acquired.length;
  if (n === 0) return null;
  const s = [...acquired].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))]!;
  return { n, low: q(0.05), median: q(0.5), high: q(0.95) };
}

/** Atención habitual con la misma semilla: precauciones tras un cultivo clínico, sin buscar casos. */
export function runUsual(
  scenario: ScenarioDef,
  seed: number,
  untilTick: number,
  factory: SimFactory = createSim,
): TruthSummary & { spent: number } {
  const sim = playStrategy(scenario, seed, 'usual', untilTick, factory);
  return { ...truthSummary(sim.state), spent: sim.state.ledger.spent };
}

/**
 * Referencia experta (SPEC §3.10): la misma semilla jugada por la estrategia experta, que solo ve
 * lo mismo que el jugador. Sirve para comparar "lo que se podía conseguir" con la misma suerte.
 */
export function runExpert(
  scenario: ScenarioDef,
  seed: number,
  untilTick: number,
  factory: SimFactory = createSim,
): ExpertRun {
  const sim = playStrategy(scenario, seed, 'expert', untilTick, factory);
  return {
    summary: truthSummary(sim.state),
    truthHistory: structuredClone(sim.state.truthHistory),
    spent: sim.state.ledger.spent,
  };
}

export interface TimelineDay {
  day: number;
  real: TruthDailyRecord;
  counterfactual: TruthDailyRecord | null;
  expert: TruthDailyRecord | null;
  /** Lo que veía el jugador ese día. */
  knownPositive: number;
  meters: DailyRecord['meters'];
}

export interface AlertReview {
  alert: Alert;
  /** Colonizaciones adquiridas reales (verdad) en las 4 semanas anteriores. */
  realAcquisitionsBefore: number;
  /** De los casos que dispararon la alerta, cuántos eran de verdad adquiridos en la unidad. */
  casesInAlert: number;
  realCasesInAlert: number;
  /** El resto: portadores que ya venían de fuera y positivos que no eran portadores. */
  importedCasesInAlert: number;
  falseCasesInAlert: number;
  /**
   * Verdadera si al menos la mitad de sus casos eran adquisiciones reales en la unidad. Falsa si eran
   * sobre todo portadores importados detectados tarde o falsos positivos del cribado.
   */
  verdict: 'truePositive' | 'falsePositive';
  /** Dónde caía la unidad en el funnel plot (acumulado conocido) cuando saltó la alerta. */
  funnelZone: 'within95' | 'between95and998' | 'beyond998';
}

/** Muertes de la partida con su causa real (verdad) y la que constó en planta. */
export interface DeathsReview {
  total: number;
  byCause: Record<BaselineDeathCause | 'infection', number>;
  /** Muertes por infección que constaron como fallo multiorgánico (el laboratorio no la había detectado). */
  infectionUndetected: number;
  /** Veces que se escalaron los cuidados y pacientes que se salvaron por ello (muertes evitadas). */
  escalations: number;
  rescued: number;
}

/** Un quirófano visto por dentro: lo que el jugador no podía saber. */
export interface OperatingRoomReview {
  roomId: string;
  cases: number;
  /** Pacientes colonizados por la contaminación de este quirófano. */
  seeded: number;
  /** Pacientes operados aquí que llegaron a infectarse (cualquier foco). */
  infected: number;
}

/**
 * La central de esterilización por dentro. Verdad: qué ciclos fallaron de verdad, a quién llegó su
 * material y qué se hizo al respecto.
 */
export interface SterilizationReview {
  lots: number;
  failed: number;
  /** Ciclos fallidos cuyo material llegó a usarse (liberando antes del control). */
  failedUsed: number;
  /** Intervenciones hechas con material de un ciclo fallido. */
  exposedCases: number;
  /** De esos pacientes, los que llegaron a infectarse (cualquier foco). */
  exposedInfected: number;
  /** Horas de programa quirúrgico perdidas por falta de material estéril. */
  suspendedHours: number;
  recalls: number;
  /** Lotes fallidos con material usado que el jugador nunca llegó a retirar. */
  untraced: number;
  release: 'wait' | 'early';
}

/**
 * El edificio por dentro: lo que de verdad pasó con el aire y el agua, con los casos que salieron de cada
 * uno y los días-paciente de inmunodeprimido que pasaron fuera del ambiente protegido.
 */
export interface BuildingReview {
  airCases: number;
  waterCases: number;
  /** Días-paciente en ambiente protegido y de inmunodeprimido fuera de él. */
  protectedDays: number;
  exposedDays: number;
  sealed: boolean;
  hepa: boolean;
  flushes: number;
  /** Nivel real de la red de agua al acabar (0–1) y el máximo que alcanzó. */
  water: { final: number; peak: number };
  /** Esporas en el aire al acabar (0–1) y el máximo durante la obra. */
  spores: { final: number; peak: number };
}

/** La puerta y el sótano por dentro: lo que pasó en urgencias y en la mesa del TC. */
export interface FrontDoorReview {
  crowdedHours: number;
  peakWaiting: number;
  corridorCases: number;
  doorTests: number;
  doorPositives: number;
  studies: number;
  onDirty: number;
  cases: number;
  order: 'asRequested' | 'carriersLast';
  clean: boolean;
}

/** Una planta del hospital al final de la partida (estado REAL, solo en el informe). */
export interface UnitReview {
  unitId: string;
  level: number;
  mission: boolean;
  admissions: number;
  /** Pacientes que adquirieron un microorganismo en el hospital (manos, entorno, desagüe, material). */
  acquired: number;
  /** Pacientes con un positivo conocido. */
  detected: number;
  deaths: number;
  alerts: number;
}

export interface HospitalReview {
  units: UnitReview[];
  /** Entradas de un microorganismo en una planta desde otra (o desde casa), en orden. */
  crossings: Crossing[];
  /** Plantas distintas de la de la misión donde se transmitió el microorganismo de la misión. */
  reachedFloors: string[];
}

export interface Debrief {
  result: GameResult;
  timeline: TimelineDay[];
  /** Portadores reales (incluidos los nunca detectados) frente a los detectados. */
  detection: { realCarriers: number; detectedCarriers: number; neverDetected: number };
  decisions: { tick: number; action: Action; rejected: string | null }[];
  alerts: AlertReview[];
  deaths: DeathsReview;
  operatingRooms: OperatingRoomReview[];
  /** La central de esterilización por dentro (null en los escenarios sin central). */
  sterilization: SterilizationReview | null;
  /** El aire y el agua del edificio por dentro (null en los escenarios sin obra ni red vigilada). */
  building: BuildingReview | null;
  /** Urgencias y radiología por dentro (null en los escenarios sin urgencias). */
  frontdoor: FrontDoorReview | null;
  events: ResolvedDialog[];
  /** Resultado de la estrategia experta con la misma semilla (si se pidió). */
  expert: (TruthSummary & { spent: number }) | null;
  /** Atención habitual con la misma semilla: precauciones solo tras un cultivo clínico (si se pidió). */
  usual: (TruthSummary & { spent: number }) | null;
  /** La cepa de un traslado rechazado llegó igualmente, sin aviso (día), o null. */
  refusedReturnDay: number | null;
  /**
   * Higiene de manos: lo que midió la auditoría (con efecto Hawthorne) frente a lo que pasó de verdad en
   * esas mismas semanas y en toda la partida. `observed` es null si no hubo auditoría.
   */
  hygiene: HygieneReview;
  /** Todo el edificio (solo en las partidas de hospital). */
  hospital: HospitalReview | null;
  /** Vías y bacteriemia: la cadena de cada caso y dónde se podía cortar (null sin `lines`). */
  lines: LinesReview | null;
  /** La película del brote: tu partida y la misma sin intervenir. */
  film: { mine: FilmReel; none: FilmReel | null };
}

export interface HygieneReview {
  observed: number | null;
  observedOpportunities: number;
  /** Cumplimiento real en las semanas auditadas (todos los contactos, vistos o no). */
  realAuditedWeeks: number | null;
  /** Cumplimiento real en toda la partida. */
  real: number;
}

function hygieneReview(state: Sim['state']): HygieneReview {
  const audited = state.hygieneWeeks.filter((w) => w.observed.opportunities > 0);
  const sum = (ws: typeof audited, k: 'observed' | 'real', f: 'opportunities' | 'actions') =>
    ws.reduce((a, w) => a + w[k][f], 0);
  const obsOpp = sum(audited, 'observed', 'opportunities');
  const realOpp = sum(audited, 'real', 'opportunities');
  return {
    observed: obsOpp > 0 ? sum(audited, 'observed', 'actions') / obsOpp : null,
    observedOpportunities: obsOpp,
    realAuditedWeeks: realOpp > 0 ? sum(audited, 'real', 'actions') / realOpp : null,
    real: state.stats.hygieneActions / Math.max(1, state.stats.hygieneOpportunities),
  };
}

const IN_HOSPITAL = new Set(['hands', 'environment', 'sink', 'equipment']);

function isHospital(sim: Sim): sim is HospitalSim {
  return 'units' in sim && 'hstate' in sim;
}

function hospitalReview(sim: Sim): HospitalReview | null {
  if (!isHospital(sim)) return null;
  const outbreak = sim.scenario.pathogens[0]!.id;
  const reached: string[] = [];
  const units: UnitReview[] = sim.hospital.floors
    .filter((f): f is typeof f & { unitId: string } => f.unitId !== null && !!sim.units[f.unitId])
    .map((f) => {
      const st = sim.units[f.unitId]!.state;
      const all = [...Object.values(st.patients), ...st.departed];
      const acquired = all.filter((p) =>
        Object.values(p.carriage).some(
          (c) => c.colonizedTick !== null && IN_HOSPITAL.has(c.acquiredBy ?? ''),
        ),
      ).length;
      if (
        f.unitId !== sim.focus &&
        all.some((p) => {
          const c = p.carriage[outbreak];
          return !!c && c.colonizedTick !== null && IN_HOSPITAL.has(c.acquiredBy ?? '');
        })
      )
        reached.push(f.unitId);
      const detected = Object.values(st.lab.known).filter((k) =>
        Object.values(k.status).some((x) => x === 'colonized' || x === 'infected'),
      ).length;
      return {
        unitId: f.unitId,
        level: f.level,
        mission: f.unitId === sim.focus,
        admissions: all.length,
        acquired,
        detected,
        deaths: st.departed.filter((d) => d.outcome === 'death').length,
        alerts: st.surveillance.alerts.length,
      };
    });
  return { units, crossings: structuredClone(sim.hstate.crossings), reachedFloors: reached };
}

export interface DebriefOptions {
  counterfactual?: CounterfactualRun;
  /** Incluir la referencia experta (cuesta una partida más). */
  withExpert?: boolean;
  /** Referencia experta ya calculada (p. ej. en otro hilo). */
  expert?: ExpertRun;
  /** Cómo se crean las partidas de referencia (por defecto, una planta suelta). */
  factory?: SimFactory;
}

export type ExpertRun = CounterfactualRun & { spent: number };

function refusedReturn(sim: Sim): number | null {
  const { resolved } = sim.state.dialogs;
  if (!resolved.some((x) => TRANSFER_EVENTS.includes(x.eventId) && x.option === 'refuse')) return null;
  const all = [...Object.values(sim.state.patients), ...sim.state.departed];
  const p = all.find((x) => Object.values(x.carriage).some((c) => c.acquiredBy === 'scripted'));
  return p ? dayOf(p.admittedTick) : null;
}

function cumAt(history: readonly TruthDailyRecord[], day: number): number {
  if (day < 0) return 0;
  return history[Math.min(day, history.length - 1)]?.cumAcquired ?? 0;
}

export function buildDebrief(sim: Sim, options: DebriefOptions | CounterfactualRun = {}): Debrief {
  const opts: DebriefOptions = 'summary' in options ? { counterfactual: options } : options;
  const state = sim.state;
  const scenario = sim.scenario;
  const f = opts.factory ?? createSim;
  const counterfactual = opts.counterfactual ?? runCounterfactual(scenario, state.seed, state.tick, f);
  const expertRun = opts.expert ?? (opts.withExpert ? runExpert(scenario, state.seed, state.tick, f) : null);
  const result = computeResult(state, scenario, counterfactual.summary);

  const timeline: TimelineDay[] = state.truthHistory.map((real, i) => ({
    day: real.day,
    real,
    counterfactual: counterfactual.truthHistory[i] ?? null,
    expert: expertRun?.truthHistory[i] ?? null,
    knownPositive: state.history[i]?.knownPositive ?? 0,
    meters: state.history[i]?.meters ?? state.meters,
  }));

  // Detección: pacientes que alguna vez fueron portadores frente a los que el laboratorio identificó.
  const everCarrier = new Set<string>();
  for (const p of [...Object.values(state.patients), ...state.departed])
    if (Object.values(p.carriage).some((c) => c.colonizedTick !== null)) everCarrier.add(p.id);
  const detected = new Set(
    Object.entries(state.lab.known)
      .filter(([, k]) => Object.values(k.status).some((s) => s === 'colonized' || s === 'infected'))
      .map(([id]) => id),
  );
  const detectedCarriers = [...everCarrier].filter((id) => detected.has(id)).length;

  // Decisiones con su resultado (aceptada o rechazada), a partir de los eventos registrados en el log.
  const decisions = state.actionLog.map((l) => ({
    tick: l.tick,
    action: l.action,
    rejected: l.rejected ?? null,
  }));

  // Alertas: ¿había transmisión real detrás? ¿qué decía el funnel plot en ese momento?
  const cases = detectedCases(state, scenario);
  const truthOf = new Map(
    [...Object.values(state.patients), ...state.departed].map((p) => [p.id, p.carriage]),
  );
  const reallyAcquired = (patientId: string, pathogen: string) => {
    const route = truthOf.get(patientId)?.[pathogen]?.acquiredBy;
    return route === 'hands' || route === 'environment' || route === 'sink';
  };
  const alerts: AlertReview[] = state.surveillance.alerts.map((alert) => {
    const day = dayOf(alert.tick);
    const realAcquisitionsBefore = cumAt(state.truthHistory, day) - cumAt(state.truthHistory, day - 28);
    const observed = cases.filter((c) => countsFor(c, alert.metric) && c.resultTick <= alert.tick).length;
    const weeks = state.surveillance.weeklyPatientTicks.slice(
      0,
      Math.floor((alert.tick + 1) / TICKS_PER_WEEK),
    );
    const pd = weeks.reduce((a, b) => a + b, 0) / TICKS_PER_DAY;
    const expected = (scenario.surveillance.referenceRates[alert.metric] * pd) / 1000;
    const ratio = expected > 0 ? observed / expected : 0;
    const from = alert.week * TICKS_PER_WEEK;
    const inAlert = cases.filter(
      (c) => countsFor(c, alert.metric) && c.resultTick >= from && c.resultTick < from + TICKS_PER_WEEK,
    );
    const realCasesInAlert = inAlert.filter(
      (c) =>
        reallyAcquired(c.patientId, c.pathogen) &&
        (truthOf.get(c.patientId)?.[c.pathogen]?.colonizedTick ?? Infinity) <= c.takenTick,
    ).length;
    const falseCasesInAlert = inAlert.filter((c) => {
      const ps = truthOf.get(c.patientId)?.[c.pathogen];
      return !ps || ps.colonizedTick === null || ps.colonizedTick > c.takenTick;
    }).length;
    const funnelZone =
      expected <= 0 || ratio <= funnelLimit(expected, 0.975)
        ? 'within95'
        : ratio <= funnelLimit(expected, 0.999)
          ? 'between95and998'
          : 'beyond998';
    return {
      alert: structuredClone(alert),
      realAcquisitionsBefore,
      casesInAlert: inAlert.length,
      realCasesInAlert,
      importedCasesInAlert: inAlert.length - realCasesInAlert - falseCasesInAlert,
      falseCasesInAlert,
      verdict:
        realCasesInAlert * 2 >= inAlert.length && realCasesInAlert > 0 ? 'truePositive' : 'falsePositive',
      funnelZone,
    };
  });

  const allPatients = [...Object.values(state.patients), ...state.departed];
  const dead = state.departed.filter((d) => d.outcome === 'death');
  const byCause: DeathsReview['byCause'] = {
    cardiac: 0,
    respiratory: 0,
    postoperative: 0,
    multiOrgan: 0,
    infection: 0,
  };
  let infectionUndetected = 0;
  for (const d of dead) {
    const c = d.deathCause ?? { kind: 'multiOrgan' as const };
    byCause[c.kind]++;
    if (c.kind === 'infection' && state.lab.known[d.id]?.status[c.pathogen] !== 'infected')
      infectionUndetected++;
  }
  const deaths: DeathsReview = {
    total: dead.length,
    byCause,
    infectionUndetected,
    escalations: state.stats.escalations,
    rescued: state.stats.rescued,
  };
  const operatingRooms: OperatingRoomReview[] = state.operatingRooms.map((or) => ({
    roomId: or.roomId,
    cases: or.cases,
    seeded: or.seeded,
    infected: allPatients.filter(
      (p) =>
        ('surgery' in p ? p.surgery?.orId : p.orId) === or.roomId &&
        Object.values(p.carriage).some((c) => c.infectedTick !== null),
    ).length,
  }));

  const st = state.sterilization;
  const failedUsedLots = st ? st.lots.filter((l) => l.failed && l.used.length > 0) : [];
  const exposedIds = new Set(failedUsedLots.flatMap((l) => l.used));
  const sterilization: SterilizationReview | null = st
    ? {
        lots: st.nextId - 1,
        failed: st.lots.filter((l) => l.failed).length,
        failedUsed: failedUsedLots.length,
        exposedCases: st.exposed,
        exposedInfected: allPatients.filter(
          (p) => exposedIds.has(p.id) && Object.values(p.carriage).some((c) => c.infectedTick !== null),
        ).length,
        suspendedHours: st.suspended,
        recalls: st.recalls,
        untraced: failedUsedLots.filter((l) => l.recalledTick === null).length,
        release: st.release,
      }
    : null;

  const round2 = (x: number) => Math.round(x * 100) / 100;
  const bs = state.building;
  const building: BuildingReview | null = bs
    ? {
        airCases: bs.airCases,
        waterCases: bs.waterCases,
        protectedDays: Math.round(bs.protectedDays),
        exposedDays: Math.round(bs.exposedDays),
        sealed: bs.sealed,
        hepa: bs.hepa,
        flushes: bs.flushes,
        water: { final: round2(bs.legionella), peak: round2(bs.peakLegionella) },
        spores: { final: round2(bs.spores), peak: round2(bs.peakSpores) },
      }
    : null;

  const fd = state.frontdoor;
  const frontdoor: FrontDoorReview | null = fd
    ? {
        crowdedHours: fd.crowdedHours,
        peakWaiting: fd.peakWaiting,
        corridorCases: fd.corridorCases,
        doorTests: fd.doorTests,
        doorPositives: fd.doorPositives,
        studies: fd.imaging.studies,
        onDirty: fd.imaging.onDirty,
        cases: fd.imaging.cases,
        order: fd.imaging.order,
        clean: fd.imaging.clean,
      }
    : null;

  return {
    result,
    timeline,
    detection: {
      realCarriers: everCarrier.size,
      detectedCarriers,
      neverDetected: everCarrier.size - detectedCarriers,
    },
    decisions,
    alerts,
    deaths,
    operatingRooms,
    sterilization,
    building,
    frontdoor,
    events: structuredClone(state.dialogs.resolved),
    expert: expertRun ? { ...expertRun.summary, spent: expertRun.spent } : null,
    usual: opts.withExpert ? runUsual(scenario, state.seed, state.tick, f) : null,
    refusedReturnDay: refusedReturn(sim),
    hygiene: hygieneReview(state),
    hospital: hospitalReview(sim),
    lines: reviewLines(state, scenario),
    film: { mine: filmReel(state, scenario.pathogens[0]!.id), none: counterfactual.film ?? null },
  };
}
