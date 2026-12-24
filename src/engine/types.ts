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

export type RoomKind = 'single' | 'bay' | 'support' | 'operating' | 'corridor';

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
  /**
   * Aire de la habitación: `protected`, ambiente protegido (presión positiva y filtro HEPA, para el paciente
   * inmunodeprimido); `negative`, presión negativa (para lo que se transmite por el aire). Sin esto, el aire
   * de la habitación es el de la planta.
   */
  air?: 'protected' | 'negative';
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
  /** Fracción de pacientes inmunodeprimidos (neutropenia, trasplante): más riesgo frente al aire y al agua. */
  immunosuppressedProb?: number;
}

/** De dónde sale una muestra de cribado. */
export type SampleSite = 'rectal' | 'nasal' | 'blood' | 'urine';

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
    /** Multiplicador de la susceptibilidad con antibiótico de amplio espectro (presión selectiva). */
    broadAbxSusceptibility: number;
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
    /** Tope del producto de riesgos relativos: los factores no se multiplican sin límite. */
    maxRelativeRisk: number;
    /** Probabilidad diaria de perder la colonización espontáneamente. */
    clearancePerDay: number;
  };
  /** Descolonización dirigida: probabilidad de éxito por tratamiento y retraso hasta el efecto. */
  decolonization: { successProb: number; delayDays: number };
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
    /** Dónde se toma la muestra del cribado (la sangre y la orina son de los microorganismos del edificio). */
    site: SampleSite;
    turnaround: HoursRange;
    sensitivity: { colonized: number; infected: number };
    specificity: number;
    /** Cribado por PCR: más rápido y más caro; se procesa también en fin de semana y sin cupo. */
    pcr: {
      turnaround: HoursRange;
      sensitivity: { colonized: number; infected: number };
      specificity: number;
    };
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
  /** Limpieza terminal (tras el alta): qué parte de lo que se toca alrededor de la cama se limpia de verdad. */
  terminalCleaning: {
    /** Sin que nadie lo compruebe. */
    baseline: number;
    /** Con comprobaciones repetidas cuyo resultado ve el equipo de limpieza. */
    withFeedback: number;
  };
  /** Rasgos de las personas de la plantilla, fatiga individual y efecto Hawthorne. */
  people: PeopleDef;
}

/** Cómo son las personas: no todas cumplen igual, se cansan distinto ni se cambian los guantes. */
export interface PeopleDef {
  /** Nombres sintéticos (sin apellidos completos: nadie identificable). */
  names: readonly string[];
  /** Desviación máxima (±, suma absoluta) del cumplimiento de cada persona respecto a su estamento. */
  hygieneSpread: number;
  /** Fracción del personal que no se cambia los guantes entre pacientes con precauciones. */
  gloveReuseFraction: number;
  fatigue: {
    /** Puntos de fatiga por hora de turno con la plantilla prevista (se multiplica por la sobrecarga). */
    perHourOnDuty: number;
    /** Puntos que se recuperan por hora fuera de turno. */
    recoveryPerHourOff: number;
    /** Variación (± relativa) de lo que se cansa cada persona. */
    proneSpread: number;
    /** Fatiga a partir de la cual el resto del equipo lo nota (visible para el jugador). */
    visibleAbove: number;
  };
  hawthorne: {
    /** Fracción de los contactos que ve el auditor mientras la auditoría está activa. */
    observedShare: number;
    /** Suma al cumplimiento cuando la persona sabe que la observan. */
    boost: number;
  };
}

/** Lo que se toca a menudo alrededor de una cama y hay que limpiar al alta. */
export type CleaningPoint =
  'rail' | 'table' | 'locker' | 'call' | 'phone' | 'switch' | 'door' | 'tap' | 'pole' | 'chair';

export type SwabSite = 'bed' | 'sink';

