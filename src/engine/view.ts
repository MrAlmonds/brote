// Vista observable: lo ÚNICO que reciben la interfaz y el render.
// No aparece el estado real de colonización/infección, ni las cepas, ni las manos:
// solo lo que el laboratorio ha informado (estado conocido) y lo que se ve en planta.

import { checkable } from './bedside';
import type { ParsedMap } from './map';
import { plannedCourseDays } from './lines';
import { buildSurveillanceView, type SurveillanceView } from './surveillance';
import { dayOf, hourOf, TICKS_PER_DAY, weekOf } from './time';
import { worksToday } from './building';
import type {
  Action,
  Alert,
  BaselineDeathCause,
  BedId,
  CleaningCheck,
  CleaningPoint,
  DailyRecord,
  Dialog,
  EventId,
  GameOutcome,
  HandsSession,
  ImagingTest,
  InfectionSite,
  KnownLines,
  LeverState,
  Meters,
  Patient,
  ResolvedDialog,
  ScenarioDef,
  KnownCarriage,
  LabResult,
  PathogenId,
  PatientId,
  PhlebitisGrade,
  RoomId,
  RoomKind,
  SampleKind,
  ScreeningMethod,
  SimEvent,
  SimState,
  StaffId,
  StaffRole,
  SwabPlace,
  SwabSite,
  TherapyRegimen,
  TypingResult,
} from './types';

/**
 * Causa de muerte que consta en el informe: una infección solo aparece si el laboratorio la había detectado.
 * Si no, consta como fallo multiorgánico (como en un informe real sin filiación microbiológica).
 */
export type ObservedCause =
  { kind: BaselineDeathCause } | { kind: 'infection'; site: InfectionSite; pathogen: PathogenId };

export interface OperatingRoomView {
  roomId: RoomId;
  state: 'free' | 'busy' | 'cleaning';
  patientId: PatientId | null;
  /** Fin de la intervención o de la limpieza en curso. */
  untilTick: number | null;
  /** Intervenciones hechas en este quirófano. */
  cases: number;
  /** Pacientes operados aquí con colonización o infección conocidas. */
  knownPositive: number;
  knownInfected: number;
}

/** Un lote de la central, tal como lo ve el jugador: el fallo solo se sabe cuando sale el control. */
export interface LotView {
  id: string;
  autoclave: number;
  startedTick: number;
  readyTick: number;
  indicatorTick: number;
  sets: number;
  /** Pacientes operados con material de este lote (lo que permite trazarlo). */
  used: number;
  /** En ciclo, estéril y disponible, esperando el control, con el control positivo, o retirado. */
  state: 'running' | 'waiting' | 'available' | 'failed' | 'recalled' | 'spent';
  /** Intervenciones hechas con su material antes de que saliera un control positivo. */
  exposed: number | null;
}

export interface SterilizationView {
  release: 'wait' | 'early';
  /** Cajas estériles disponibles ahora con la política en vigor. */
  sets: number;
  /** Cajas que están en el autoclave o esperando el control. */
  pending: number;
  lots: LotView[];
  /** Horas de programa quirúrgico perdidas por falta de material. */
  suspended: number;
  recalls: number;
}

export interface PatientView {
  id: PatientId;
  daysInUnit: number;
  severity: 1 | 2 | 3;
  devices: { cvc: boolean; urinary: boolean; mv: boolean };
  surgical: boolean;
  abx: { active: boolean; broad: boolean; days: number };
  transferIn: boolean;
  precautions: { contact: boolean; isolation: boolean };
  /** Estado conocido por microorganismo (lo que dice el laboratorio). */
  known: Record<PathogenId, KnownCarriage>;
  lastResultTick: Record<PathogenId, number | null>;
  /** Toma del frotis negativo vigente (null si no hay ninguno o ha caducado). */
  negativeTakenTick: Record<PathogenId, number | null>;
  /** Frotis negativos desde el último positivo (portador conocido). */
  negativesSincePositive: Record<PathogenId, number>;
  /** Muestras tomadas cuyo resultado aún no ha llegado. */
  pendingSamples: number;
  /** Signos de empeoramiento visibles en planta (constantes, conciencia). No dicen si es una infección. */
  deteriorating: boolean;
  deteriorationSinceTick: number | null;
  /** Los cuidados ya se han escalado ante este empeoramiento. */
  escalated: boolean;
  /** Circuito quirúrgico (null si no tiene cirugía prevista). */
  surgery: { status: 'pending' | 'inOr' | 'done'; orId: RoomId | null } | null;
  /** Vías y bacteriemia: solo lo que se ve en planta y lo que informa el laboratorio (null sin `lines`). */
  lines: LinesView | null;
}

