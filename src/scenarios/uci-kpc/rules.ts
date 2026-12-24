import type {
  EconomyDef,
  InterventionsDef,
  MetersDef,
  ObjectiveDef,
  ScenarioEventDef,
  ScoringDef,
} from '../../engine/types';
import { withFollowUps } from '../shared/followups';

// Economía, medidores, eventos, puntuación y objetivos de la UCI.
//
// Hay dos tipos de valores:
//   - Parámetros de DISEÑO DE JUEGO (costes, medidores, puntuación): no son datos reales; se ajustan
//     en el balance (H6) para que el juego enseñe lo que tiene que enseñar.
//   - Efectos de las INTERVENCIONES sobre el modelo epidemiológico: llevan REF_TODO.

export const uciEconomy: EconomyDef = {
  monthlyBudget: 15_000, // diseño de juego
  weeklyPciHours: 30, // diseño de juego
  costs: {
    hygieneCampaign: { euros: 1500, hours: 8 },
    auditPerWeek: { euros: 0, hours: 6 },
    contactPrecautionsPerPatientDay: { euros: 20, hours: 0 },
    isolationPerPatientDay: { euros: 20, hours: 0 },
    movePatient: { euros: 0, hours: 0.5 },
    cohortPerDay: { euros: 300, hours: 0 },
    screeningSample: { euros: 30, hours: 0 },
    screeningPcrSample: { euros: 90, hours: 0 }, // diseño de juego (la PCR cuesta más que el cultivo)
    pointPrevalence: { euros: 0, hours: 3 },
    reinforcedCleaningPerDay: { euros: 150, hours: 0 },
    terminalCleaning: { euros: 150, hours: 0.5 },
    uvDisinfection: { euros: 600, hours: 1 },
    drainDisinfection: { euros: 250, hours: 0.5 },
    stewardshipPerWeek: { euros: 0, hours: 4 },
    soapWaterPerWeek: { euros: 50, hours: 1 },
    followUpPerWeek: { euros: 150, hours: 2 }, // diseño de juego (solo se usa con vigilancia tras el alta)
    bundlePerWeek: { euros: 100, hours: 2 },
    typingPerIsolate: { euros: 120, hours: 0.5 },
    investigation: { euros: 0, hours: 10 },
    investigationPerWeek: { euros: 0, hours: 3 },
    communication: { euros: 0, hours: 2 },
    decolonization: { euros: 200, hours: 0 },
    escalateCare: { euros: 150, hours: 0.5 },
    orDeepClean: { euros: 300, hours: 1 },
    orThoroughTurnoverPerCase: { euros: 60, hours: 0 },
    sterilizationRecall: { euros: 400, hours: 3 }, // diseño de juego
    // Buscar casos y mantener medidas generales también cuesta tiempo del equipo (diseño de juego).
    weeklyScreeningReviewPerWeek: { euros: 0, hours: 3 },
    admissionScreeningReviewPerWeek: { euros: 0, hours: 1.5 },
    reinforcedCleaningReviewPerWeek: { euros: 0, hours: 2 },
  },
};

export const uciInterventions: InterventionsDef = {
  campaign: {
    boost: 0.1, // REF_TODO: valor orientativo, verificar (mejora del cumplimiento tras una campaña multimodal)
    delayDays: 3, // REF_TODO: valor orientativo, verificar
    halfLifeDays: 14, // REF_TODO: valor orientativo, verificar (pérdida del efecto con el tiempo)
    repeatWindowDays: 28, // diseño de juego
    repeatFactor: 0.5, // diseño de juego
    withEvidenceFactor: 1.3, // diseño de juego: con datos que la justifican, la campaña cala más
    withoutEvidenceFactor: 0.6, // diseño de juego: «porque sí», el personal la vive como un trámite
  },
  audit: {
    // CALIBRADO: observar y comentarlo en el momento sube el cumplimiento 7–9 puntos en UCI (PMID 23110040).
    boost: 0.08,
    rampDays: 5, // REF_TODO: valor orientativo, verificar
    halfLifeAfterStopDays: 10, // REF_TODO: valor orientativo, verificar
  },
  isolationHygieneBoost: 0.1, // REF_TODO: valor orientativo, verificar
  investigationBoost: 0.03, // REF_TODO: valor orientativo, verificar
  stewardship: {
    delayDays: 3, // REF_TODO: valor orientativo, verificar
    // CALIBRADO: con un programa, el 58 % de los tratamientos sigue la política (PMID 28178770); 0,25 al día da un
    // 58 % a los 3 días. Sin programa, en UCI se desescala el 16 % en ese plazo (PMID 32519003).
    deescalationPerDay: 0.25,
  },
  // La reducción se aplica al exceso de riesgo que da el dispositivo y baja con la fatiga (levers.ts). Casi todos los
  // estudios son de antes y después, que tienden a exagerar el efecto.
  bundles: {
    cvc: {
      // CALIBRADO: IRR 0,44 (IC 95 % 0,39–0,50) de bacteriemia por catéter central con bundles (PMID 26907734).
      riskReduction: 0.56,
      delayDays: 5, // REF_TODO: valor orientativo, verificar
      removalMultiplier: 1.5, // REF_TODO: valor orientativo, verificar
    },
    urinary: {
      // CALIBRADO: razón de tasas 0,47 (IC 95 % 0,30–0,64) con recordatorios u órdenes de retirada (PMID 24077850).
      riskReduction: 0.53,
      delayDays: 5, // REF_TODO: valor orientativo, verificar
      removalMultiplier: 1.5, // REF_TODO: valor orientativo, verificar
    },
    mv: {
      // CALIBRADO: de 9,83 a 4,34 neumonías por 1.000 días de ventilación en 181 UCI españolas (PMID 29023261):
      // 1 − 4,34/9,83.
      riskReduction: 0.56,
      delayDays: 5, // REF_TODO: valor orientativo, verificar
      removalMultiplier: 1.3, // REF_TODO: valor orientativo, verificar
    },
    ssi: {
      // CALIBRADO: riesgo relativo 0,55 (IC 95 % 0,39–0,77) en cirugía colorrectal (PMID 25920911).
      riskReduction: 0.45,
      delayDays: 7, // REF_TODO: valor orientativo, verificar
      removalMultiplier: 1, // no se retira nada
    },
  },
  drainDisinfectionEfficacy: 0.5, // REF_TODO: valor orientativo, verificar (la biopelícula del desagüe se regenera)
  stockoutCompliancePenalty: 0.25, // REF_TODO: valor orientativo, verificar
};