/** Herramientas a pie de cama del equipo de PCI (comunes a todas las plantas). */
export interface BedsideDef {
  cleaning: {
    /** Fracción de las veces que se limpia cada punto, sin comprobación. Fija el patrón, no la media. */
    points: Record<CleaningPoint, number>;
    /** Horas tras la limpieza terminal en las que las marcas aún se pueden mirar con la linterna. */
    checkWindowHours: number;
    /** Parte de la mejora posible que deja cada comprobación enseñada al equipo de limpieza. */
    gainPerCheck: number;
    /** Días en que se pierde la mitad de lo ganado si nadie vuelve a mirar. */
    halfLifeDays: number;
  };
  /** Acompañar a una persona del turno y comentarle en el momento lo que se ha visto. */
  coaching: {
    /** Suma máxima al cumplimiento de esa persona, con sesiones repetidas. */
    boost: number;
    /** Parte de esa mejora que deja cada sesión. */
    gainPerSession: number;
    halfLifeDays: number;
    /** La sesión acaba con estos contactos vistos, o al cabo de estas horas. */
    contacts: number;
    maxHours: number;
    /** En una hora de mucho movimiento, los que da tiempo a mirar: después se le deja trabajar. */
    maxContacts: number;
    /** Moral que suma felicitar a quien lo ha hecho todo bien. */
    praiseMorale: number;
  };
  /** Hisopo de superficies o del desagüe: cultivo del entorno. */
  swab: {
    turnaround: HoursRange;
    /** Probabilidad de detectarlo con el entorno muy contaminado. */
    sensitivity: number;
    /** Nivel de contaminación (0–1) a partir del cual la sensibilidad es la máxima. */
    fullAt: number;
  };
  costs: { checkCleaning: Cost; coachStaff: Cost; inspectLine: Cost; swab: Cost };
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
  /** Días que un frotis negativo se da por bueno; después el paciente vuelve a «sin cribar». */
  negativeValidDays: number;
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

// ─── Palancas, medidores, eventos y puntuación (H5) ──────────────────────────

export interface Cost {
  euros: number;
  hours: number;
}

/** Costes de las acciones. Son parámetros de diseño de juego (no epidemiológicos). */
export interface EconomyDef {
  /** € que llegan al inicio de cada mes de juego (28 días). */
  monthlyBudget: number;
  /** Horas del equipo de PCI disponibles cada semana. */
  weeklyPciHours: number;
  costs: {
    hygieneCampaign: Cost;
    auditPerWeek: Cost;
    contactPrecautionsPerPatientDay: Cost;
    isolationPerPatientDay: Cost;
    movePatient: Cost;
    cohortPerDay: Cost;
    screeningSample: Cost;
    /** Frotis de cribado por PCR (en lugar del cultivo). */
    screeningPcrSample: Cost;
    pointPrevalence: Cost;
    reinforcedCleaningPerDay: Cost;
    terminalCleaning: Cost;
    uvDisinfection: Cost;
    drainDisinfection: Cost;
    stewardshipPerWeek: Cost;
    soapWaterPerWeek: Cost;
    followUpPerWeek: Cost;
    bundlePerWeek: Cost;
    typingPerIsolate: Cost;
    investigation: Cost;
    investigationPerWeek: Cost;
    communication: Cost;
    decolonization: Cost;
    /** Escalar los cuidados de un paciente que empeora (cultivos, antibiótico, valoración médica). */
    escalateCare: Cost;
    /** Limpieza profunda de un quirófano (queda fuera de servicio varias horas). */
    orDeepClean: Cost;
    /** Sobrecoste por intervención de la limpieza minuciosa entre casos. */
    orThoroughTurnoverPerCase: Cost;
    /** Retirar un lote de esterilización y revisar a los pacientes expuestos. */
    sterilizationRecall: Cost;
    /** Horas semanales de PCI que consume leer y gestionar el cribado semanal (frotis, resultados, seguimiento). */
    weeklyScreeningReviewPerWeek: Cost;
    /** Ídem para el cribado al ingreso. */
    admissionScreeningReviewPerWeek: Cost;
    /** Horas semanales de supervisión de la limpieza reforzada (sin ellas, el personal de limpieza la relaja). */
    reinforcedCleaningReviewPerWeek: Cost;
  };
}

export type BundleId = 'cvc' | 'urinary' | 'mv' | 'ssi';

/** Efecto de las intervenciones sobre el modelo. */
export interface InterventionsDef {
  campaign: {
    /** Suma al cumplimiento de higiene de manos en el pico. */
    boost: number;
    delayDays: number;
    halfLifeDays: number;
    /** Una campaña repetida dentro de esta ventana rinde menos ("fatiga de campañas"). */
    repeatWindowDays: number;
    repeatFactor: number;
    /**
     * Una campaña sirve más si el personal ve los datos que la justifican (casos adquiridos conocidos o una
     * alerta reciente) y menos si llega «porque sí». Multiplica la fuerza de la campaña.
     */
    withEvidenceFactor: number;
    withoutEvidenceFactor: number;
  };
  audit: { boost: number; rampDays: number; halfLifeAfterStopDays: number };
  /** Suma al cumplimiento al atender a un paciente aislado en habitación individual. */
  isolationHygieneBoost: number;
  /** Efecto de la atención que genera una investigación de brote abierta. */
  investigationBoost: number;
  stewardship: { delayDays: number; deescalationPerDay: number };
  bundles: Record<BundleId, { delayDays: number; riskReduction: number; removalMultiplier: number }>;
  /** Fracción del nivel del desagüe eliminada por una desinfección (la biopelícula vuelve). */
  drainDisinfectionEfficacy: number;
  /** Caída del cumplimiento mientras falta solución hidroalcohólica (solo agua y jabón). */
  stockoutCompliancePenalty: number;
}

export interface MetersDef {
  initial: { trust: number; morale: number; reputation: number };
  morale: {
    baseline: number;
    /** Fracción de la distancia a la basal que se recupera cada día. */
    recoveryPerDay: number;
    perPrecautionPatientDay: number;
    cohortPerDay: number;
    auditPerDay: number;
    stewardshipPerDay: number;
    campaignRepeat: number;
    /** Por cada paciente por enfermera por encima de la referencia, al día. */
    workloadPerDay: number;
  };
  trust: {
    /** Pérdida de confianza por cada 1.000 € gastados. */
    perThousandEuros: number;
    closedAdmissionsPerDay: number;
    blockedBedPerDay: number;
    negativeBudgetPerDay: number;
    /** Ganancia semanal si la semana cierra sin alerta y con cribado suficiente para creérselo. */
    quietWeek: number;
    /** Fracción mínima de ingresados con un frotis vigente para que una semana tranquila cuente. */
    quietCoverage: number;
    /** Una alerta estudiada en la semana siguiente suma; una ignorada resta. */
    alertHandled: number;
    alertIgnored: number;
    /** Por cada infección adquirida conocida y por cada muerte de un paciente con infección conocida. */
    perKnownInfection: number;
    perKnownInfectedDeath: number;
  };
  /** Probabilidad diaria de filtración a la prensa por infección real reciente y por muerte atribuible reciente. */
  leak: { perRecentInfection: number; perRecentDeath: number; windowDays: number };
  /**
   * Memoria de Dirección: lo que has hecho antes cambia cómo te tratan.
   * Cerrar ingresos sin que los datos lo justifiquen cuesta confianza, y cada cierre previo hace más caro el siguiente.
   */
  memory: {
    /** Confianza que se pierde al cerrar ingresos sin casos conocidos que lo justifiquen. */
    unjustifiedClosureTrust: number;
    /** Cada cierre anterior multiplica en esta fracción la pérdida diaria de confianza por tener ingresos cerrados. */
    repeatClosureFactor: number;
    /** Probabilidad diaria extra de filtración a la prensa por cada cierre anterior, mientras sigan cerrados. */
    leakPerClosure: number;
  };
}

export type EventId =
  | 'kpcTransfer'
  | 'mrsaTransfer'
  | 'cdiffTransfer'
  | 'abxPressure'
  | 'externalAudit'
  | 'fluWave'
  | 'rubStockout'
  | 'journalist'
  | 'newResident'
  | 'surgicalPressure'
  | 'prevalenceSurvey'
  | 'erBedRequest'
  | 'familyInfo'
  | 'dischargePressure'
  | 'staffShortage'
  | 'proaRound'
  | 'microbiologyCall'
  | 'infectionCommittee'
  | 'skepticalChief'
  | 'labOutage'
  | 'redLine'
  | 'feverCase'
  | 'echoRequest'
  | 'weeklyMeeting'
  | 'residentChampion'
  | 'residentCopied'
  | 'residentHurt'
  | 'residenceCall'
  | 'chiefAlly'
  | 'chiefSpreads'
  /** El edificio: la obra de fuera, el agua caliente y el paciente que llega tosiendo. */
  | 'buildingWorks'
  | 'waterSample'
  | 'airborneCase';

export type EventTrigger =
  /** Ocurre una vez, en un día sorteado dentro de la ventana. */
  | { kind: 'scripted'; fromDay: number; toDay: number }
  /** Puede ocurrir cada día de la ventana con esa probabilidad (como máximo `maxTimes`). */
  | { kind: 'random'; fromDay: number; toDay: number; perDay: number; maxTimes: number }
  /** Lo dispara el motor (p. ej. la filtración a la prensa). */
  | { kind: 'conditional'; fromDay: number; toDay: number; maxTimes: number }
  /** Cada lunes dentro de la ventana. */
  | { kind: 'weekly'; fromDay: number; toDay: number }
  /** Continuación (una vez): `afterDays` días después de que otro aviso se resolviera con esa opción. */
  | { kind: 'followUp'; after: EventId; option: string; afterDays: number; fromDay: number; toDay: number };

export interface ScenarioEventDef {
  id: EventId;
  trigger: EventTrigger;
}

export interface ScoringDef {
  base: number;
  perAvoidedAcquisition: number;
  perAvoidedInfection: number;
  perAttributableDeath: number;
  perThousandEuros: number;
  perLostBedDay: number;
  /** Puntos que se pierden por cada día entre la entrada del brote y su primer resultado positivo. */
  perDetectionDay: number;
  /** Tope de días que cuentan (un brote que nadie detecta cuenta como el tope). */
  detectionCapDays: number;
  perTrustPoint: number;
  perMoralePoint: number;
}

export type ObjectiveDef =
  /** Colonizaciones adquiridas reales ≤ maxRatio × las del contrafactual (o ≤ minAbsolute). */
  | { id: 'controlTransmission'; maxRatio: number; minAbsolute: number }
  /** Primer caso del brote detectado en los días siguientes a la entrada de la cepa en la unidad. */
  | { id: 'earlyDetection'; withinDays: number }
  /** Sin cerrar ingresos en toda la partida. */
  | { id: 'noClosure' }
  /**
   * Cuidar sin paralizar el hospital: como mucho `maxLostBedDays` días-cama perdidos, la moral final
   * ≥ `minMorale` y como mucho `maxClosedDays` días con ingresos cerrados. Choca a propósito con el control
   * de la transmisión: la respuesta más contundente es la que más cuesta en camas y en personal.
   */
  | { id: 'sustainableCare'; maxLostBedDays: number; minMorale: number; maxClosedDays: number }
  /** Vías: como mucho `maxBacteremias` bacteriemias por catéter y `maxDeaths` muertes por ellas. */
  | { id: 'safeLines'; maxBacteremias: number; maxDeaths: number };

/** El aire del edificio: la obra de fuera, las esporas y lo que las para. */
export interface AirDef {
  /** Microorganismo que se adquiere por el aire (Aspergillus). */
  pathogen: PathogenId;
  /** Días de obra con movimiento de tierras. */
  works: { fromDay: number; toDay: number };
  /** Nivel de esporas (0–1) sin obra y con obra. */
  baseline: number;
  worksLevel: number;
  /** Semivida del recambio de aire: lo que tarda el nivel en acercarse a su objetivo. */
  halfLifeHours: number;
  /** Riesgo diario de adquisición de un paciente no protegido con el nivel de esporas a 1. */
  riskPerDay: number;
  /** Fracción del riesgo que queda con cada defensa. */
  protection: {
    /** Habitación con ambiente protegido. */
    protectedRoom: number;
    /** Filtros HEPA nuevos en la climatización de la planta (multiplica a la anterior). */
    hepaUpgrade: number;
    /** Obra sellada: cuánto del exceso de esporas de la obra se queda fuera. */
    sealedWorks: number;
  };
  /** Riesgo relativo del paciente inmunodeprimido. */
  immunosuppressedRisk: number;
  sealCost: Cost;
  hepaCost: Cost;
}

/** El agua del edificio: la red de agua caliente y la Legionella. */
export interface WaterDef {
  pathogen: PathogenId;
  /** Nivel de Legionella al empezar la partida (0–1). */
  start: number;
  /** Lo que sube al día si nadie mueve la red. */
  growthPerDay: number;
  /** Horas que la purga mantiene la red limpia antes de que vuelva a subir. */
  flushHours: number;
  /** Lo que queda del nivel después de purgar. */
  flushEffect: number;
  /** Riesgo diario de adquisición con el nivel a 1. */
  riskPerDay: number;
  immunosuppressedRisk: number;
  flushCost: Cost;
}

/** Estado del edificio durante la partida (verdad; la vista solo recibe lo medido). */
/** Lo que pasa en la puerta y en el sótano. */
export interface FrontDoorState {
  /** Personas esperando en urgencias ahora mismo. */
  waiting: number;
  /** De ellas, las que ya tienen ingreso decidido y esperan cama. */
  boarding: number;
  /** Horas que lleva saturada en toda la partida y el máximo de la cola. */
  crowdedHours: number;
  peakWaiting: number;
  doorScreening: boolean;
  /** Pruebas rápidas hechas en la puerta y las que salieron positivas. */
  doorTests: number;
  doorPositives: number;
  /** Pacientes que llegaron colonizados tras esperar en el pasillo. */
  corridorCases: number;
  imaging: {
    order: 'asRequested' | 'carriersLast';
    clean: boolean;
    /** Estudios hechos y los que se hicieron con la mesa contaminada. */
    studies: number;
    onDirty: number;
    /** La mesa está contaminada ahora mismo (verdad: no sale en la vista). */
    dirty: boolean;
    cases: number;
  };
}

export interface BuildingState {
  /** Esporas en el aire de la planta (0–1). */
  spores: number;
  sealed: boolean;
  hepa: boolean;
  /** Legionella en la red de agua caliente (0–1). */
  legionella: number;
  lastFlushTick: number | null;
  /** Purgas hechas en toda la partida. */
  flushes: number;
  airCases: number;
  waterCases: number;
  /** Días-paciente en ambiente protegido y días-paciente de inmunodeprimido fuera de él. */
  protectedDays: number;
  exposedDays: number;
  /** Última muestra del agua: lo único que el jugador llega a saber del nivel real. */
  measured: { tick: number; level: number } | null;
  /** Máximos reales alcanzados (solo para el informe final). */
  peakSpores: number;
  peakLegionella: number;
}

export interface ScenarioDef {
  id: string;
  durationDays: number;
  map: MapDef;
  services: readonly ServiceDef[];
  pathogens: readonly PathogenDef[];
  staffing: StaffingDef;
  surveillance: SurveillanceDef;
  economy: EconomyDef;
  interventions: InterventionsDef;
  meters: MetersDef;
  events: readonly ScenarioEventDef[];
  scoring: ScoringDef;
  objectives: readonly ObjectiveDef[];
  /** Perfil del paciente del traslado guionizado (un paciente complejo que viene de otra UCI). */
  transferPatient: {
    severity: 1 | 2 | 3;
    devices: { cvc: boolean; urinary: boolean; mv: boolean };
    broadAbx: boolean;
    minStayDays: number;
    /** Si se rechaza: probabilidad de que la cepa llegue igualmente, sin aviso, días después. */
    refusedReturnProb: number;
    refusedReturnDays: { min: number; max: number };
  };
  /** Fracción de camas ocupadas al empezar. */
  initialOccupancy: number;
  /** Infecciones que aparecen después del alta (p. ej. de sitio quirúrgico). Opcional. */
  postDischarge?: PostDischargeDef;
  /** Deterioro clínico previo a la muerte y escalada de cuidados. */
  deterioration: DeteriorationDef;
  /** Quirófanos: solo en los escenarios con cirugía (habitaciones de tipo `operating`). */
  surgery?: SurgeryDef;
  /** Central de esterilización: el material estéril que necesita el quirófano. Opcional. */
  sterilization?: SterilizationDef;
  /** El aire del edificio (obra y ambiente protegido). Opcional: va con `water`. */
  air?: AirDef;
  /** El agua del edificio (red de agua caliente y Legionella). Opcional: va con `air`. */
  water?: WaterDef;
  /** Urgencias: la cola de la puerta y los pacientes esperando cama. Opcional. */
  emergency?: EmergencyDef;
  /** Radiología: el TC del sótano y el orden de la lista. Opcional: va con `emergency`. */
  radiology?: RadiologyDef;
  /** Cómo trabaja el laboratorio: cupo diario de cultivos y fin de semana. */
  labOps: LabOpsDef;
  /** Notificación obligatoria de un brote a Salud Pública. */
  notification: NotificationDef;
  /** Vías y complicaciones: flebitis, bacteriemia por S. aureus y sus complicaciones. Opcional. */
  lines?: LinesDef;
  /** Herramientas a pie de cama del equipo de control de infecciones. */
  bedside: BedsideDef;
}

export type ScreeningMethod = 'culture' | 'pcr';

export interface LabOpsDef {
  /** Frotis de cribado por cultivo que el laboratorio siembra al día para la planta; el resto espera. */
  cultureCapacityPerDay: number;
  /** El cultivo de cribado no se lee en fin de semana: lo que tocaba sábado o domingo sale el lunes. */
  weekendCultureReading: boolean;
  /** Hora del lunes a la que salen los cultivos retenidos durante el fin de semana. */
  mondayReleaseHour: number;
}

export interface NotificationDef {
  /** Horas desde que hay sospecha de brote (dos casos adquiridos conocidos o una alerta) hasta el plazo. */
  deadlineHours: number;
  /** Lo que cuesta no notificar a tiempo. */
  overdue: { trust: number; reputation: number };
  /** Lo que da notificar dentro de plazo (además del efecto normal de comunicar). */
  onTime: { trust: number };
}

/** Obligación de notificar: se abre una vez por partida. */
export interface NotificationState {
  /** Cuándo se supo que había sospecha de brote (null = aún no). */
  openedTick: number | null;
  dueTick: number | null;
  /** Cuándo se notificó (null = no se ha hecho). */
  notifiedTick: number | null;
  overdue: boolean;
}

/** Causas de muerte de base (no atribuibles a infección) con su peso relativo. */
export type BaselineDeathCause = 'cardiac' | 'respiratory' | 'postoperative' | 'multiOrgan';

export interface DeteriorationDef {
  /** Pesos de la causa de muerte de base. `postoperative` solo cuenta en pacientes quirúrgicos. */
  baselineCauseWeights: Record<BaselineDeathCause, number>;
  /** Horas de antelación con que se ven los signos de deterioro antes de una muerte. */
  warningHours: number;
  /** Probabilidad de que un infectado que sobrevive tenga un susto (empeora y se recupera). */
  scareProb: number;
  /** Horas que dura un susto. */
  scareHours: number;
  /** Probabilidad de rescate al escalar cuidados ante una muerte por infección (con tiempo suficiente). */
  rescueInfection: number;
  /** Ídem para una muerte de base (la escalada casi nunca la evita). */
  rescueBaseline: number;
  /** Horas que el cuerpo permanece en la cama antes de que se lo lleven. */
  bodyRemovalHours: number;
  /** Días de estancia que se añaden a un paciente rescatado. */
  rescuedExtraDays: number;
}

/**
 * Quirófanos y circuito quirúrgico (diseño de juego salvo indicación). La limpieza entre casos usa la eficacia
 * del patógeno: rutinaria (política estándar) o terminal (política minuciosa).
 */
export interface SurgeryDef {
  /** Horario del programa quirúrgico (hora de inicio y de fin de nuevas intervenciones). */
  hours: { from: number; to: number };
  /** Horas mínimas entre el ingreso y la intervención. */
  preOpHours: number;
  /** Duración de la intervención: mediana en horas y sigma del logaritmo. */
  duration: { medianHours: number; sigma: number };
  /** Horas de preparación del quirófano entre casos con cada política de limpieza. */
  turnoverHours: { standard: number; thorough: number };
  /** Horas que el quirófano queda fuera de servicio en una limpieza profunda. */
  deepCleanHours: number;
  /** Contaminación que deja un paciente portador (colonizado o infectado) en el quirófano. */
  shedByCarrier: number;
  /** Probabilidad de contaminar la herida por unidad de contaminación del quirófano. */
  woundSeedingPerLevel: number;
  /** Horas mínimas de estancia posoperatoria. */
  postOpMinHours: number;
}

export interface OperatingRoom {
  roomId: RoomId;
  /** Paciente en quirófano (verdad = visible: está en la mesa). */
  patientId: PatientId | null;
  /** Fin de la intervención en curso o de la limpieza en curso. */
  busyUntilTick: number;
  /** El quirófano está en limpieza (entre casos o profunda). */
  cleaning: boolean;
  contamination: Record<PathogenId, Contamination>;
  cases: number;
  /** Solo verdad: pacientes que se han colonizado por la contaminación de este quirófano. */
  seeded: number;
}

export interface PatientSurgery {
  status: 'pending' | 'inOr' | 'done';
  /** Quirófano de la intervención (cuando status != pending). */
  orId: RoomId | null;
  /** Inicio y fin de la intervención. */
  startTick: number | null;
  endTick: number | null;
  /** Lote de esterilización del que salió la caja de instrumental (trazabilidad). */
  lotId: string | null;
}

// ─── Esterilización ───────────────────────────────────────────────────────────

/** La central de esterilización: cuántas cajas salen al día y cuánto tarda su control biológico. */
/**
 * Urgencias (planta baja): llegadas, boxes y la espera de los que ya tienen el ingreso decidido. La planta
 * solo nota dos cosas: que la cola crece (y la confianza baja) y que quien ha pasado la noche en el pasillo
 * llega con más probabilidad de traer algo puesto.
 */
export interface EmergencyDef {
  /** Boxes de urgencias. */
  boxes: number;
  /** Personas que llegan por la puerta cada día. */
  arrivalsPerDay: number;
  /** Horas que ocupa un box cada persona atendida. */
  hoursPerPatient: number;
  /** De las atendidas, las que acaban ingresando en alguna planta. */
  admitProb: number;
  /** Pacientes esperando a partir de los cuales se considera saturada. */
  crowdedAt: number;
  /** Puntos de confianza que se pierden por cada día entero saturada. */
  trustPerCrowdedDay: number;
  /** Probabilidad de llegar colonizado tras esperar cama con la urgencia saturada. */
  corridorRisk: number;
  /** Coste de la prueba rápida en la puerta, por paciente de riesgo. */
  doorTestCost: Cost;
}

/**
 * Radiología (sótano 1): un TC al que bajan los pacientes de la planta. La mesa se contamina con quien
 * pasa por ella; el orden de la lista y la limpieza entre estudios deciden a quién le llega.
 */
export interface RadiologyDef {
  /** Estudios pedidos desde la planta cada día. */
  studiesPerDay: number;
  /** Probabilidad de que un portador deje la mesa contaminada. */
  carryProb: number;
  /** Probabilidad de que el siguiente paciente adquiera el microorganismo de una mesa contaminada. */
  acquireProb: number;
  /** Probabilidad de que la limpieza de cierre deje la mesa limpia de verdad. */
  dailyCleanProb: number;
  /** Coste de limpiar entre estudios (por estudio). */
  cleanCost: Cost;
}

export interface SterilizationDef {
  /** Autoclaves de la central. */
  autoclaves: number;
  /** Horas a las que cada autoclave arranca un ciclo. */
  loadHours: number[];
  /** Duración del ciclo (carga, esterilización y secado). */
  cycleHours: number;
  /** Horas hasta leer el control biológico del ciclo. */
  indicatorHours: number;
  /** Cajas de instrumental que salen de cada ciclo (una por intervención). */
  setsPerCycle: number;
  /** Probabilidad de que un ciclo no esterilice (control biológico positivo). */
  failureProb: number;
  /** Días que el material envasado se considera estéril en el almacén. */
  shelfLifeDays: number;
  /**
   * Cajas que caben en el almacén de estéril. La central no lanza un ciclo si ya está lleno: por eso
   * el material no se acumula sin fin y una carga perdida se nota al día siguiente.
   */
  storeCapacity: number;
  /** Política inicial de liberación del material. */
  initialRelease: 'wait' | 'early';
  /**
   * Cuánto multiplica el riesgo de contaminar la herida operar con material de un ciclo fallido.
   * Es diseño de juego: con ciclos validados el riesgo real es casi nulo (PMID 37890956).
   */
  failedSetRisk: number;
}

/** Un ciclo de autoclave y las cajas que salieron de él. */
export interface SterilizationLot {
  id: string;
  autoclave: number;
  startedTick: number;
  /** Fin del ciclo: a partir de aquí el material se puede liberar. */
  readyTick: number;
  /** Lectura del control biológico. */
  indicatorTick: number;
  /** Cajas estériles que quedan sin usar. */
  sets: number;
  /** Verdad: el ciclo no esterilizó. Solo se sabe cuando sale el control (`known`). */
  failed: boolean;
  /** Pacientes operados con cajas de este lote (trazabilidad). */
  used: PatientId[];
  /** El control biológico ya se ha leído: el resultado es conocido. */
  known: boolean;
  /** Tick en que el jugador retiró el lote y revisó a los expuestos. */
  recalledTick: number | null;
  /** El material del lote ya no está disponible (retirado o caducado). */
  discarded: boolean;
}

export interface SterilizationState {
  release: 'wait' | 'early';
  lots: SterilizationLot[];
  nextId: number;
  /** Horas de programa quirúrgico perdidas por falta de material estéril. */
  suspended: number;
  /** Última hora en que el programa se quedó parado (para no repetir el aviso cada hora). */
  lastSuspendedTick: number | null;
  /** Cajas de un ciclo fallido que llegaron a usarse (verdad). */
  exposed: number;
  /** Lotes retirados por el jugador. */
  recalls: number;
}

/** Causa real de la muerte (verdad). */
export type DeathCause =
  { kind: BaselineDeathCause } | { kind: 'infection'; site: InfectionSite; pathogen: PathogenId };

/** Empeoramiento clínico visible (constantes, diuresis...). */
export interface Deterioration {
  sinceTick: number;
  /** Verdad: termina en muerte si nadie lo evita. */
  fatal: boolean;
  /** El jugador ha escalado los cuidados. */
  escalated: boolean;
  /** Fin del susto no mortal (null si es mortal). */
  untilTick: number | null;
}

/** Infecciones tras el alta: se producen fuera de la unidad y solo se conocen si alguien las detecta. */
export interface PostDischargeDef {
  /** Días tras el alta durante los que puede aparecer la infección. */
  windowDays: number;
  /** Multiplica el riesgo diario de infección del paciente colonizado una vez en casa. */
  hazardFactor: number;
  /** Detección espontánea (reingreso, consulta): probabilidad y retraso desde el inicio. */
  passive: { prob: number; delayDays: { min: number; max: number } };
  /** Con seguimiento activo tras el alta (llamadas y revisiones). */
  followUp: { prob: number; delayDays: { min: number; max: number } };
}

/** Infección posterior al alta pendiente de aparecer o de detectarse. */
export interface LateCase {
  patientId: PatientId;
  bedId: BedId;
  pathogen: PathogenId;
  strainId: string | null;
  onsetTick: number;
  /** Null hasta que aparece; después, el tick en que se conocerá (o null si pasará inadvertida). */
  detectTick: number | null;
  onset: boolean;
}

// ─── Estado de la simulación ──────────────────────────────────────────────────

/** S: susceptible, C: colonizado, I: infectado, D: descolonizado. */
export type CarriageStatus = 'S' | 'C' | 'I' | 'D';

/** equipment: material móvil compartido entre plantas (ecógrafo, radiología portátil, electrocardiógrafo). */
export type AcquisitionRoute =
  | 'import'
  | 'hands'
  | 'environment'
  | 'sink'
  | 'equipment'
  | 'scripted'
  /** En el pasillo de urgencias, esperando cama (lo trae puesto al llegar a la planta). */
  | 'crowding'
  /** Por el aire del edificio (esporas de la obra). */
  | 'air'
  /** Por el agua de la red (ducha y grifo). */
  | 'water';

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
  /** Inmunodeprimido (neutropenia, trasplante): más riesgo frente al aire y al agua del edificio. */
  immunosuppressed: boolean;
  /** Precauciones de contacto y aislamiento en habitación individual (el aislamiento implica precauciones). */
  precautions: { contact: boolean; isolation: boolean };
  carriage: Record<PathogenId, PathogenStatus>;
  /** Circuito quirúrgico (null en escenarios sin quirófanos o pacientes no quirúrgicos). */
  surgery: PatientSurgery | null;
  /** Causa real de la muerte prevista (null si va a recibir el alta). */
  deathCause: DeathCause | null;
  deterioration: Deterioration | null;
  /** Vías y complicaciones (solo en los escenarios con `lines`). Verdad: la vista no lo recibe tal cual. */
  lines?: PatientLines;
}

