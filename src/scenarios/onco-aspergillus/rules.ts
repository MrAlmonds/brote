import type {
  AirDef,
  EconomyDef,
  MetersDef,
  ObjectiveDef,
  ScenarioEventDef,
  WaterDef,
} from '../../engine/types';
import { cirugiaEconomy, cirugiaMeters, cirugiaScoring } from '../cirugia-isq/rules';
import { uciInterventions } from '../uci-kpc/rules';
import { withFollowUps } from '../shared/followups';

// Economía, medidores y puntuación: los de cirugía, con una planta más pequeña y más cara por cama.
// El aire y el agua del edificio son lo propio de este escenario.

export const oncoEconomy: EconomyDef = {
  ...cirugiaEconomy,
  monthlyBudget: 30_000, // diseño de juego
  weeklyPciHours: 32, // diseño de juego
};
export const oncoInterventions = uciInterventions;
export const oncoMeters: MetersDef = cirugiaMeters;
export const oncoScoring = {
  ...cirugiaScoring,
  perAvoidedInfection: 120, // diseño de juego (aquí una infección pesa más: la letalidad es alta)
};

// El aire: una obra de ampliación al otro lado de la fachada durante tres semanas.
export const oncoAir: AirDef = {
  pathogen: 'aspergillus',
  works: { fromDay: 21, toDay: 42 }, // diseño de juego (tres semanas de movimiento de tierras)
  // CALIBRADO (orden de magnitud): en los brotes descritos bastaron concentraciones por debajo de
  // 1 UFC/m³ para infectar a pacientes de alto riesgo, y la obra fue el origen probable en el 49,1 %
  // de ellos (PMID 16713019). El nivel del juego es relativo (0–1), no UFC/m³: 0,08 es el aire de un
  // día normal y 1 el de una obra abierta sin medidas.
  baseline: 0.08,
  worksLevel: 1,
  halfLifeHours: 6, // REF_TODO: valor orientativo, verificar (recambio de aire de la planta)
  // Diseño de juego, ajustado con `npm run balance`: sin hacer nada, la obra deja dos o tres aspergilosis
  // en las tres semanas; con la obra sellada y a los pacientes en ambiente protegido, casi ninguna.
  riskPerDay: 0.0028,
  protection: {
    // Diseño de juego, con una advertencia honesta: la revisión sistemática de la filtración HEPA no
    // encontró ventaja significativa en mortalidad (RR 0,86; IC 95 % 0,65–1,14), aunque el ambiente
    // protegido parece beneficioso y no se pudo concluir más (PMID 16619189). Por eso el ambiente
    // protegido ayuda mucho y los filtros nuevos solo un poco.
    protectedRoom: 0.25,
    hepaUpgrade: 0.6,
    sealedWorks: 0.25,
  },
  immunosuppressedRisk: 6, // REF_TODO: valor orientativo, verificar (neutropenia profunda frente al resto)
  sealCost: { euros: 3200, hours: 4 }, // diseño de juego
  hepaCost: { euros: 5400, hours: 3 }, // diseño de juego
};

// El agua: la red de agua caliente del edificio, que se coloniza si nadie la mueve.
export const oncoWater: WaterDef = {
  pathogen: 'legionella',
  // CALIBRADO (orden de magnitud): se aisló Legionella en el 70 % de las redes de agua de 20 hospitales,
  // y solo aparecieron casos donde el 30 % o más de los puntos distales estaban colonizados por
  // L. pneumophila serogrupo 1 (PMID 17564984). Aquí la red empieza con algo de colonización y sube.
  start: 0.15,
  growthPerDay: 0.015, // diseño de juego
  // CALIBRADO: tras el choque térmico y la hipercloración, los puntos contaminados bajaron, pero la red
  // se recolonizó a los dos meses (PMID 11140095). El juego usa tres semanas para que la decisión vuelva
  // a aparecer dentro de la partida.
  flushHours: 21 * 24,
  flushEffect: 0.15,
  // Diseño de juego, ajustado con `npm run balance`: dos o tres casos en doce semanas si nadie toca el agua.
  riskPerDay: 0.0006,
  immunosuppressedRisk: 4, // REF_TODO: valor orientativo, verificar
  flushCost: { euros: 900, hours: 2 }, // diseño de juego
};

export const oncoEvents: readonly ScenarioEventDef[] = withFollowUps([
  { id: 'prevalenceSurvey', trigger: { kind: 'scripted', fromDay: 56, toDay: 63 } },
  { id: 'externalAudit', trigger: { kind: 'scripted', fromDay: 40, toDay: 55 } },
  { id: 'fluWave', trigger: { kind: 'random', fromDay: 15, toDay: 60, perDay: 0.03, maxTimes: 1 } },
  { id: 'rubStockout', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.02, maxTimes: 1 } },
  { id: 'newResident', trigger: { kind: 'random', fromDay: 5, toDay: 70, perDay: 0.03, maxTimes: 1 } },
  { id: 'familyInfo', trigger: { kind: 'random', fromDay: 7, toDay: 80, perDay: 0.05, maxTimes: 1 } },
  { id: 'staffShortage', trigger: { kind: 'random', fromDay: 30, toDay: 70, perDay: 0.12, maxTimes: 1 } },
  { id: 'proaRound', trigger: { kind: 'random', fromDay: 10, toDay: 60, perDay: 0.05, maxTimes: 1 } },
  { id: 'microbiologyCall', trigger: { kind: 'random', fromDay: 10, toDay: 75, perDay: 0.15, maxTimes: 1 } },
  { id: 'infectionCommittee', trigger: { kind: 'scripted', fromDay: 28, toDay: 42 } },
  { id: 'skepticalChief', trigger: { kind: 'random', fromDay: 7, toDay: 70, perDay: 0.06, maxTimes: 1 } },
  { id: 'labOutage', trigger: { kind: 'random', fromDay: 20, toDay: 65, perDay: 0.04, maxTimes: 1 } },
  { id: 'journalist', trigger: { kind: 'conditional', fromDay: 7, toDay: 84, maxTimes: 2 } },
  // Lo propio de esta planta: la obra de fuera, el agua y el paciente que llega tosiendo.
  { id: 'buildingWorks', trigger: { kind: 'scripted', fromDay: 17, toDay: 20 } },
  { id: 'waterSample', trigger: { kind: 'random', fromDay: 12, toDay: 70, perDay: 0.06, maxTimes: 2 } },
  { id: 'airborneCase', trigger: { kind: 'random', fromDay: 14, toDay: 72, perDay: 0.03, maxTimes: 1 } },
]);

export const oncoObjectives: readonly ObjectiveDef[] = [
  { id: 'controlTransmission', maxRatio: 0.5, minAbsolute: 2 },
  // Siete días: en una planta de hematología el primer positivo no puede esperar dos semanas.
  { id: 'earlyDetection', withinDays: 7 },
  { id: 'sustainableCare', maxLostBedDays: 160, minMorale: 40, maxClosedDays: 3 }, // diseño de juego
];
