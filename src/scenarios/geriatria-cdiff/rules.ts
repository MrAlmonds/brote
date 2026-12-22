import type { EconomyDef, MetersDef, ObjectiveDef, ScenarioEventDef } from '../../engine/types';
import { uciEconomy, uciInterventions, uciMeters, uciScoring } from '../uci-kpc/rules';
import { withFollowUps } from '../shared/followups';

// Economía, medidores y puntuación: los de la UCI con costes más bajos. Eventos y objetivos propios
// (todo diseño de juego).

export const geriatriaEconomy: EconomyDef = {
  ...uciEconomy,
  monthlyBudget: 24_000, // diseño de juego
  weeklyPciHours: 34, // diseño de juego
  costs: {
    ...uciEconomy.costs,
    contactPrecautionsPerPatientDay: { euros: 10, hours: 0 },
    isolationPerPatientDay: { euros: 10, hours: 0 },
    screeningSample: { euros: 15, hours: 0 },
    screeningPcrSample: { euros: 40, hours: 0 }, // diseño de juego (la PCR cuesta más que el cultivo)
    cohortPerDay: { euros: 150, hours: 0 },
    reinforcedCleaningPerDay: { euros: 110, hours: 0 },
    terminalCleaning: { euros: 90, hours: 0.5 },
    soapWaterPerWeek: { euros: 40, hours: 1 },
  },
};
export const geriatriaInterventions = uciInterventions;
export const geriatriaMeters: MetersDef = {
  ...uciMeters,
  trust: { ...uciMeters.trust, perThousandEuros: 0.3, blockedBedPerDay: 0.15 }, // diseño de juego
};
export const geriatriaScoring = {
  ...uciScoring,
  perAvoidedAcquisition: 40, // diseño de juego
  perThousandEuros: 5, // diseño de juego
  perLostBedDay: 1, // diseño de juego
};

export const geriatriaEvents: readonly ScenarioEventDef[] = withFollowUps([
  { id: 'cdiffTransfer', trigger: { kind: 'scripted', fromDay: 5, toDay: 12 } },
  { id: 'externalAudit', trigger: { kind: 'scripted', fromDay: 40, toDay: 55 } },
  { id: 'prevalenceSurvey', trigger: { kind: 'scripted', fromDay: 56, toDay: 63 } },
  { id: 'abxPressure', trigger: { kind: 'random', fromDay: 12, toDay: 60, perDay: 0.04, maxTimes: 1 } },
  { id: 'fluWave', trigger: { kind: 'random', fromDay: 15, toDay: 60, perDay: 0.03, maxTimes: 1 } },
  { id: 'newResident', trigger: { kind: 'random', fromDay: 5, toDay: 70, perDay: 0.03, maxTimes: 1 } },
  { id: 'erBedRequest', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.03, maxTimes: 1 } }, // diseño de juego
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

export const geriatriaObjectives: readonly ObjectiveDef[] = [
  { id: 'controlTransmission', maxRatio: 0.5, minAbsolute: 3 },
  { id: 'earlyDetection', withinDays: 7 },
  { id: 'sustainableCare', maxLostBedDays: 190, minMorale: 25, maxClosedDays: 3 }, // diseño de juego
];