export interface Bed {
  id: BedId;
  roomId: RoomId;
  roomKind: RoomKind;
  /** Aire de la habitación de la cama: ambiente protegido, presión negativa o el de la planta. */
  roomAir?: 'protected' | 'negative';
  /** Cama de una sala abierta de 3 o más camas: la que se reserva cuando se activa la cohorte. */
  cohortArea: boolean;
  x: number;
  y: number;
  open: boolean;
  patientId: PatientId | null;
  /** Cuerpo en la cama hasta que lo retira el personal (la cama no se puede ocupar). */
  hold: { untilTick: number; patientId: PatientId } | null;
}

export interface Staff {
  id: StaffId;
  /** Nombre sintético para la interfaz. */
  name: string;
  role: StaffRole;
  /** Rasgos fijos de la persona. */
  traits: { hygiene: number; fatigueProne: number; gloveReuse: boolean };
  /** Fatiga acumulada (0–100): sube con turnos con poca gente y baja al descansar. */
  fatigue: number;
  /** Índice del turno en StaffingDef.shifts. */
  shift: number;
  onDuty: boolean;
  /** Cepa que llevan las manos por microorganismo (null = limpias). */
  hands: Record<PathogenId, string | null>;
  /** Camas asignadas (enfermería). */
  assignedBeds: BedId[];
  /** Personal dedicado a la cohorte (solo atiende a pacientes de la cohorte). */
  cohort: boolean;
  /** De qué paciente viene lo que llevan las manos (verdad: solo para reconstruir los contagios en el informe). */
  handsFrom: Record<PathogenId, PatientId | null>;
  /** Lo que conserva de las veces que se le ha acompañado (0–1) y cuándo fue la última. */
  coached: { level: number; tick: number } | null;
}