export interface LinesView {
  /** Hay una vía periférica puesta (se ve) y desde hace cuántos días. */
  pvc: boolean;
  pvcDays: number;
  /** Enfermería ha visto signos locales (enrojecimiento, dolor, cordón) en la vía actual. */
  localSigns: boolean;
  /** Lo que se vio la última vez que alguien miró de cerca esta vía (null = nadie la ha mirado). */
  inspected: { tick: number; grade: 0 | PhlebitisGrade } | null;
  /** Fiebre visible. No dice de dónde viene. */
  febrile: boolean;
  /** Hemocultivos: sin pedir, en proceso, positivos, o negativos tras uno positivo. */
  bloodstream: KnownLines['bloodstream'];
  organism: KnownLines['organism'];
  endocarditis: boolean;
  metastatic: boolean;
  pendingCultures: number;
  pendingImaging: number;
  /** Tratamiento que ha pautado el jugador, con los días cumplidos y los pautados. */
  therapy: { regimen: TherapyRegimen; daysDone: number; plannedDays: number } | null;
}

export interface BedView {
  id: BedId;
  roomId: RoomId;
  roomKind: RoomKind;
  x: number;
  y: number;
  open: boolean;
  patient: PatientView | null;
  /** El cuerpo de quien ha fallecido sigue en la cama hasta que lo retira el personal. */
  deceased: boolean;
  /** Última limpieza terminal: si aún se puede mirar con la linterna y, si ya se miró, lo que brillaba. */
  terminal: { tick: number; checkable: boolean; missed: CleaningPoint[] | null } | null;
  /** Aire de la habitación: ambiente protegido (HEPA y presión positiva) o presión negativa. */
  air?: 'protected' | 'negative';
}

/** Urgencias y radiología, tal y como se ven desde la planta. */
export interface FrontDoorView {
  /** Personas esperando en urgencias y, de ellas, las que ya esperan cama aquí. */
  waiting: number;
  boarding: number;
  crowded: boolean;
  doorScreening: boolean;
  /** Pruebas rápidas hechas en la puerta y las que salieron positivas. */
  doorTests: number;
  doorPositives: number;
  imaging: { order: 'asRequested' | 'carriersLast'; clean: boolean; studies: number };
}

/** Lo que se sabe del edificio: lo que se ha hecho y lo último que se midió, nunca el nivel real. */
export interface BuildingView {
  /** Hay obra en marcha hoy (se ve y se oye desde la planta). */
  works: boolean;
  sealed: boolean;
  hepa: boolean;
  /** Días desde la última purga de la red (null si no se ha purgado). */
  daysSinceFlush: number | null;
  /** Última muestra del agua: el día y el nivel que salió (0–1). */
  measured: { day: number; level: number } | null;
  /** Camas con ambiente protegido y cuántas están ocupadas. */
  protectedBeds: { total: number; used: number };
}

/** Hisopo del entorno: `pathogens` es null mientras el laboratorio no responde y vacío si no crece nada. */
export interface SwabView extends SwabPlace {
  id: string;
  takenTick: number;
  pathogens: PathogenId[] | null;
}

/** Lo que el equipo ha comprobado a pie de cama. */
export interface BedsideView {
  checks: CleaningCheck[];
  /** A quién se está acompañando ahora y cuántos contactos se le han visto. */
  watching: { staffId: StaffId; name: string; role: StaffRole; sinceTick: number; seen: number } | null;
  sessions: HandsSession[];
  swabs: SwabView[];
}

