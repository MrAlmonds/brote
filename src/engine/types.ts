// Modelo de datos del motor. Todo son objetos planos serializables (JSON): así se puede
// guardar la partida, calcular un hash de determinismo y reproducir partidas.

import type { RngState } from './rng';

export type PathogenId = string;
export type BedId = string;
export type PatientId = string;
export type RoomId = string;

// ─── Escenario (datos de entrada, inmutables) ─────────────────────────────────

export interface MapDef {
  /** Rejilla ASCII; ver la leyenda en engine/map.ts. */
  rows: readonly string[];
  rooms: readonly RoomDef[];
}

export type RoomKind = 'single' | 'bay' | 'support' | 'corridor';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomDef {
  id: RoomId;
  kind: RoomKind;
  rect: Rect;
}

export interface LosDef {
  /** Mediana de la estancia en días. */
  medianDays: number;
  /** Desviación típica del logaritmo de la estancia. */
  sigma: number;
}

export interface ServiceDef {
  id: string;
  /** Llegadas esperadas por día (proceso de Poisson). */
  admissionsPerDay: number;
  los: LosDef;
  /** Probabilidad de fallecer durante el ingreso por causas no atribuibles a la infección. */
  baselineMortality: number;
  /** Pesos de gravedad 1 (leve), 2 (moderada), 3 (grave). */
  severityWeights: readonly [number, number, number];
  deviceProb: { cvc: number; urinary: number; mv: number };
  abxProb: number;
  broadAbxProb: number;
  surgicalProb: number;
  transferInProb: number;
}

export interface PathogenImportDef {
  id: PathogenId;
  /** Prevalencia de colonización al ingreso (pacientes de la comunidad o del propio hospital). */
  importPrevalence: number;
  /** Multiplicador de la prevalencia en los traslados interhospitalarios. */
  transferMultiplier: number;
}

export interface ScenarioDef {
  id: string;
  durationDays: number;
  map: MapDef;
  services: readonly ServiceDef[];
  pathogens: readonly PathogenImportDef[];
  /** Fracción de camas ocupadas al empezar. */
  initialOccupancy: number;
}

// ─── Estado de la simulación ──────────────────────────────────────────────────

/** S: susceptible, C: colonizado, I: infectado, D: descolonizado. */
export type CarriageStatus = 'S' | 'C' | 'I' | 'D';

export type AcquisitionRoute = 'import' | 'hands' | 'environment' | 'sink' | 'scripted';

export interface PathogenStatus {
  status: CarriageStatus;
  strainId: string | null;
  sinceTick: number;
  acquiredBy: AcquisitionRoute | null;
}

export interface Patient {
  id: PatientId;
  /** Orden de llegada: identifica al paciente igual en la partida y en su contrafactual. */
  arrivalIndex: number;
  service: string;
  bedId: BedId;
  admittedTick: number;
  plannedLeaveTick: number;
  outcome: 'discharge' | 'death';
  severity: 1 | 2 | 3;
  devices: { cvc: boolean; urinary: boolean; mv: boolean };
  surgical: boolean;
  abx: { active: boolean; broad: boolean; days: number };
  transferIn: boolean;
  precautions: { contact: boolean };
  carriage: Record<PathogenId, PathogenStatus>;
}

export interface Bed {
  id: BedId;
  roomId: RoomId;
  x: number;
  y: number;
  open: boolean;
  patientId: PatientId | null;
}

/** Resumen de un paciente que ya ha salido de la unidad (para el debrief y las estadísticas). */
export interface DepartedPatient {
  id: PatientId;
  arrivalIndex: number;
  bedId: BedId;
  admittedTick: number;
  leftTick: number;
  outcome: 'discharge' | 'death';
  carriage: Record<PathogenId, PathogenStatus>;
}

export type Action = { type: 'setAdmissionsOpen'; open: boolean };

export interface LoggedAction {
  tick: number;
  action: Action;
}

export type SimEvent =
  | { type: 'admission'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'diverted'; tick: number; arrivalIndex: number; reason: 'closed' | 'full' }
  | { type: 'discharge'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'death'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'action'; tick: number; action: Action };

export interface SimStats {
  initialCensus: number;
  arrivals: number;
  admitted: number;
  diverted: number;
  discharged: number;
  died: number;
  /** Suma de camas ocupadas en cada tick: pacientes-día = patientTicks / 24. */
  patientTicks: number;
}

export interface SimState {
  scenarioId: string;
  seed: number;
  tick: number;
  endTick: number;
  status: 'running' | 'ended';
  rng: Record<string, RngState>;
  nextArrivalIndex: number;
  admissionsOpen: boolean;
  beds: Bed[];
  patients: Record<PatientId, Patient>;
  departed: DepartedPatient[];
  pendingActions: Action[];
  actionLog: LoggedAction[];
  /** Eventos del último tick (la vista los usa para animar). */
  events: SimEvent[];
  stats: SimStats;
}