export interface Contamination {
  /** Nivel de contaminación entre 0 y 1. */
  level: number;
  strainId: string | null;
  /** Último paciente que la dejó aquí (verdad: solo para el informe). */
  from?: PatientId | null;
}

export interface EnvironmentState {
  surfaces: Record<BedId, Record<PathogenId, Contamination>>;
  sinks: Record<RoomId, Record<PathogenId, Contamination>>;
}

/** Modificadores derivados de las palancas, los eventos y los medidores (se recalculan cada hora). */
export interface Modifiers {
  /** Suma absoluta al cumplimiento de higiene de manos (campañas, auditorías). */
  hygieneBoost: number;
  /** Suma por estamento (p. ej. el residente nuevo baja la de medicina). */
  roleHygiene: Record<ClinicalRole, number>;
  /** Suma absoluta al cumplimiento de guantes y bata. */
  ppeBoost: number;
  cleaning: 'routine' | 'reinforced';
  /** Fatiga del personal (0–100) = 100 − moral. */
  fatigue: number;
  /** Hay solución hidroalcohólica (si no, solo agua y jabón). */
  rubAvailable: boolean;
  /** Multiplicadores de riesgo relativo de los dispositivos por los bundles (1 = sin efecto). */
  bundleRisk: Record<BundleId, number>;
  bundleRemoval: Record<'cvc' | 'urinary' | 'mv', number>;
  stewardship: boolean;
}