export type ObservableEvent =
  | { type: 'admission'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'diverted'; tick: number; reason: 'closed' | 'full' }
  | { type: 'discharge'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'death'; tick: number; patientId: PatientId; bedId: BedId; cause: ObservedCause }
  | { type: 'bodyRemoved'; tick: number; bedId: BedId }
  | { type: 'deterioration'; tick: number; patientId: PatientId; bedId: BedId }
  | {
      type: 'careEscalated';
      tick: number;
      patientId: PatientId;
      bedId: BedId;
      result: 'stabilised' | 'noResponse';
    }
  | { type: 'surgeryStart'; tick: number; patientId: PatientId; roomId: RoomId }
  | { type: 'surgeryEnd'; tick: number; patientId: PatientId; roomId: RoomId; bedId: BedId }
  | { type: 'orCleaned'; tick: number; roomId: RoomId; kind: 'deep' }
  | { type: 'sterilizationCycle'; tick: number; lotId: string; autoclave: number }
  | {
      type: 'sterilizationFailure';
      tick: number;
      lotId: string;
      autoclave: number;
      exposed: number;
      discarded: number;
    }
  | { type: 'lotRecalled'; tick: number; lotId: string; traced: number; exposed: number }
  | { type: 'surgerySuspended'; tick: number; roomId: RoomId; patientId: PatientId; reason: 'noSterileSet' }
  /** El edificio: lo que pasa con la obra y con el agua (lo que se adquiere por ellas no se ve hasta el cultivo). */
  | { type: 'worksStarted'; tick: number }
  | { type: 'worksSealed'; tick: number }
  | { type: 'filtersUpgraded'; tick: number }
  | { type: 'waterFlushed'; tick: number }
  | { type: 'emergencyCrowded'; tick: number; waiting: number }
  | { type: 'phlebitisSeen'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'lineInspected'; tick: number; patientId: PatientId; bedId: BedId; grade: 0 | PhlebitisGrade }
  | { type: 'cleaningChecked'; tick: number; bedId: BedId; missed: CleaningPoint[]; of: number }
  | ({ type: 'handsWatched' } & HandsSession)
  | {
      type: 'swabResult';
      tick: number;
      bedId: BedId;
      roomId: RoomId;
      site: SwabSite;
      pathogens: PathogenId[];
    }
  | {
      type: 'bloodCultureResult';
      tick: number;
      patientId: PatientId;
      bedId: BedId;
      result: 'positive' | 'negative' | 'antibiogram';
      organism: 'resistant' | 'susceptible' | null;
    }
  | {
      type: 'imagingResult';
      tick: number;
      patientId: PatientId;
      bedId: BedId;
      test: ImagingTest;
      positive: boolean;
    }
  | { type: 'transferOut'; tick: number; patientId: PatientId; bedId: BedId; to: string }
  | {
      type: 'transferIn';
      tick: number;
      patientId: PatientId;
      bedId: BedId;
      from: string;
      kind: 'transfer' | 'readmission';
    }
  | { type: 'staffAbsent'; tick: number; staffId: StaffId; untilTick: number }
  | { type: 'notificationRequired'; tick: number; dueTick: number }
  | { type: 'notificationOverdue'; tick: number }
  | { type: 'supply'; tick: number; state: 'runout' | 'arrived' }
  | { type: 'action'; tick: number; action: Action }
  | { type: 'actionRejected'; tick: number; action: Action; reason: string }
  | { type: 'shiftChange'; tick: number; shift: number }
  // Movimiento visible del personal (para la animación). El estado de las manos NO se expone.
  | { type: 'contact'; tick: number; staffId: StaffId; bedId: BedId; order: number }
  | { type: 'handHygiene'; tick: number; staffId: StaffId; bedId: BedId; moment: 'before' | 'after' }
  | { type: 'cleaning'; tick: number; bedId: BedId; kind: 'routine' | 'terminal' | 'uv' | 'drain' }
  | { type: 'sampleTaken'; tick: number; sampleId: string; patientId: PatientId; kind: SampleKind }
  | { type: 'labResult'; tick: number; result: LabResult }
  | { type: 'typingResult'; tick: number; result: TypingResult }
  | { type: 'alert'; tick: number; alert: Alert }
  | { type: 'dialogOpened'; tick: number; dialog: Dialog }
  | {
      type: 'dialogResolved';
      tick: number;
      dialogId: string;
      eventId: EventId;
      option: string;
      auto: boolean;
    }
  | { type: 'leverSuspended'; tick: number; lever: string; reason: 'noHours' | 'noBudget' }
  | {
      type: 'meterDelta';
      tick: number;
      meter: 'trust' | 'morale' | 'reputation';
      amount: number;
      source: string;
    }
  | { type: 'gameOver'; tick: number; cause: 'trust' | 'reputation' };

