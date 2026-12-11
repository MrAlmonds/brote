// Modelo de datos del motor. Todo son objetos planos serializables (JSON): así se puede
// guardar la partida, calcular un hash de determinismo y reproducir partidas.

import type { RngState } from './rng';

export type PathogenId = string;
export type BedId = string;
export type PatientId = string;
export type RoomId = string;
export type StaffId = string;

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
  /** Mediana en días. */
  medianDays: number;
  /** Desviación típica del logaritmo. */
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
  /** Probabilidad diaria de retirar cada dispositivo. */
  deviceRemovalPerDay: { cvc: number; urinary: number; mv: number };
  abxProb: number;
  broadAbxProb: number;
  surgicalProb: number;
  transferInProb: number;
}

export type InfectionSite = 'bloodstream' | 'pneumonia' | 'urinary' | 'surgicalSite' | 'other';

/** Parámetros de un microorganismo. Cada valor lleva su fuente o REF_TODO en el fichero del escenario. */
export interface PathogenDef {
  id: PathogenId;
  /** Prevalencia de colonización al ingreso. */
  importPrevalence: number;
  /** Multiplicador de la prevalencia en los traslados interhospitalarios. */
  transferMultiplier: number;
  transmission: {
    /** Probabilidad de que las manos se contaminen en un contacto con un paciente colonizado. */
    patientToHands: number;
    /** Multiplicador de la excreción si el paciente está infectado (frente a colonizado). */
    infectedMultiplier: number;
    /** Probabilidad de colonizar a un paciente susceptible en un contacto con manos contaminadas. */
    handsToPatient: number;
    /** Probabilidad de contaminarse las manos con el entorno de la cama, multiplicada por el nivel (0–1). */
    environmentToHands: number;
    /** Probabilidad diaria de colonización desde el entorno, multiplicada por el nivel (0–1). */
    environmentToPatientPerDay: number;
    /** Aumento diario del nivel de contaminación de la superficie por un paciente colonizado. */
    sheddingPerDay: number;
    surfaceHalfLifeDays: number;
    /** Probabilidad diaria de que un paciente colonizado contamine el desagüe del lavabo de su habitación. */
    sinkSeedingPerDay: number;
    /** Probabilidad diaria de colonización desde el desagüe, multiplicada por su nivel (0–1). */
    sinkToPatientPerDay: number;
    sinkHalfLifeDays: number;
  };
  /** Fracción de microorganismos eliminada de las manos. */
  handHygieneEfficacy: { alcoholRub: number; soapAndWater: number };
  /** Reducción de la transmisión por contacto con guantes y bata. */
  ppeEfficacy: number;
  /** Fracción de contaminación eliminada de las superficies. */
  cleaningEfficacy: { routine: number; reinforced: number; terminal: number; uv: number };
  progression: {
    /** Riesgo diario basal de pasar de colonizado a infectado. */
    infectionPerDay: number;
    relativeRisk: {
      cvc: number;
      mv: number;
      urinary: number;
      broadAbx: number;
      surgical: number;
      severity: readonly [number, number, number];
    };
    attributableMortality: number;
    extraLos: LosDef;
    /** Probabilidad diaria de perder la colonización espontáneamente. */
    clearancePerDay: number;
  };
  lab: LabDef;
}

/** Intervalo uniforme en horas. */
export interface HoursRange {
  min: number;
  max: number;
}

export interface LabDef {
  clinical: {
    /** Probabilidad de que una infección clínica lleve a pedir un cultivo. */
    requestProbOnInfection: number;
    /** Tiempo entre el inicio de la infección y la toma de la muestra. */
    collectionDelay: HoursRange;
    turnaround: HoursRange;
    /** Sensibilidad del cultivo clínico en un paciente infectado. */
    sensitivity: number;
    /** Cultivos clínicos por otros motivos (fiebre, control...), por paciente y día. */
    backgroundPerPatientDay: number;
    /** Sensibilidad de esos cultivos para detectar a un paciente solo colonizado. */
    backgroundSensitivityColonized: number;
  };
  screening: {
    site: 'rectal' | 'nasal';
    turnaround: HoursRange;
    sensitivity: { colonized: number; infected: number };
    specificity: number;
  };
  typing: {
    turnaround: HoursRange;
  };
}

