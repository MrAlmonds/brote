import type { EconomyDef, MetersDef, ObjectiveDef, ScenarioEventDef } from '../../engine/types';
import { uciEconomy, uciInterventions, uciMeters, uciScoring } from '../uci-kpc/rules';
import { withFollowUps } from '../shared/followups';

// Economía, medidores y puntuación: los de la UCI con costes más bajos. Eventos y objetivos propios
// (todo diseño de juego).

export const cirugiaEconomy: EconomyDef = {
  ...uciEconomy,
  monthlyBudget: 34_000, // diseño de juego
  weeklyPciHours: 34, // diseño de juego
  costs: {
    ...uciEconomy.costs,
    contactPrecautionsPerPatientDay: { euros: 8, hours: 0 },
    isolationPerPatientDay: { euros: 8, hours: 0 },
    screeningSample: { euros: 12, hours: 0 },
    screeningPcrSample: { euros: 35, hours: 0 }, // diseño de juego (la PCR cuesta más que el cultivo)
    cohortPerDay: { euros: 140, hours: 0 },
    reinforcedCleaningPerDay: { euros: 110, hours: 0 },
    terminalCleaning: { euros: 80, hours: 0.5 },
    followUpPerWeek: { euros: 120, hours: 2 },
    escalateCare: { euros: 100, hours: 0.5 },
    orDeepClean: { euros: 220, hours: 1 },
    orThoroughTurnoverPerCase: { euros: 20, hours: 0 },
    // Retirar un lote: reponer el material, rehacer los ciclos y revisar a los operados (diseño de juego).
    sterilizationRecall: { euros: 300, hours: 3 },
  },
};
export const cirugiaInterventions = uciInterventions;
export const cirugiaMeters: MetersDef = {
  ...uciMeters,
  trust: { ...uciMeters.trust, perThousandEuros: 0.15, blockedBedPerDay: 0.06 }, // diseño de juego
};
export const cirugiaScoring = {
  ...uciScoring,
  perAvoidedAcquisition: 40, // diseño de juego
  perLostBedDay: 0.5, // diseño de juego
  perThousandEuros: 3, // diseño de juego
  perAvoidedInfection: 80, // diseño de juego
}; // diseño de juego

export const cirugiaEvents: readonly ScenarioEventDef[] = withFollowUps([
  { id: 'surgicalPressure', trigger: { kind: 'random', fromDay: 8, toDay: 80, perDay: 0.05, maxTimes: 3 } },
  { id: 'externalAudit', trigger: { kind: 'scripted', fromDay: 40, toDay: 55 } },
  { id: 'prevalenceSurvey', trigger: { kind: 'scripted', fromDay: 56, toDay: 63 } },
  { id: 'fluWave', trigger: { kind: 'random', fromDay: 15, toDay: 60, perDay: 0.03, maxTimes: 1 } },
  { id: 'rubStockout', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.02, maxTimes: 1 } },
  { id: 'newResident', trigger: { kind: 'random', fromDay: 5, toDay: 70, perDay: 0.03, maxTimes: 1 } },
  { id: 'familyInfo', trigger: { kind: 'random', fromDay: 7, toDay: 80, perDay: 0.05, maxTimes: 1 } }, // diseño de juego
  { id: 'dischargePressure', trigger: { kind: 'random', fromDay: 10, toDay: 78, perDay: 0.04, maxTimes: 1 } }, // diseño de juego
  { id: 'staffShortage', trigger: { kind: 'random', fromDay: 30, toDay: 70, perDay: 0.15, maxTimes: 1 } }, // diseño de juego (en temporada de gripe)
  { id: 'proaRound', trigger: { kind: 'random', fromDay: 10, toDay: 60, perDay: 0.05, maxTimes: 1 } }, // diseño de juego
  { id: 'microbiologyCall', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.15, maxTimes: 1 } }, // diseño de juego (solo con aislados sin tipar)
  { id: 'infectionCommittee', trigger: { kind: 'scripted', fromDay: 28, toDay: 42 } }, // diseño de juego
  { id: 'skepticalChief', trigger: { kind: 'random', fromDay: 7, toDay: 70, perDay: 0.06, maxTimes: 1 } }, // diseño de juego (solo con precauciones de contacto)
  { id: 'labOutage', trigger: { kind: 'random', fromDay: 20, toDay: 65, perDay: 0.04, maxTimes: 1 } }, // diseño de juego
  { id: 'journalist', trigger: { kind: 'conditional', fromDay: 7, toDay: 84, maxTimes: 2 } },
]);

export const cirugiaObjectives: readonly ObjectiveDef[] = [
  { id: 'controlTransmission', maxRatio: 0.5, minAbsolute: 3 },
  { id: 'earlyDetection', withinDays: 14 },
  { id: 'sustainableCare', maxLostBedDays: 320, minMorale: 40, maxClosedDays: 3 }, // diseño de juego
];