export interface StaffView {
  id: StaffId;
  name: string;
  role: StaffRole;
  assignedBeds: BedId[];
  /** El equipo nota su cansancio (la cifra exacta no se conoce). */
  tired: boolean;
}

/** Resultado semanal de la auditoría de higiene de manos: solo lo que ve el auditor. */
export interface AuditWeekView {
  week: number;
  opportunities: number;
  compliance: number;
}

export interface IsolateView {
  id: string;
  pathogen: PathogenId;
  /** Vacío si es una muestra del entorno: entonces lleva `place`. */
  patientId: PatientId;
  place?: SwabPlace;
  takenTick: number;
}

export interface LabView {
  results: LabResult[];
  isolates: IsolateView[];
  typingResults: TypingResult[];
  typingPending: { id: string; isolateIds: string[]; requestedTick: number }[];
  screening: { onAdmission: boolean; weekly: boolean; method: ScreeningMethod };
  pendingSamples: number;
  /** Frotis que el laboratorio retiene: hasta el lunes (fin de semana) o hasta mañana (cupo). */
  heldSamples: { weekend: number; capacity: number };
  /** Estado conocido de todos los pacientes (también los ya dados de alta). */
  known: Record<PatientId, Record<PathogenId, KnownCarriage>>;
}

export interface SimView {
  tick: number;
  day: number;
  hour: number;
  status: SimState['status'];
  endTick: number;
  admissionsOpen: boolean;
  beds: BedView[];
  /** Quirófanos (vacío en los escenarios sin cirugía). */
  operatingRooms: OperatingRoomView[];
  /** Central de esterilización (null en los escenarios sin `sterilization`). */
  sterilization: SterilizationView | null;
  /** Aire y agua del edificio (null en los escenarios sin obra ni red vigilada). */
  building: BuildingView | null;
  /** Urgencias y radiología (null en los escenarios sin urgencias). */
  frontdoor: FrontDoorView | null;
  /** Si esta semana de juego queda por cobrar el premio de un minijuego. */
  minigameReward: boolean;
  orTurnover: 'standard' | 'thorough';
  occupied: number;
  openBeds: number;
  patientDays: number;
  stats: { arrivals: number; admitted: number; diverted: number; discharged: number; died: number };
  /** Personal de turno. */
  staff: StaffView[];
  /** Personal de baja (la supervisora lo sabe): nombre, estamento y hasta cuándo. */
  absent: { id: StaffId; name: string; role: StaffRole; untilTick: number }[];
  /** Auditorías de higiene de manos por semana (cumplimiento observado, con efecto Hawthorne). */
  audits: AuditWeekView[];
  activeShift: number;
  lab: LabView;
  surveillance: SurveillanceView;
  meters: Meters;
  /** Estado de las palancas (lo decide el jugador: es observable). */
  levers: LeverState;
  /** Revisión sistemática de las vías (null si el escenario no modela vías). */
  lineCare: { active: boolean } | null;
  bedside: BedsideView;
  dialogs: { open: Dialog[]; resolved: ResolvedDialog[] };
  /** Efectos temporales en curso que el jugador conoce (rotura de stock, gripe...). */
  activeEffects: { source: EventId; kind: string; untilTick: number }[];
  ledger: { spent: number; hoursUsed: number; byItem: Record<string, number> };
  history: DailyRecord[];
  /** Desenlace de la partida (fin o cese). */
  ending: GameOutcome | null;
  events: ObservableEvent[];
}

/** Filtra los eventos: los de colonización e infección real nunca llegan a la vista. */
function observable(e: SimEvent, state: SimState): ObservableEvent | null {
  switch (e.type) {
    case 'acquisition':
    case 'airAcquisition':
    case 'waterAcquisition':
    case 'imagingAcquisition':
    case 'infection':
    case 'bacteremiaOnset':
    case 'bacteremiaStage':
      return null;
    case 'diverted':
      return { type: 'diverted', tick: e.tick, reason: e.reason };
    case 'death': {
      const c = e.cause;
      const known = c.kind === 'infection' ? state.lab.known[e.patientId]?.status[c.pathogen] : null;
      // Una bacteriemia confirmada por hemocultivos también consta como infección.
      const bloodConfirmed = state.lines?.known[e.patientId]?.bloodstream === 'confirmed';
      const cause: ObservedCause =
        c.kind !== 'infection' || known === 'infected' || (bloodConfirmed && c.site === 'bloodstream')
          ? c
          : { kind: 'multiOrgan' };
      return { type: 'death', tick: e.tick, patientId: e.patientId, bedId: e.bedId, cause };
    }
    default:
      return structuredClone(e);
  }
}

