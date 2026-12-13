// Vista observable: lo ÚNICO que reciben la interfaz y el render.
// No aparece el estado real de colonización/infección, ni las cepas, ni las manos:
// solo lo que el laboratorio ha informado (estado conocido) y lo que se ve en planta.

import type { ParsedMap } from './map';
import { buildSurveillanceView, type SurveillanceView } from './surveillance';
import { dayOf, hourOf, TICKS_PER_DAY } from './time';
import type {
  Action,
  Alert,
  BedId,
  DailyRecord,
  Dialog,
  EventId,
  GameOutcome,
  LeverState,
  Meters,
  ResolvedDialog,
  ScenarioDef,
  KnownCarriage,
  LabResult,
  PathogenId,
  PatientId,
  RoomId,
  RoomKind,
  SampleKind,
  SimEvent,
  SimState,
  StaffId,
  StaffRole,
  TypingResult,
} from './types';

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
}

export interface BedView {
  id: BedId;
  roomId: RoomId;
  roomKind: RoomKind;
  x: number;
  y: number;
  open: boolean;
  patient: PatientView | null;
}

export type ObservableEvent =
  | { type: 'admission'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'diverted'; tick: number; reason: 'closed' | 'full' }
  | { type: 'discharge' | 'death'; tick: number; patientId: PatientId; bedId: BedId }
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
  role: StaffRole;
  assignedBeds: BedId[];
}

export interface IsolateView {
  id: string;
  pathogen: PathogenId;
  patientId: PatientId;
  takenTick: number;
}

export interface LabView {
  results: LabResult[];
  isolates: IsolateView[];
  typingResults: TypingResult[];
  typingPending: { id: string; isolateIds: string[]; requestedTick: number }[];
  screening: { onAdmission: boolean; weekly: boolean };
  pendingSamples: number;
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
  occupied: number;
  openBeds: number;
  patientDays: number;
  stats: { arrivals: number; admitted: number; diverted: number; discharged: number; died: number };
  /** Personal de turno. */
  staff: StaffView[];
  activeShift: number;
  lab: LabView;
  surveillance: SurveillanceView;
  meters: Meters;
  /** Estado de las palancas (lo decide el jugador: es observable). */
  levers: LeverState;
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
function observable(e: SimEvent): ObservableEvent | null {
  switch (e.type) {
    case 'acquisition':
    case 'infection':
      return null;
    case 'diverted':
      return { type: 'diverted', tick: e.tick, reason: e.reason };
    default:
      return structuredClone(e);
  }
}

export function buildView(state: SimState, scenario: ScenarioDef, _map: ParsedMap): SimView {
  const pendingByPatient = new Map<PatientId, number>();
  for (const s of state.lab.samples)
    pendingByPatient.set(s.patientId, (pendingByPatient.get(s.patientId) ?? 0) + 1);

  const beds: BedView[] = state.beds.map((b) => {
    const p = b.patientId ? state.patients[b.patientId] : undefined;
    const known = p ? state.lab.known[p.id] : undefined;
    return {
      id: b.id,
      roomId: b.roomId,
      roomKind: b.roomKind,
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
          }
        : null,
    };
  });

  const events = state.events.map(observable).filter((e): e is ObservableEvent => e !== null);
  const staff: StaffView[] = state.staff
    .filter((s) => s.onDuty)
    .map((s) => ({ id: s.id, role: s.role, assignedBeds: [...s.assignedBeds] }));

  const lab: LabView = {
    // Los historiales solo crecen y sus entradas no cambian: basta con copiar la lista.
    results: state.lab.results.slice(),
    // Sin la cepa: solo el tipado revela si dos aislados son del mismo clon.
    isolates: Object.values(state.lab.isolates).map(({ id, pathogen, patientId, takenTick }) => ({
      id,
      pathogen,
      patientId,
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
    occupied: beds.filter((b) => b.patient).length,
    openBeds: beds.filter((b) => b.open).length,
    patientDays: state.stats.patientTicks / TICKS_PER_DAY,
    stats: { arrivals, admitted, diverted, discharged, died },
    staff,
    activeShift: state.activeShift,
    lab,
    surveillance: buildSurveillanceView(state, scenario),
    meters: { ...state.meters },
    levers: structuredClone(state.levers),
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