// Todo diseño de juego.
export const uciMeters: MetersDef = {
  initial: { trust: 60, morale: 70, reputation: 70 },
  morale: {
    baseline: 70,
    recoveryPerDay: 0.1,
    perPrecautionPatientDay: 0.3,
    cohortPerDay: 0.8,
    auditPerDay: 0.3,
    stewardshipPerDay: 0.2,
    campaignRepeat: 4,
    workloadPerDay: 0.5,
  },
  trust: {
    perThousandEuros: 0.5,
    closedAdmissionsPerDay: 2,
    blockedBedPerDay: 0.3,
    negativeBudgetPerDay: 3,
    quietWeek: 1.5,
    quietCoverage: 0.5,
    alertHandled: 3,
    alertIgnored: -4,
    perKnownInfection: 1.5,
    perKnownInfectedDeath: 3,
  },
  leak: { perRecentInfection: 0.01, perRecentDeath: 0.04, windowDays: 28 },
  // Dirección recuerda los cierres (diseño de juego).
  memory: { unjustifiedClosureTrust: 8, repeatClosureFactor: 0.5, leakPerClosure: 0.02 },
};

export const uciEvents: readonly ScenarioEventDef[] = withFollowUps([
  // El traslado colonizado que desencadena el brote (SPEC §8).
  { id: 'kpcTransfer', trigger: { kind: 'scripted', fromDay: 6, toDay: 12 } },
  { id: 'externalAudit', trigger: { kind: 'scripted', fromDay: 40, toDay: 55 } },
  { id: 'prevalenceSurvey', trigger: { kind: 'scripted', fromDay: 56, toDay: 63 } },
  { id: 'fluWave', trigger: { kind: 'random', fromDay: 15, toDay: 60, perDay: 0.03, maxTimes: 1 } },
  { id: 'rubStockout', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.02, maxTimes: 1 } },
  { id: 'newResident', trigger: { kind: 'random', fromDay: 5, toDay: 70, perDay: 0.03, maxTimes: 1 } },
  { id: 'surgicalPressure', trigger: { kind: 'random', fromDay: 10, toDay: 80, perDay: 0.03, maxTimes: 2 } },
  // Lo dispara una filtración (más probable con infecciones y muertes reales recientes).
  { id: 'erBedRequest', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.03, maxTimes: 1 } }, // diseño de juego
  { id: 'familyInfo', trigger: { kind: 'random', fromDay: 7, toDay: 80, perDay: 0.05, maxTimes: 1 } }, // diseño de juego
  { id: 'staffShortage', trigger: { kind: 'random', fromDay: 30, toDay: 70, perDay: 0.15, maxTimes: 1 } }, // diseño de juego (en temporada de gripe)
  { id: 'proaRound', trigger: { kind: 'random', fromDay: 10, toDay: 60, perDay: 0.05, maxTimes: 1 } }, // diseño de juego
  { id: 'microbiologyCall', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.15, maxTimes: 1 } }, // diseño de juego (solo con aislados sin tipar)
  { id: 'infectionCommittee', trigger: { kind: 'scripted', fromDay: 28, toDay: 42 } }, // diseño de juego
  { id: 'skepticalChief', trigger: { kind: 'random', fromDay: 7, toDay: 70, perDay: 0.06, maxTimes: 1 } }, // diseño de juego (solo con precauciones de contacto)
  // Avería del laboratorio a mitad de partida: ataca a la información (diseño de juego).
  { id: 'labOutage', trigger: { kind: 'random', fromDay: 20, toDay: 65, perDay: 0.04, maxTimes: 1 } },
  { id: 'journalist', trigger: { kind: 'conditional', fromDay: 7, toDay: 84, maxTimes: 2 } },
]);

// Diseño de juego.
export const uciScoring: ScoringDef = {
  base: 500,
  // Con las tasas calibradas hay menos adquisiciones por partida: cada una evitada pesa más (diseño de juego).
  perAvoidedAcquisition: 80,
  perAvoidedInfection: 60,
  perAttributableDeath: 120,
  perThousandEuros: 3,
  perLostBedDay: 4,
  // Detectar tarde se paga: la información es la que permite actuar a tiempo (diseño de juego).
  perDetectionDay: 25,
  detectionCapDays: 14,
  perTrustPoint: 1,
  perMoralePoint: 1,
};

export const uciObjectives: readonly ObjectiveDef[] = [
  { id: 'controlTransmission', maxRatio: 0.5, minAbsolute: 2 },
  { id: 'earlyDetection', withinDays: 5 },
  // Choca con el control: la respuesta más contundente es la que más cuesta en camas y en personal.
  { id: 'sustainableCare', maxLostBedDays: 40, minMorale: 55, maxClosedDays: 3 },
];