function linesViewOf(state: SimState, scenario: ScenarioDef, p: Patient): LinesView | null {
  const def = scenario.lines;
  const L = state.lines;
  if (!def || !L || !p.lines) return null;
  const k = L.known[p.id];
  const bc = p.lines.bacteremia;
  const th = p.lines.therapy;
  // Lo que se vio en una vía que ya no está no dice nada de la siguiente.
  const seen = k?.inspected && p.lines.pvc && k.inspected.tick >= p.lines.pvc.insertedTick;
  return {
    pvc: p.lines.pvc !== null,
    pvcDays: p.lines.pvc ? Math.floor((state.tick - p.lines.pvc.insertedTick) / TICKS_PER_DAY) : 0,
    localSigns: !!p.lines.pvc?.phlebitis?.seen,
    inspected: seen ? { ...k.inspected! } : null,
    febrile: !!bc && bc.resolved === null && bc.clearedTick === null && bc.febrile,
    bloodstream: k?.bloodstream ?? 'none',
    organism: k?.organism ?? 'unknown',
    endocarditis: k?.endocarditis ?? false,
    metastatic: k?.metastatic ?? false,
    pendingCultures: L.cultures.filter((c) => c.patientId === p.id && c.antibiogramTick > state.tick).length,
    pendingImaging: L.imaging.filter((o) => o.patientId === p.id && o.resultTick > state.tick).length,
    therapy: th
      ? { regimen: th.regimen, daysDone: th.daysDone, plannedDays: plannedCourseDays(def, k) }
      : null,
  };
}

function bedsideViewOf(state: SimState): BedsideView {
  const { checks, watch, sessions, swabs } = state.bedside;
  const who = watch && state.staff.find((s) => s.id === watch.staffId);
  return {
    // Los historiales solo crecen y sus entradas no cambian: basta con copiar la lista.
    checks: checks.slice(),
    watching: who
      ? {
          staffId: who.id,
          name: who.name,
          role: who.role,
          sinceTick: watch.sinceTick,
          seen: watch.contacts.length,
        }
      : null,
    sessions: sessions.slice(),
    swabs: swabs.map(({ id, bedId, roomId, site, takenTick, resultTick, found }) => ({
      id,
      bedId,
      roomId,
      site,
      takenTick,
      // `resultTick` se entrega en su hora: la vista ya va en la siguiente.
      pathogens: resultTick < state.tick ? found.map((f) => f.pathogen) : null,
    })),
  };
}

/**
 * Urgencias y radiología: la cola se ve desde la planta (y desde el móvil de todo el mundo), pero si la
 * mesa del TC está contaminada no lo sabe nadie: eso solo está en el informe final.
 */
function frontDoorViewOf(state: SimState, scenario: ScenarioDef): FrontDoorView | null {
  const st = state.frontdoor;
  const er = scenario.emergency;
  if (!st || !er) return null;
  return {
    waiting: st.waiting,
    boarding: st.boarding,
    crowded: st.waiting >= er.crowdedAt,
    doorScreening: st.doorScreening,
    doorTests: st.doorTests,
    doorPositives: st.doorPositives,
    imaging: { order: st.imaging.order, clean: st.imaging.clean, studies: st.imaging.studies },
  };
}

/** Lo que se sabe del edificio: lo que se decidió y lo que se midió; el nivel real nunca sale de aquí. */
function buildingViewOf(state: SimState, scenario: ScenarioDef): BuildingView | null {
  const st = state.building;
  const air = scenario.air;
  if (!st || !air) return null;
  const beds = state.beds.filter((b) => b.roomAir === 'protected');
  return {
    works: worksToday(air, state.tick),
    sealed: st.sealed,
    hepa: st.hepa,
    daysSinceFlush: st.lastFlushTick === null ? null : Math.floor((state.tick - st.lastFlushTick) / 24),
    measured: st.measured
      ? { day: dayOf(st.measured.tick), level: Math.round(st.measured.level * 100) / 100 }
      : null,
    protectedBeds: { total: beds.length, used: beds.filter((b) => b.patientId).length },
  };
}