export type StaffRole = 'nurse' | 'doctor' | 'aux' | 'cleaner';
export type ClinicalRole = Exclude<StaffRole, 'cleaner'>;

export interface ShiftDef {
  startHour: number;
  nurse: number;
  doctor: number;
  aux: number;
  cleaner: number;
}

export interface StaffingDef {
  /** Turnos en orden cronológico; cada uno dura hasta el inicio del siguiente. */
  shifts: readonly ShiftDef[];
  /** Contactos por paciente y hora, por estamento. */
  contactsPerPatientHour: Record<ClinicalRole, number>;
  nightHours: readonly [number, number];
  nightFactor: number;
  doctorRoundHours: readonly [number, number];
  doctorRoundFactor: number;
  severityFactor: readonly [number, number, number];
  mechanicalVentilationFactor: number;
  /** Cumplimiento basal de higiene de manos antes (momentos 1–2) y después (3–5) del contacto. */
  compliance: { before: Record<ClinicalRole, number>; after: Record<ClinicalRole, number> };
  /** Cumplimiento basal de guantes y bata en pacientes con precauciones de contacto. */
  ppeCompliance: number;
  /** Pacientes por enfermera a partir de los cuales cae el cumplimiento. */
  workloadReference: number;
  /** Caída relativa del cumplimiento por cada paciente extra por enfermera. */
  workloadPenalty: number;
  /** Caída relativa máxima del cumplimiento con fatiga 100. */
  fatiguePenalty: number;
  routineCleaningHour: number;
  /** Probabilidad de que la limpieza terminal tras el alta se haga correctamente. */
  terminalCleaningCompliance: number;
}

/** Indicador sobre el que se calculan SIR, funnel plot y alertas. */
export type SurveillanceMetric = 'acquisition' | 'infection';

export type AlertRule =
  | {
      method: 'threshold';
      metric: SurveillanceMetric;
      /** Alerta si P(X ≥ observados | basal) < alpha. */
      alpha: number;
      /** Mínimo de casos en la semana para alertar. */
      minCases: number;
    }
  | {
      method: 'cusum';
      metric: SurveillanceMetric;
      /** Cambio a detectar: μ1 = shiftRatio · μ0. */
      shiftRatio: number;
      /** Umbral de decisión. */
      h: number;
    };

export interface SurveillanceDef {
  /** Horas desde el ingreso a partir de las cuales un caso se considera adquirido en la unidad. */
  acquiredAfterHours: number;
  /** Tasas de referencia por 1.000 pacientes-día (esperados del SIR y basal de las alertas). */
  referenceRates: Record<SurveillanceMetric, number>;
  referenceHospitals: {
    count: number;
    /** Pacientes-día de cada hospital de referencia en el periodo comparado. */
    patientDays: { min: number; max: number };
    /** Forma de la gamma de la heterogeneidad entre hospitales (más alta = menos dispersión). */
    overdispersionShape: number;
  };
  defaultAlertRule: AlertRule;
}

