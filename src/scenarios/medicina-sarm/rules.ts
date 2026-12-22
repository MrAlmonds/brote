import type { EconomyDef, MetersDef, ObjectiveDef, ScenarioEventDef } from '../../engine/types';
import { uciEconomy, uciInterventions, uciMeters, uciScoring } from '../uci-kpc/rules';
import { withFollowUps } from '../shared/followups';

// Economía, medidores y puntuación: los de la UCI, con una planta más grande y un presupuesto algo mayor.
// Los eventos y los objetivos son propios del escenario (todo diseño de juego).

export const medicinaEconomy: EconomyDef = {
  ...uciEconomy,
  monthlyBudget: 30_000, // diseño de juego
  weeklyPciHours: 36, // diseño de juego
  costs: {
    ...uciEconomy.costs,
    // Una planta de 30 camas gasta más en total: las unidades son más baratas que en la UCI (diseño de juego).
    contactPrecautionsPerPatientDay: { euros: 8, hours: 0 },
    isolationPerPatientDay: { euros: 8, hours: 0 },
    screeningSample: { euros: 12, hours: 0 },
    screeningPcrSample: { euros: 35, hours: 0 }, // diseño de juego (la PCR cuesta más que el cultivo)
    cohortPerDay: { euros: 150, hours: 0 },
    reinforcedCleaningPerDay: { euros: 120, hours: 0 },
    terminalCleaning: { euros: 80, hours: 0.5 },
  },
};
export const medicinaInterventions = uciInterventions;
export const medicinaMeters: MetersDef = {
  ...uciMeters,
  trust: { ...uciMeters.trust, perThousandEuros: 0.25, blockedBedPerDay: 0.12 }, // diseño de juego
};
export const medicinaScoring = { ...uciScoring, perLostBedDay: 0.5 }; // diseño de juego

export const medicinaEvents: readonly ScenarioEventDef[] = withFollowUps([
  { id: 'mrsaTransfer', trigger: { kind: 'scripted', fromDay: 5, toDay: 12 } },
  { id: 'externalAudit', trigger: { kind: 'scripted', fromDay: 40, toDay: 55 } },
  { id: 'prevalenceSurvey', trigger: { kind: 'scripted', fromDay: 56, toDay: 63 } },
  { id: 'fluWave', trigger: { kind: 'random', fromDay: 15, toDay: 60, perDay: 0.03, maxTimes: 1 } },
  { id: 'rubStockout', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.02, maxTimes: 1 } },
  { id: 'newResident', trigger: { kind: 'random', fromDay: 5, toDay: 70, perDay: 0.03, maxTimes: 1 } },
  { id: 'surgicalPressure', trigger: { kind: 'random', fromDay: 10, toDay: 80, perDay: 0.03, maxTimes: 2 } },
  { id: 'erBedRequest', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.03, maxTimes: 1 } }, // diseño de juego
  { id: 'familyInfo', trigger: { kind: 'random', fromDay: 7, toDay: 80, perDay: 0.05, maxTimes: 1 } }, // diseño de juego
  { id: 'dischargePressure', trigger: { kind: 'random', fromDay: 10, toDay: 78, perDay: 0.04, maxTimes: 1 } }, // diseño de juego
  { id: 'staffShortage', trigger: { kind: 'random', fromDay: 30, toDay: 70, perDay: 0.15, maxTimes: 1 } }, // diseño de juego (en temporada de gripe)
  { id: 'proaRound', trigger: { kind: 'random', fromDay: 10, toDay: 60, perDay: 0.05, maxTimes: 1 } }, // diseño de juego
  { id: 'microbiologyCall', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.15, maxTimes: 1 } }, // diseño de juego (solo con aislados sin tipar)
  { id: 'infectionCommittee', trigger: { kind: 'scripted', fromDay: 28, toDay: 42 } }, // diseño de juego
  { id: 'skepticalChief', trigger: { kind: 'random', fromDay: 7, toDay: 70, perDay: 0.06, maxTimes: 1 } }, // diseño de juego (solo con precauciones de contacto)
  { id: 'labOutage', trigger: { kind: 'random', fromDay: 20, toDay: 65, perDay: 0.04, maxTimes: 1 } }, // diseño de juego
  // Casos clínicos de las vías (solo salen si hay un paciente que los justifique): diseño de juego.
  { id: 'redLine', trigger: { kind: 'random', fromDay: 6, toDay: 82, perDay: 0.2, maxTimes: 3 } },
  { id: 'feverCase', trigger: { kind: 'random', fromDay: 8, toDay: 82, perDay: 0.25, maxTimes: 3 } },
  { id: 'echoRequest', trigger: { kind: 'random', fromDay: 8, toDay: 82, perDay: 0.35, maxTimes: 3 } },
  { id: 'journalist', trigger: { kind: 'conditional', fromDay: 7, toDay: 84, maxTimes: 2 } },
]);

export const medicinaObjectives: readonly ObjectiveDef[] = [
  { id: 'controlTransmission', maxRatio: 0.5, minAbsolute: 3 },
  { id: 'earlyDetection', withinDays: 7 },
  { id: 'sustainableCare', maxLostBedDays: 220, minMorale: 38, maxClosedDays: 3 }, // diseño de juego
  { id: 'safeLines', maxBacteremias: 2, maxDeaths: 0 }, // diseño de juego (sin hacer nada se cumple en una de cada tres partidas; con un buen programa, en cuatro de cada cinco)
];