/** Lo que se sabe de la central: el fallo de un ciclo solo aparece cuando se lee su control. */
function sterilizationViewOf(state: SimState): SterilizationView | null {
  const s = state.sterilization;
  if (!s) return null;
  const tick = state.tick;
  // Al jugador solo le interesan los lotes vivos y los que aún piden una decisión: los gastados hace
  // más de una semana se quedan en la trazabilidad del motor, no en la pantalla.
  const shown = s.lots.filter(
    (l) =>
      l.sets > 0 ||
      !l.known ||
      (l.failed && l.recalledTick === null) ||
      tick - l.indicatorTick < 7 * TICKS_PER_DAY,
  );
  const lots: LotView[] = shown.map((l) => {
    const failed = l.known && l.failed;
    const state_: LotView['state'] =
      l.recalledTick !== null
        ? 'recalled'
        : failed
          ? 'failed'
          : tick < l.readyTick
            ? 'running'
            : l.sets <= 0
              ? 'spent'
              : s.release === 'wait' && tick < l.indicatorTick
                ? 'waiting'
                : 'available';
    return {
      id: l.id,
      autoclave: l.autoclave,
      startedTick: l.startedTick,
      readyTick: l.readyTick,
      indicatorTick: l.indicatorTick,
      sets: l.sets,
      used: l.used.length,
      state: state_,
      exposed: failed ? l.used.length : null,
    };
  });
  return {
    release: s.release,
    sets: lots.filter((l) => l.state === 'available').reduce((n, l) => n + l.sets, 0),
    pending: lots
      .filter((l) => l.state === 'running' || l.state === 'waiting')
      .reduce((n, l) => n + l.sets, 0),
    lots,
    suspended: s.suspended,
    recalls: s.recalls,
  };
}