/** Efecto temporal de un evento. */
export interface TempEffect {
  kind: 'hygiene' | 'roleHygiene' | 'stockout' | 'extraArrivals' | 'morale' | 'broadAbx' | 'labDelay';
  role?: ClinicalRole;
  /** Suma (higiene, moral por día, probabilidad de amplio espectro) o llegadas extra por día. */
  amount: number;
  /** Hora en la que empieza a notarse (si falta, desde que se crea). */
  fromTick?: number;
  untilTick: number;
  source: EventId;
}

export interface Meters {
  /** € disponibles. */
  budget: number;
  /** Horas del equipo de PCI que quedan esta semana. */
  pciHours: number;
  trust: number;
  morale: number;
  reputation: number;
  operativeBeds: number;
}

export interface LeverState {
  /** Ticks de inicio de cada campaña de higiene de manos. */
  campaigns: { tick: number; strength: number }[];
  audit: { active: boolean; since: number | null; stopped: number | null };
  reinforcedCleaning: boolean;
  soapWater: boolean;
  /** Seguimiento activo de los pacientes tras el alta. */
  followUp: boolean;
  cohort: boolean;
  stewardship: { active: boolean; since: number | null };
  bundles: Record<BundleId, { active: boolean; since: number | null }>;
  investigationTick: number | null;
  communications: { management: number | null; publicHealth: number | null };
  notification: NotificationState;
  decolonizations: { patientId: PatientId; pathogen: PathogenId; dueTick: number; treatment: number }[];
  /** Tratamientos recibidos por paciente: cada intento tiene su propio sorteo. */
  decolonizationCount: Record<PatientId, number>;
  everClosed: boolean;
  /** Lo que Dirección recuerda de tus decisiones (solo cuenta tus acciones y lo que sabías al tomarlas). */
  memory: { closures: number; unjustifiedClosures: number };
}

export interface Dialog {
  id: string;
  eventId: EventId;
  openedTick: number;
  /** Si nadie decide antes, se aplica la opción por defecto. */
  expiresTick: number;
  options: string[];
  defaultOption: string;
  /** Datos del evento para el texto del diálogo (cifras, ids...). */
  data: Record<string, number | string>;
  /** Decisión anterior de la que viene este aviso (casos encadenados). */
  follows?: { eventId: EventId; option: string; tick: number };
}

export interface ResolvedDialog extends Dialog {
  option: string;
  resolvedTick: number;
  auto: boolean;
}

export interface DialogState {
  open: Dialog[];
  resolved: ResolvedDialog[];
  /** Veces que ha ocurrido cada evento. */
  count: Partial<Record<EventId, number>>;
  /** Día sorteado de los eventos guionizados. */
  scriptedDay: Partial<Record<EventId, number>>;
  effects: TempEffect[];
  /** Traslados aceptados: llegan a partir de `notBeforeTick` (fijo, decida cuando decida el jugador). */
  pendingTransfers: {
    arrivalIndex: number;
    precautions: boolean;
    sinceTick: number;
    notBeforeTick: number;
    /** Llega sin aviso (la cepa de un traslado que se rechazó): entra como un ingreso cualquiera. */
    unannounced?: boolean;
  }[];
  /** Días de retraso con que la cepa llegaría si se rechaza el traslado (null = no llega). */
  refusedReturnDay: number | null;
  /** Pacientes extra llegados por eventos (gripe, cirugía): numeración propia. */
  extraArrivalCount: number;
  nextId: number;
  /** Penalización de reputación diferida (negar un brote real sale caro cuando se sabe). */
  deferredReputation: { tick: number; amount: number; source: EventId }[];
}

export interface DailyRecord {
  day: number;
  meters: Meters;
  census: number;
  knownPositive: number;
  spent: number;
}

/** Solo verdad: para el debrief. */
export interface TruthDailyRecord {
  day: number;
  colonized: number;
  infected: number;
  cumAcquired: number;
  cumInfections: number;
  cumAttributableDeaths: number;
}

export interface GameOutcome {
  reason: 'completed' | 'fired';
  cause: 'trust' | 'reputation' | null;
  tick: number;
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
  deathCause: DeathCause | null;
  /** Quirófano en que se operó (null si no se operó). */
  orId: RoomId | null;
  /** Vías y bacteriemia (solo en los escenarios con `lines`). */
  lines?: PatientLines;
}

// ─── Laboratorio y estado conocido ────────────────────────────────────────────

export type SampleKind = 'clinical' | 'screening';
export type SampleReason =
  | 'infection'
  | 'background'
  | 'admission'
  | 'weekly'
  | 'point'
  | 'manual'
  | 'survey'
  /** Prueba rápida hecha en la puerta de urgencias, antes de subir a la planta. */
  | 'door';

/** Petición de muestra pendiente de tomar. */
export interface LabOrder {
  patientId: PatientId;
  kind: SampleKind;
  reason: SampleReason;
  dueTick: number;
  site: InfectionSite | SampleSite;
  /** Prueba rápida: va por PCR y sin cola de cultivos, cueste lo que cueste. */
  rapid?: boolean;
}

/** Muestra tomada y en proceso. Los campos de resultado ya están decididos (verdad) pero no se ven. */
export interface LabSample {
  id: string;
  patientId: PatientId;
  bedId: BedId;
  kind: SampleKind;
  reason: SampleReason;
  site: InfectionSite | SampleSite;
  takenTick: number;
  resultTick: number;
  /** Técnica del cribado (null en los cultivos clínicos). */
  method: ScreeningMethod | null;
  /** Por qué sale más tarde de lo normal: cupo del laboratorio o fin de semana (null = a su hora). */
  delay: 'capacity' | 'weekend' | 'outage' | null;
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
  site: InfectionSite | SampleSite;
  takenTick: number;
  resultTick: number;
  pathogen: PathogenId;
  positive: boolean;
  /** Id del aislado (para pedir tipado) si es positivo. */
  isolateId: string | null;
  method: ScreeningMethod | null;
  delay: 'capacity' | 'weekend' | 'outage' | null;
}

/** De dónde salió una muestra del entorno: la superficie de una cama o el desagüe de su habitación. */
export interface SwabPlace {
  bedId: BedId;
  roomId: RoomId;
  site: SwabSite;
}

export interface Isolate {
  id: string;
  pathogen: PathogenId;
  /** Paciente del que viene (vacío si es una muestra del entorno: entonces lleva `place`). */
  patientId: PatientId;
  place?: SwabPlace;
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
  /** Toma del último frotis negativo (mientras sigue vigente). */
  negativeTakenTick: Record<PathogenId, number | null>;
  /** Frotis negativos desde el último positivo: no cambian el estado, pero el equipo los ve. */
  negativesSincePositive: Record<PathogenId, number>;
  /** Alerta en la historia clínica: portador conocido de un ingreso anterior o de otra planta. */
  alert?: PathogenId[];
}

export interface LabState {
  orders: LabOrder[];
  samples: LabSample[];
  results: LabResult[];
  isolates: Record<string, Isolate>;
  typingPending: TypingRequest[];
  typingResults: TypingResult[];
  screening: { onAdmission: boolean; weekly: boolean; method: ScreeningMethod };
  /** Frotis por cultivo sembrados hoy (para el cupo diario del laboratorio). */
  cultureDay: { day: number; count: number };
  /** Estado conocido de todos los pacientes que han pasado por la unidad (incluidos los que se fueron). */
  known: Record<PatientId, KnownPatient>;
  nextSampleId: number;
  nextTypingId: number;
}

/** Los minijuegos que dan algo a la partida (el arcade no da nada). */
export type MinigameId = 'trace' | 'clean' | 'waste';