export interface ScenarioDef {
  id: string;
  durationDays: number;
  map: MapDef;
  services: readonly ServiceDef[];
  pathogens: readonly PathogenDef[];
  staffing: StaffingDef;
  surveillance: SurveillanceDef;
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
  /** Tick en que se colonizó (se conserva aunque luego se infecte). */
  colonizedTick: number | null;
  infectedTick: number | null;
  site: InfectionSite | null;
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
  /** Fallecimiento atribuible a una infección adquirida (para la puntuación). */
  attributableDeath: boolean;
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

export interface Staff {
  id: StaffId;
  role: StaffRole;
  /** Índice del turno en StaffingDef.shifts. */
  shift: number;
  onDuty: boolean;
  /** Cepa que llevan las manos por microorganismo (null = limpias). */
  hands: Record<PathogenId, string | null>;
  /** Camas asignadas (enfermería). */
  assignedBeds: BedId[];
}

export interface Contamination {
  /** Nivel de contaminación entre 0 y 1. */
  level: number;
  strainId: string | null;
}

export interface EnvironmentState {
  surfaces: Record<BedId, Record<PathogenId, Contamination>>;
  sinks: Record<RoomId, Record<PathogenId, Contamination>>;
}

/** Modificadores que cambian las acciones del jugador y los medidores (H5). */
export interface Modifiers {
  /** Suma absoluta al cumplimiento de higiene de manos (campañas, auditorías). */
  hygieneBoost: number;
  /** Suma absoluta al cumplimiento de guantes y bata. */
  ppeBoost: number;
  cleaning: 'routine' | 'reinforced';
  /** Fatiga del personal (0–100). */
  fatigue: number;
}

/** Resumen de un paciente que ya ha salido de la unidad (para el debrief y las estadísticas). */
export interface DepartedPatient {
  id: PatientId;
  arrivalIndex: number;
  bedId: BedId;
  admittedTick: number;
  leftTick: number;
  outcome: 'discharge' | 'death';
  attributableDeath: boolean;
  carriage: Record<PathogenId, PathogenStatus>;
}

// ─── Laboratorio y estado conocido ────────────────────────────────────────────

export type SampleKind = 'clinical' | 'screening';
export type SampleReason = 'infection' | 'background' | 'admission' | 'weekly' | 'point' | 'manual';

/** Petición de muestra pendiente de tomar. */
export interface LabOrder {
  patientId: PatientId;
  kind: SampleKind;
  reason: SampleReason;
  dueTick: number;
  site: InfectionSite | 'rectal' | 'nasal';
}

/** Muestra tomada y en proceso. Los campos de resultado ya están decididos (verdad) pero no se ven. */
export interface LabSample {
  id: string;
  patientId: PatientId;
  bedId: BedId;
  kind: SampleKind;
  reason: SampleReason;
  site: InfectionSite | 'rectal' | 'nasal';
  takenTick: number;
  resultTick: number;
  /** Resultado por microorganismo: cepa aislada (o "fp" si es un falso positivo), null si negativo. */
  outcome: Record<PathogenId, string | null>;
}

/** Resultado entregado: esto sí lo ve el jugador (salvo la cepa, que solo revela el tipado). */
export interface LabResult {
  sampleId: string;
  patientId: PatientId;
  bedId: BedId;
  kind: SampleKind;
  reason: SampleReason;
  site: InfectionSite | 'rectal' | 'nasal';
  takenTick: number;
  resultTick: number;
  pathogen: PathogenId;
  positive: boolean;
  /** Id del aislado (para pedir tipado) si es positivo. */
  isolateId: string | null;
}

export interface Isolate {
  id: string;
  pathogen: PathogenId;
  patientId: PatientId;
  takenTick: number;
  /** Verdad: cepa real (null si es un falso positivo). Nunca va a la vista. */
  strainId: string | null;
}

export interface TypingRequest {
  id: string;
  isolateIds: string[];
  requestedTick: number;
  resultTick: number;
}

export interface TypingResult {
  id: string;
  isolateIds: string[];
  requestedTick: number;
  resultTick: number;
  /** Etiqueta de clon por aislado: mismos clones comparten etiqueta ("A", "B"...). */
  clusters: Record<string, string>;
}

/** Lo que el equipo de PCI sabe de un paciente para un microorganismo. */
export type KnownCarriage = 'unknown' | 'negative' | 'colonized' | 'infected';

export interface KnownPatient {
  admittedTick: number;
  status: Record<PathogenId, KnownCarriage>;
  /** Último tick con resultado de laboratorio, por microorganismo. */
  lastResultTick: Record<PathogenId, number | null>;
}

export interface LabState {
  orders: LabOrder[];
  samples: LabSample[];
  results: LabResult[];
  isolates: Record<string, Isolate>;
  typingPending: TypingRequest[];
  typingResults: TypingResult[];
  screening: { onAdmission: boolean; weekly: boolean };
  /** Estado conocido de todos los pacientes que han pasado por la unidad (incluidos los que se fueron). */
  known: Record<PatientId, KnownPatient>;
  nextSampleId: number;
  nextTypingId: number;
}

export type Action =
  | { type: 'setAdmissionsOpen'; open: boolean }
  | { type: 'setAdmissionScreening'; enabled: boolean }
  | { type: 'setWeeklyScreening'; enabled: boolean }
  /** Búsqueda activa puntual: cribado de todos los pacientes presentes. */
  | { type: 'pointPrevalenceScreening' }
  | { type: 'screenPatient'; patientId: PatientId }
  | { type: 'requestTyping'; isolateIds: string[] }
  | { type: 'setAlertRule'; rule: AlertRule };

// ─── Vigilancia ───────────────────────────────────────────────────────────────

/** Hospital de referencia sintético (no identificable) para el funnel plot. */
export interface ReferenceHospital {
  id: string;
  patientDays: number;
  observed: Record<SurveillanceMetric, number>;
}

export interface Alert {
  id: string;
  tick: number;
  week: number;
  metric: SurveillanceMetric;
  method: AlertRule['method'];
  observed: number;
  expected: number;
  /** p-valor (umbral) o valor del CUSUM. */
  statistic: number;
}

export interface SurveillanceState {
  /** Pacientes-tick acumulados por semana (índice = semana). */
  weeklyPatientTicks: number[];
  referenceHospitals: ReferenceHospital[];
  alertRule: AlertRule;
  cusum: number;
  alerts: Alert[];
  nextAlertId: number;
}

export interface LoggedAction {
  tick: number;
  action: Action;
}

export type SimEvent =
  | { type: 'admission'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'diverted'; tick: number; arrivalIndex: number; reason: 'closed' | 'full' }
  | { type: 'discharge'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'death'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'action'; tick: number; action: Action }
  | { type: 'shiftChange'; tick: number; shift: number }
  | { type: 'contact'; tick: number; staffId: StaffId; bedId: BedId; order: number }
  | { type: 'handHygiene'; tick: number; staffId: StaffId; bedId: BedId; moment: 'before' | 'after' }
  | { type: 'cleaning'; tick: number; bedId: BedId; kind: 'routine' | 'terminal' }
  | { type: 'sampleTaken'; tick: number; sampleId: string; patientId: PatientId; kind: SampleKind }
  | { type: 'labResult'; tick: number; result: LabResult }
  | { type: 'typingResult'; tick: number; result: TypingResult }
  | { type: 'actionRejected'; tick: number; action: Action; reason: string }
  | { type: 'alert'; tick: number; alert: Alert }
  // Solo verdad (nunca llegan a la vista):
  | {
      type: 'acquisition';
      tick: number;
      patientId: PatientId;
      pathogen: PathogenId;
      route: AcquisitionRoute;
      strainId: string;
    }
  | { type: 'infection'; tick: number; patientId: PatientId; pathogen: PathogenId; site: InfectionSite };

export interface SimStats {
  initialCensus: number;
  arrivals: number;
  admitted: number;
  diverted: number;
  discharged: number;
  died: number;
  attributableDeaths: number;
  /** Suma de camas ocupadas en cada tick: pacientes-día = patientTicks / 24. */
  patientTicks: number;
  /** Colonizaciones por vía (incluye las importadas). */
  acquisitions: Record<AcquisitionRoute, number>;
  infections: number;
  contacts: number;
  /** Oportunidades de higiene de manos y acciones realizadas (antes + después). */
  hygieneOpportunities: number;
  hygieneActions: number;
  samples: { clinical: number; screening: number };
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
  staff: Staff[];
  activeShift: number;
  environment: EnvironmentState;
  modifiers: Modifiers;
  lab: LabState;
  surveillance: SurveillanceState;
  pendingActions: Action[];
  actionLog: LoggedAction[];
  /** Eventos del último tick (la vista filtra los que no son observables). */
  events: SimEvent[];
  stats: SimStats;
}