export function buildView(state: SimState, scenario: ScenarioDef, _map: ParsedMap): SimView {
  const pendingByPatient = new Map<PatientId, number>();
  for (const s of state.lab.samples)
    pendingByPatient.set(s.patientId, (pendingByPatient.get(s.patientId) ?? 0) + 1);

  const beds: BedView[] = state.beds.map((b) => {
    const p = b.patientId ? state.patients[b.patientId] : undefined;
    const known = p ? state.lab.known[p.id] : undefined;
    const last = state.bedside.terminal[b.id];
    return {
      id: b.id,
      roomId: b.roomId,
      roomKind: b.roomKind,
      ...(b.roomAir ? { air: b.roomAir } : {}),
      x: b.x,
      y: b.y,
      open: b.open,
      patient: p
        ? {
            id: p.id,
            daysInUnit: Math.floor((state.tick - p.admittedTick) / TICKS_PER_DAY),
            severity: p.severity,
            devices: { ...p.devices },
            surgical: p.surgical,
            abx: { ...p.abx },
            transferIn: p.transferIn,
            precautions: { ...p.precautions },
            known: { ...(known?.status ?? {}) },
            lastResultTick: { ...(known?.lastResultTick ?? {}) },
            negativeTakenTick: { ...(known?.negativeTakenTick ?? {}) },
            negativesSincePositive: { ...(known?.negativesSincePositive ?? {}) },
            pendingSamples: pendingByPatient.get(p.id) ?? 0,
            deteriorating: p.deterioration !== null,
            deteriorationSinceTick: p.deterioration?.sinceTick ?? null,
            escalated: p.deterioration?.escalated ?? false,
            surgery: p.surgery ? { status: p.surgery.status, orId: p.surgery.orId } : null,
            lines: linesViewOf(state, scenario, p),
          }
        : null,
      deceased: b.hold !== null,
      terminal: last
        ? {
            tick: last.tick,
            checkable: checkable(state, scenario, b.id, state.tick),
            missed: last.checkedTick === null ? null : [...last.missed],
          }
        : null,
    };
  });

  const operatingRooms: OperatingRoomView[] = state.operatingRooms.map((or) => {
    const here = [
      ...Object.values(state.patients).map((p) => ({ id: p.id, orId: p.surgery?.orId ?? null })),
      ...state.departed.map((d) => ({ id: d.id, orId: d.orId })),
    ].filter((x) => x.orId === or.roomId);
    const statuses = here.map((x) => Object.values(state.lab.known[x.id]?.status ?? {}));
    return {
      roomId: or.roomId,
      state: or.patientId ? 'busy' : or.cleaning ? 'cleaning' : 'free',
      patientId: or.patientId,
      untilTick: or.patientId || or.cleaning ? or.busyUntilTick : null,
      cases: or.cases,
      knownPositive: statuses.filter((s) => s.some((k) => k === 'colonized' || k === 'infected')).length,
      knownInfected: statuses.filter((s) => s.includes('infected')).length,
    };
  });

  const sterilization = sterilizationViewOf(state);
  const minigameReward = state.minigameWeek !== weekOf(state.tick);
  const building = buildingViewOf(state, scenario);
  const frontdoor = frontDoorViewOf(state, scenario);

  const events = state.events
    .map((e) => observable(e, state))
    .filter((e): e is ObservableEvent => e !== null);
  const staff: StaffView[] = state.staff
    .filter((s) => s.onDuty)
    .map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      assignedBeds: [...s.assignedBeds],
      tired: s.fatigue >= scenario.staffing.people.fatigue.visibleAbove,
    }));
  const absent = state.staff
    .filter((s) => (state.absentStaff[s.id] ?? -1) > state.tick)
    .map((s) => ({ id: s.id, name: s.name, role: s.role, untilTick: state.absentStaff[s.id]! }));
  const audits: AuditWeekView[] = state.hygieneWeeks
    .filter((w) => w.observed.opportunities > 0)
    .map((w) => ({
      week: w.week,
      opportunities: w.observed.opportunities,
      compliance: w.observed.actions / w.observed.opportunities,
    }));

  const lab: LabView = {
    // Los historiales solo crecen y sus entradas no cambian: basta con copiar la lista.
    results: state.lab.results.slice(),
    // Sin la cepa: solo el tipado revela si dos aislados son del mismo clon.
    isolates: Object.values(state.lab.isolates).map(({ id, pathogen, patientId, place, takenTick }) => ({
      id,
      pathogen,
      patientId,
      ...(place ? { place: { ...place } } : {}),
      takenTick,
    })),
    typingResults: state.lab.typingResults.slice(),
    typingPending: state.lab.typingPending.map(({ id, isolateIds, requestedTick }) => ({
      id,
      isolateIds: [...isolateIds],
      requestedTick,
    })),
    screening: { ...state.lab.screening },
    pendingSamples: state.lab.samples.length,
    heldSamples: {
      weekend: state.lab.samples.filter((s) => s.delay === 'weekend').length,
      capacity: state.lab.samples.filter((s) => s.delay === 'capacity').length,
    },
    known: Object.fromEntries(Object.entries(state.lab.known).map(([id, k]) => [id, { ...k.status }])),
  };

  const { arrivals, admitted, diverted, discharged, died } = state.stats;
  return {
    tick: state.tick,
    day: dayOf(state.tick),
    hour: hourOf(state.tick),
    status: state.status,
    endTick: state.endTick,
    admissionsOpen: state.admissionsOpen,
    beds,
    operatingRooms,
    sterilization,
    building,
    frontdoor,
    minigameReward,
    orTurnover: state.orTurnover,
    occupied: beds.filter((b) => b.patient).length,
    openBeds: beds.filter((b) => b.open).length,
    patientDays: state.stats.patientTicks / TICKS_PER_DAY,
    stats: { arrivals, admitted, diverted, discharged, died },
    staff,
    absent,
    audits,
    activeShift: state.activeShift,
    lab,
    surveillance: buildSurveillanceView(state, scenario),
    meters: { ...state.meters },
    levers: structuredClone(state.levers),
    lineCare: state.lines ? { active: state.lines.lineCare.active } : null,
    bedside: bedsideViewOf(state),
    dialogs: { open: structuredClone(state.dialogs.open), resolved: state.dialogs.resolved.slice() },
    activeEffects: state.dialogs.effects
      .filter((e) => e.untilTick > state.tick)
      .map(({ source, kind, untilTick }) => ({ source, kind, untilTick })),
    ledger: structuredClone(state.ledger),
    history: state.history.slice(),
    ending: state.outcome ? { ...state.outcome } : null,
    events,
  };
}