export type Action =
  | { type: 'setAdmissionsOpen'; open: boolean }
  | { type: 'setAdmissionScreening'; enabled: boolean }
  | { type: 'setScreeningMethod'; method: ScreeningMethod }
  | { type: 'setWeeklyScreening'; enabled: boolean }
  /** Búsqueda activa puntual: cribado de todos los pacientes presentes. */
  | { type: 'pointPrevalenceScreening' }
  | { type: 'screenPatient'; patientId: PatientId }
  | { type: 'requestTyping'; isolateIds: string[] }
  | { type: 'setAlertRule'; rule: AlertRule }
  // Palancas (SPEC §3.7):
  | { type: 'hygieneCampaign' }
  | { type: 'setAudit'; enabled: boolean }
  | { type: 'setContactPrecautions'; patientId: PatientId; enabled: boolean }
  | { type: 'setIsolation'; patientId: PatientId; enabled: boolean }
  | { type: 'movePatient'; patientId: PatientId; bedId: BedId }
  | { type: 'setCohort'; enabled: boolean }
  | { type: 'setReinforcedCleaning'; enabled: boolean }
  | { type: 'terminalClean'; bedId: BedId }
  | { type: 'uvDisinfection'; roomId: RoomId }
  | { type: 'drainDisinfection'; roomId: RoomId }
  | { type: 'setStewardship'; enabled: boolean }
  /** Agua y jabón (no solución hidroalcohólica) en las habitaciones con precauciones de contacto. */
  | { type: 'setSoapWater'; enabled: boolean }
  | { type: 'setFollowUp'; enabled: boolean }
  | { type: 'setBundle'; bundle: BundleId; enabled: boolean }
  | { type: 'startInvestigation' }
  | { type: 'communicate'; to: 'management' | 'publicHealth' }
  | { type: 'decolonize'; patientId: PatientId }
  /** Escalar los cuidados de un paciente que empeora. */
  | { type: 'escalateCare'; patientId: PatientId }
  /** Política de limpieza entre casos en los quirófanos. */
  | { type: 'setOrTurnover'; mode: 'standard' | 'thorough' }
  | { type: 'deepCleanOr'; roomId: RoomId }
  /** Política de liberación del material estéril: esperar el control biológico o liberar antes. */
  | { type: 'setSterilizationRelease'; mode: 'wait' | 'early' }
  /** Retirar un lote con el control positivo y revisar a los pacientes operados con su material. */
  | { type: 'recallLot'; lotId: string }
  /** Sellar la obra de fuera: cierra los huecos y pone barreras, y el aire deja de empeorar. */
  | { type: 'sealWorks' }
  /** Cambiar los filtros de la climatización por HEPA: mejora el ambiente protegido. */
  | { type: 'upgradeFilters' }
  /** Purgar la red de agua caliente y subir la temperatura: la Legionella baja de golpe y vuelve a subir. */
  | { type: 'flushWater' }
  /** Prueba rápida en la puerta de urgencias a los pacientes que vienen de otro centro o residencia. */
  | { type: 'setDoorScreening'; enabled: boolean }
  /** Orden de la lista de radiología: como se pidan, o los portadores conocidos al final. */
  | { type: 'setImagingOrder'; order: 'asRequested' | 'carriersLast' }
  /** Limpiar la mesa del TC entre estudios. */
  | { type: 'setImagingCleaning'; enabled: boolean }
  /**
   * Premio de un minijuego del hospital (una vez por semana de juego, el que sea). Es una acción como
   * cualquier otra: queda en el registro y el contrafactual la repite, así que la partida sigue siendo
   * reproducible con la misma semilla.
   */
  | { type: 'minigameReward'; game: MinigameId }
  // Vías y bacteriemia (solo en los escenarios con `lines`):
  /** Retirar una vía (el foco): la periférica o el catéter central. */
  | { type: 'removeLine'; patientId: PatientId; line: 'pvc' | 'cvc' }
  /** Revisión sistemática de las vías: escala de flebitis, retirada de las que no se usan. */
  | { type: 'setLineCare'; enabled: boolean }
  /** Pedir hemocultivos (con antibiograma al positivizar). */
  | { type: 'bloodCultures'; patientId: PatientId }
  /** Empezar (o cambiar) el tratamiento antibiótico de una bacteriemia. */
  | { type: 'startTherapy'; patientId: PatientId; regimen: TherapyRegimen }
  /** Buscar complicaciones: ecocardiograma transtorácico o transesofágico, o imagen de focos a distancia. */
  | { type: 'orderImaging'; patientId: PatientId; test: ImagingTest }
  // A pie de cama (lo que el equipo comprueba con sus propios ojos):
  /** Mirar con la linterna UV si la última limpieza terminal llegó a todos los puntos marcados. */
  | { type: 'checkCleaning'; bedId: BedId }
  /** Acompañar a una persona del turno y comentarle en el momento cómo se limpia las manos. */
  | { type: 'coachStaff'; staffId: StaffId }
  /** Mirar de cerca una vía periférica: grado de flebitis. */
  | { type: 'inspectLine'; patientId: PatientId }
  /** Pasar un hisopo por la cama o por el desagüe de la habitación (cultivo del entorno). */
  | { type: 'swab'; bedId: BedId; site: SwabSite }
  | { type: 'resolveEvent'; dialogId: string; option: string };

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
  /** Motivo del rechazo, si la acción no se pudo aplicar (sin presupuesto, sin horas...). */
  rejected?: string;
}

export type SimEvent =
  | { type: 'admission'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'diverted'; tick: number; arrivalIndex: number; reason: 'closed' | 'full' }
  | { type: 'discharge'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'death'; tick: number; patientId: PatientId; bedId: BedId; cause: DeathCause }
  /** El cuerpo se retira de la cama. */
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
      /** Pacientes ya operados con material de este lote. */
      exposed: number;
      /** Cajas del lote que se retiran sin usar. */
      discarded: number;
    }
  | { type: 'lotRecalled'; tick: number; lotId: string; traced: number; exposed: number }
  | { type: 'surgerySuspended'; tick: number; roomId: RoomId; patientId: PatientId; reason: 'noSterileSet' }
  /** El edificio: la obra de fuera, lo que se hace con ella y lo que se adquiere por el aire o por el agua. */
  | { type: 'emergencyCrowded'; tick: number; waiting: number }
  | { type: 'imagingAcquisition'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'worksStarted'; tick: number }
  | { type: 'worksSealed'; tick: number }
  | { type: 'filtersUpgraded'; tick: number }
  | { type: 'waterFlushed'; tick: number }
  | { type: 'airAcquisition'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'waterAcquisition'; tick: number; patientId: PatientId; bedId: BedId }
  /** Traslado a otra planta del hospital (sale por el ascensor). */
  | { type: 'transferOut'; tick: number; patientId: PatientId; bedId: BedId; to: string }
  /** Llega de otra planta (traslado) o de casa (reingreso). */
  | {
      type: 'transferIn';
      tick: number;
      patientId: PatientId;
      bedId: BedId;
      from: string;
      kind: 'transfer' | 'readmission';
    }
  /** Baja del personal (gripe): no viene a trabajar hasta `untilTick`. */
  | { type: 'staffAbsent'; tick: number; staffId: StaffId; untilTick: number }
  /** Hay sospecha de brote: corre el plazo para notificar a Salud Pública. */
  | { type: 'notificationRequired'; tick: number; dueTick: number }
  | { type: 'notificationOverdue'; tick: number }
  /** El gel se ha acabado, o ha llegado el pedido. */
  | { type: 'supply'; tick: number; state: 'runout' | 'arrived' }
  | { type: 'action'; tick: number; action: Action }
  /** Solo lo ve el jugador si la enfermería lo nota: signos locales en la vía. */
  | { type: 'phlebitisSeen'; tick: number; patientId: PatientId; bedId: BedId }
  // A pie de cama:
  | { type: 'cleaningChecked'; tick: number; bedId: BedId; missed: CleaningPoint[]; of: number }
  | { type: 'lineInspected'; tick: number; patientId: PatientId; bedId: BedId; grade: 0 | PhlebitisGrade }
  | ({ type: 'handsWatched' } & HandsSession)
  | {
      type: 'swabResult';
      tick: number;
      bedId: BedId;
      roomId: RoomId;
      site: SwabSite;
      /** Lo que ha crecido (vacío = negativo). */
      pathogens: PathogenId[];
    }
  | { type: 'shiftChange'; tick: number; shift: number }
  | { type: 'contact'; tick: number; staffId: StaffId; bedId: BedId; order: number }
  | { type: 'handHygiene'; tick: number; staffId: StaffId; bedId: BedId; moment: 'before' | 'after' }
  | { type: 'cleaning'; tick: number; bedId: BedId; kind: 'routine' | 'terminal' | 'uv' | 'drain' }
  | { type: 'sampleTaken'; tick: number; sampleId: string; patientId: PatientId; kind: SampleKind }
  | { type: 'labResult'; tick: number; result: LabResult }
  | { type: 'typingResult'; tick: number; result: TypingResult }
  | { type: 'actionRejected'; tick: number; action: Action; reason: string }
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
  /** Una palanca continua se suspende por falta de horas o de presupuesto. */
  | { type: 'leverSuspended'; tick: number; lever: string; reason: 'noHours' | 'noBudget' }
  | {
      type: 'meterDelta';
      tick: number;
      meter: 'trust' | 'morale' | 'reputation';
      amount: number;
      source: string;
    }
  | { type: 'gameOver'; tick: number; cause: 'trust' | 'reputation' }
  // Solo verdad (nunca llegan a la vista):
  | {
      type: 'acquisition';
      tick: number;
      patientId: PatientId;
      pathogen: PathogenId;
      route: AcquisitionRoute;
      strainId: string;
    }
  | { type: 'infection'; tick: number; patientId: PatientId; pathogen: PathogenId; site: InfectionSite }
  | { type: 'bacteremiaOnset'; tick: number; patientId: PatientId; source: 'pvc' | 'cvc'; resistant: boolean }
  | { type: 'bacteremiaStage'; tick: number; patientId: PatientId; stage: BacteremiaStage }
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
    };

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
  /** Cepas que se han transmitido en la unidad (y la del traslado guionizado): adquisiciones por cepa. */
  transmittedStrains: Record<string, number>;
  /** Tick en que la primera cepa que luego se transmite (o la del traslado) entra en la unidad. */
  outbreakStartTick: number | null;
  infections: number;
  contacts: number;
  /** Oportunidades de higiene de manos y acciones realizadas (antes + después). */
  hygieneOpportunities: number;
  hygieneActions: number;
  samples: { clinical: number; screening: number };
  /** Camas-tick perdidas: libres pero no disponibles (ingresos cerrados o reservadas a la cohorte). */
  lostBedTicks: number;
  closedTicks: number;
  decolonized: number;
  /** Infecciones que han aparecido después del alta (incluidas en `infections`). */
  lateInfections: number;
  /** Intervenciones terminadas en quirófano. */
  surgeries: number;
  /** Intervenciones que se quedaron sin empezar por falta de material estéril. */
  suspendedSurgeries: number;
  /** Intervenciones hechas con material de un ciclo fallido (verdad). */
  unsterileSets: number;
  /** Premios de minijuegos cobrados. */
  minigames: number;
  /** Veces que el jugador ha escalado cuidados, y pacientes que se han salvado así. */
  escalations: number;
  rescued: number;
  /** Pacientes que se van a otra planta y que llegan de otra planta o de casa (reingresos). */
  transfersOut: number;
  transfersIn: number;
  readmissions: number;
  /** Vías: flebitis, bacteriemias, endocarditis y focos a distancia (verdad). */
  phlebitis: number;
  bacteremias: number;
  endocarditis: number;
  metastatic: number;
}

/** Paciente que espera cama en esta planta: viene de otra planta o reingresa desde casa. */
export interface InboundPatient {
  patient: Patient;
  /** Planta de origen ('home' en los reingresos). */
  from: string;
  kind: 'transfer' | 'readmission';
  /** Microorganismos de los que la historia clínica avisa (portador conocido). */
  alert: PathogenId[];
  /** Si no hay cama antes de este tick, se pierde (se queda en Urgencias o en su planta). */
  untilTick: number;
}

export interface SimState {
  scenarioId: string;
  seed: number;
  tick: number;
  endTick: number;
  status: 'running' | 'ended';
  /** Planta de fondo: sigue viva, pero no mueve los medidores del hospital por su cuenta. */
  background: boolean;
  rng: Record<string, RngState>;
  nextArrivalIndex: number;
  admissionsOpen: boolean;
  beds: Bed[];
  operatingRooms: OperatingRoom[];
  /** Política de limpieza entre casos en quirófano. */
  orTurnover: 'standard' | 'thorough';
  /** Central de esterilización (null en los escenarios sin `sterilization`). */
  sterilization: SterilizationState | null;
  /** Aire y agua del edificio (null en los escenarios sin `air`). */
  building: BuildingState | null;
  /** Urgencias y radiología (null en los escenarios sin `emergency`). */
  frontdoor: FrontDoorState | null;
  /** Semana de juego en que se cobró el último premio de un minijuego (solo uno por semana). */
  minigameWeek: number | null;
  patients: Record<PatientId, Patient>;
  departed: DepartedPatient[];
  lateCases: LateCase[];
  staff: Staff[];
  activeShift: number;
  environment: EnvironmentState;
  modifiers: Modifiers;
  lab: LabState;
  surveillance: SurveillanceState;
  meters: Meters;
  levers: LeverState;
  dialogs: DialogState;
  ledger: { spent: number; hoursUsed: number; byItem: Record<string, number> };
  history: DailyRecord[];
  truthHistory: TruthDailyRecord[];
  outcome: GameOutcome | null;
  pendingActions: Action[];
  actionLog: LoggedAction[];
  /** Eventos del último tick (la vista filtra los que no son observables). */
  events: SimEvent[];
  stats: SimStats;
  /** Pacientes que esperan cama desde otra planta o desde casa (hospital multiplanta). */
  inbound: InboundPatient[];
  /** Personal de baja hasta el tick indicado (gripe entre el personal). */
  absentStaff: Record<StaffId, number>;
  /**
   * Higiene de manos por semana: lo que ve el auditor (con efecto Hawthorne) y lo que pasa de verdad.
   * Solo `observed` es conocido; `real` es verdad y solo aparece en el informe final.
   */
  hygieneWeeks: HygieneWeek[];
  /** Vías, hemocultivos y pruebas de imagen (solo en los escenarios con `lines`). */
  lines?: LinesState;
  /** Lo que se ha comprobado a pie de cama. */
  bedside: BedsideState;
  /** Verdad para el informe final: quién estuvo en cada cama y cómo pasó el microorganismo de uno a otro. */
  trace: { stays: Stay[]; transmissions: Transmission[] };
}

// ─── A pie de cama ────────────────────────────────────────────────────────────

/** Resultado de mirar una cama con la linterna UV. */
export interface CleaningCheck {
  tick: number;
  bedId: BedId;
  /** Puntos marcados que seguían brillando: nadie los había limpiado. */
  missed: CleaningPoint[];
  of: number;
}

/** Un contacto visto al acompañar a alguien: ¿se limpió las manos antes y después? */
export interface WatchedContact {
  tick: number;
  bedId: BedId;
  before: boolean;
  after: boolean;
}

export interface HandsSession {
  tick: number;
  staffId: StaffId;
  name: string;
  role: StaffRole;
  contacts: WatchedContact[];
}

export interface Swab extends SwabPlace {
  id: string;
  takenTick: number;
  resultTick: number;
  /** Decidido al tomarla (verdad hasta que llega el resultado). */
  found: { pathogen: PathogenId; strainId: string }[];
}

export interface BedsideState {
  /** Última limpieza terminal de cada cama: los puntos sin limpiar solo se conocen al mirarlos. */
  terminal: Record<BedId, { tick: number; missed: CleaningPoint[]; checkedTick: number | null }>;
  /** Parte de la mejora posible que conserva el equipo de limpieza (0–1) y cuándo se actualizó. */
  cleaners: { level: number; tick: number };
  checks: CleaningCheck[];
  /** A quién se está acompañando ahora. */
  watch: { staffId: StaffId; sinceTick: number; contacts: WatchedContact[] } | null;
  sessions: HandsSession[];
  swabs: Swab[];
  nextSwabId: number;
  /** Limpiezas terminales de cada semana: puntos limpiados y puntos que había (verdad, para el informe). */
  weeks: { week: number; cleaned: number; of: number }[];
}

export interface Stay {
  patientId: PatientId;
  bedId: BedId;
  from: number;
  to: number | null;
}

export interface Transmission {
  tick: number;
  patientId: PatientId;
  bedId: BedId;
  pathogen: PathogenId;
  route: AcquisitionRoute;
  strainId: string;
  /** Paciente del que venía (null si no se puede saber: material, traslado de fuera). */
  from: PatientId | null;
  /** Persona cuyas manos lo llevaron (solo por las manos). */
  staffId: StaffId | null;
}

export interface HygieneWeek {
  week: number;
  observed: { opportunities: number; actions: number };
  real: { opportunities: number; actions: number };
}

// ─── Vías, bacteriemia y complicaciones (opcional por escenario) ──────────────
//
// Cadena que modela el motor, de lo local a lo grave:
//   vía periférica puesta → flebitis (local) → bacteriemia por S. aureus → endocarditis o foco a distancia.
// Lo que el jugador ve es solo lo que se nota en planta y lo que informa el laboratorio.

export type TherapyRegimen = 'betalactam' | 'glycopeptide' | 'broad';
export type ImagingTest = 'tte' | 'tee' | 'imaging';
export type BacteremiaStage = 'bacteremia' | 'endocarditis' | 'metastatic';
export type PhlebitisGrade = 1 | 2 | 3;

export interface LinesDef {
  /** Probabilidad de llevar una vía periférica al ingresar (y entre los ya ingresados al empezar). */
  pvcAtAdmission: number;
  /** Probabilidad diaria de que se canalice una vía nueva a quien no la lleva. */
  pvcNewPerDay: number;
  /** Probabilidad diaria de que se retire la vía porque ya no se necesita (sin revisión sistemática). */
  pvcRemovalPerDay: number;
  /** Días de permanencia a partir de los cuales el riesgo de flebitis crece. */
  dwellThresholdDays: number;
  phlebitis: {
    /** Riesgo diario basal con la vía puesta. */
    perDay: number;
    /** Aumento relativo del riesgo por cada día de permanencia por encima del umbral. */
    perExtraDay: number;
    /** Probabilidad diaria de que enfermería note los signos (sin revisión sistemática / con ella). */
    recognizePerDay: number;
    recognizeWithCarePerDay: number;
    /** Probabilidad diaria de que enfermería retire una vía cuyos signos ya ha visto (sin revisión / con ella). */
    removeSeenPerDay: number;
    removeSeenWithCarePerDay: number;
    /** Fracción del riesgo por día de vía que quita la revisión sistemática (fijación y apósito cuidados). */
    careRiskReduction: number;
    /** Multiplica la retirada diaria de vías sin indicación con la revisión sistemática. */
    careRemovalMultiplier: number;
    /** Pesos de la gravedad al aparecer (grado 1, 2, 3). */
    gradeWeights: readonly [number, number, number];
    /** Probabilidad diaria de que una flebitis sin tratar empeore un grado (hasta el 3). */
    worsenPerDay: number;
  };
  bacteremia: {
    /**
     * Cuántas veces más frecuente es la bacteriemia en el juego que en la realidad (diseño de juego): sin ella
     * una planta tardaría meses en ver un caso. El informe final se lo dice al jugador.
     */
    amplification: number;
    /**
     * Bacteriemias por catéter y por S. aureus por 1.000 pacientes-día en la realidad: el informe final las usa para
     * decir cada cuánto pasaría esto de verdad. No interviene en la partida.
     */
    publishedPer1000PatientDays: number;
    /** Probabilidad diaria real de bacteriemia por grado de flebitis, con la vía aún puesta (sin amplificar). */
    perDayByGrade: readonly [number, number, number];
    /** Multiplicador si el paciente está colonizado por el microorganismo de la misión. */
    colonizedFactor: number;
    /** Probabilidad diaria real de bacteriemia por catéter central (sin amplificar). */
    cvcPerDay: number;
    /** Fracción de bacteriemias en no colonizados que son resistentes (antes de la presión antibiótica). */
    baseResistantShare: number;
    /** Aumento de esa fracción por cada punto de presión antibiótica acumulada. */
    resistantSharePerPressure: number;
    /** Tope de la fracción resistente. */
    maxResistantShare: number;
    /** Estancia extra al aparecer una bacteriemia (días, mediana y sigma). */
    extraLos: LosDef;
  };
  /** Qué ve el equipo y cuánto tarda el laboratorio. */
  diagnosis: {
    /** Probabilidad diaria de que se pidan hemocultivos por fiebre u otros signos, sin que el jugador lo pida. */
    clinicalCulturePerDay: number;
    /** Multiplicador de esa probabilidad si ya se habían visto signos locales en la vía. */
    afterPhlebitisFactor: number;
    /** Multiplicador si la bacteriemia no da fiebre: se sospecha más tarde, por otros signos. */
    afebrileFactor: number;
    /** Práctica habitual: probabilidad diaria de que el equipo médico retire el catéter causante tras un Gram positivo. */
    usualSourceControlPerDay: number;
    /** Sensibilidad de un juego de hemocultivos con bacteriemia. */
    sensitivity: number;
    /** Práctica habitual del equipo médico: al ver el Gram positivo empieza un glicopéptido empírico. */
    usualEmpiricOnGram: boolean;
    /** Horas hasta ver el Gram (positivo) y hasta el antibiograma (desde la toma). */
    gramTurnaround: HoursRange;
    antibiogramExtra: HoursRange;
    /** Sensibilidad de las pruebas de imagen frente a la complicación que buscan. */
    imagingSensitivity: Record<ImagingTest, number>;
    /** Horas hasta el resultado de cada prueba. */
    imagingTurnaround: Record<ImagingTest, HoursRange>;
  };
  /** Evolución de la bacteriemia (por día). */
  course: {
    /** Probabilidad diaria de limpiar la sangre con tratamiento eficaz y foco retirado (sin retirarlo, el factor). */
    clearPerDay: number;
    /** Si el foco sigue puesto, la limpieza cuesta más: multiplica `clearPerDay`. */
    focusPresentFactor: number;
    /** Si el foco sigue puesto, cada día es más probable que la infección siembre una complicación. */
    focusPresentComplicationFactor: number;
    /** Eficacia relativa de un glicopéptido sobre un S. aureus sensible (frente al betalactámico). */
    glycopeptideOnSusceptible: number;
    /** Eficacia relativa de un amplio espectro sobre un S. aureus sensible. */
    broadOnSusceptible: number;
    /** Probabilidad diaria de pasar a endocarditis (sin tratamiento eficaz / con él). */
    toEndocarditisPerDay: { untreated: number; treated: number };
    /** Probabilidad diaria de un foco a distancia (osteoarticular, absceso). */
    toMetastaticPerDay: { untreated: number; treated: number };
    /** Probabilidad diaria de muerte por la bacteriemia mientras la sangre sigue positiva (sin / con tratamiento eficaz). */
    deathPerDay: { untreated: number; treated: number };
    /** La misma con una endocarditis o un foco a distancia sin curar, aunque la sangre ya esté limpia. */
    complicatedDeathPerDay: { untreated: number; treated: number };
    /** Días de tratamiento que se pautan: bacteriemia no complicada y complicación conocida. */
    courseDays: { uncomplicated: number; complicated: number };
    /** Días tras los que se para un tratamiento empírico si no hay bacteriemia. */
    empiricMaxDays: number;
    /** Probabilidad de que la bacteriemia cause fiebre visible mientras la sangre no se limpia. */
    feverProb: number;
  };
  /** Presión antibiótica: cada día de glicopéptido o amplio espectro empuja la resistencia. */
  pressure: {
    /** Puntos por día de tratamiento con glicopéptido y con amplio espectro. */
    perTherapyDay: { glycopeptide: number; broad: number };
    /** Fracción que se pierde cada día (la presión decae). */
    decayPerDay: number;
  };
  costs: {
    removeLine: Cost;
    lineCarePerWeek: Cost;
    bloodCultures: Cost;
    startTherapy: Cost;
    imaging: Record<ImagingTest, Cost>;
  };
}

/** Vías de un paciente y lo que le pasa (verdad). */
export interface PatientLines {
  /** Vía periférica: null si no la lleva. */
  pvc: PeripheralLine | null;
  /** Cuándo se retiró la última vía periférica a propósito: no se pone otra hasta el día siguiente. */
  pvcRemovedTick: number | null;
  /** Bacteriemia en curso o ya resuelta (null si nunca la tuvo). */
  bacteremia: BacteremiaCase | null;
  /** Tratamiento antibiótico que se le ha pautado (decisión del jugador). */
  therapy: { regimen: TherapyRegimen; sinceTick: number; daysDone: number } | null;
  /** Historia del paciente para el informe: eslabones de la cadena (verdad). */
  chain: ChainLink[];
}

export interface PeripheralLine {
  insertedTick: number;
  /** Flebitis activa: grado y cuándo empezó. */
  phlebitis: { onsetTick: number; grade: PhlebitisGrade; seen: boolean } | null;
}

export interface BacteremiaCase {
  onsetTick: number;
  source: 'pvc' | 'cvc';
  resistant: boolean;
  stage: BacteremiaStage;
  stageTick: number;
  /** El foco (vía) se retiró en este tick (null si sigue puesto o no había). */
  focusRemovedTick: number | null;
  /** La sangre se ha limpiado (null mientras haya bacteriemia). */
  clearedTick: number | null;
  /** Fiebre visible en planta mientras la sangre no se limpia. */
  febrile: boolean;
  /** Se ha curado (sin tratamiento pendiente) o ha muerto. */
  resolved: 'cured' | 'died' | null;
  /** Recaída tras un curso demasiado corto para una complicación no diagnosticada. */
  relapses: number;
}

/** Eslabón de la cadena que lleva a una complicación (para el debrief). */
export interface ChainLink {
  tick: number;
  kind:
    | 'lineInserted'
    | 'lineLong'
    | 'phlebitis'
    | 'phlebitisSeen'
    | 'lineRemoved'
    | 'bacteremia'
    | 'cultureOrdered'
    | 'gram'
    | 'antibiogram'
    | 'therapyStarted'
    | 'therapyIneffective'
    | 'imaging'
    | 'endocarditis'
    | 'metastatic'
    | 'relapse'
    | 'cured'
    | 'death';
  /** Dato útil para el texto (grado, régimen, días de permanencia, prueba...). */
  detail?: string | number;
}

export interface BloodCulture {
  id: string;
  patientId: PatientId;
  takenTick: number;
  /** Resultado decidido al tomar (verdad): positivo y organismo. */
  positive: boolean;
  resistant: boolean;
  gramTick: number;
  antibiogramTick: number;
  /** Quién lo pidió: el jugador o la sospecha clínica habitual. */
  by: 'player' | 'clinical';
}

export interface ImagingOrder {
  id: string;
  patientId: PatientId;
  test: ImagingTest;
  orderedTick: number;
  resultTick: number;
  /** Decidido al pedir (verdad): encuentra la complicación. */
  positive: boolean;
}

/** Lo que el equipo sabe de las vías y la bacteriemia de un paciente. */
export interface KnownLines {
  /** Última vez que el equipo miró la vía de cerca y qué vio (0 = sin flebitis). */
  inspected: { tick: number; grade: 0 | PhlebitisGrade } | null;
  /** Última vez que se vieron signos locales en la vía (null = nunca). */
  phlebitisSeenTick: number | null;
  /** Qué dice el antibiograma (null mientras no haya resultado). */
  organism: 'unknown' | 'resistant' | 'susceptible';
  bloodstream: 'none' | 'suspected' | 'confirmed' | 'cleared';
  endocarditis: boolean;
  metastatic: boolean;
}

export interface LinesState {
  cultures: BloodCulture[];
  imaging: ImagingOrder[];
  known: Record<PatientId, KnownLines>;
  /** Revisión sistemática de las vías (palanca semanal). */
  lineCare: { active: boolean; since: number | null };
  /** Presión antibiótica acumulada (verdad): empuja la fracción de bacteriemias resistentes. */
  pressure: number;
  /** Días de glicopéptido o amplio espectro sobre un microorganismo sensible (uso innecesario). */
  needlessBroadDays: number;
  nextId: number;
}
