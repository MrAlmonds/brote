import type { ScenarioDef } from '../../engine/types';
import { labOps, notification } from '../organization';
import { cirugiaMap } from './map';
import { staph } from './pathogen-staph';
import {
  cirugiaEconomy,
  cirugiaEvents,
  cirugiaInterventions,
  cirugiaMeters,
  cirugiaObjectives,
  cirugiaScoring,
} from './rules';
import { cirugiaStaffing } from './staffing';
import { cirugiaSurveillance } from './surveillance';
import { bedside } from '../shared/bedside';
import { defaultDeterioration } from '../shared/deterioration';

// Escenario 4: planta de cirugía – infección de sitio quirúrgico (ISQ).
// Todos los valores sin fuente verificada están marcados REF_TODO para que el autor los revise.

export const cirugiaIsq: ScenarioDef = {
  id: 'cirugia-isq',
  durationDays: 84, // 12 semanas
  map: cirugiaMap,
  initialOccupancy: 0.85, // REF_TODO: valor orientativo, verificar
  services: [
    {
      id: 'surgery',
      // Con estancia media ≈ 6,4 días (mediana 5, sigma 0,7), 3,4 llegadas/día dan ≈ 22 camas ocupadas de 26.
      admissionsPerDay: 3.4, // REF_TODO: valor orientativo, verificar
      los: { medianDays: 5, sigma: 0.7 }, // REF_TODO: valor orientativo, verificar
      baselineMortality: 0.02, // REF_TODO: valor orientativo, verificar
      severityWeights: [0.55, 0.35, 0.1], // REF_TODO: valor orientativo, verificar
      deviceProb: {
        cvc: 0.08, // REF_TODO: valor orientativo, verificar
        urinary: 0.4, // REF_TODO: valor orientativo, verificar
        mv: 0, // diseño del escenario
      },
      deviceRemovalPerDay: {
        cvc: 0.12, // REF_TODO: valor orientativo, verificar
        urinary: 0.25, // REF_TODO: valor orientativo, verificar
        mv: 0.15, // diseño del escenario (sin uso)
      },
      abxProb: 0.7, // REF_TODO: valor orientativo, verificar (profilaxis y tratamientos)
      broadAbxProb: 0.15, // REF_TODO: valor orientativo, verificar
      surgicalProb: 0.8, // REF_TODO: valor orientativo, verificar
      transferInProb: 0.03, // REF_TODO: valor orientativo, verificar
    },
  ],
  deterioration: defaultDeterioration,
  pathogens: [staph], // diseño de juego (estructura del escenario)
  staffing: cirugiaStaffing,
  surveillance: cirugiaSurveillance,
  economy: cirugiaEconomy,
  interventions: cirugiaInterventions,
  meters: cirugiaMeters,
  events: cirugiaEvents,
  scoring: cirugiaScoring,
  objectives: cirugiaObjectives,
  // Quirófanos (diseño de juego): programa de mañana, dos salas, limpieza entre casos a elección del jugador.
  surgery: {
    hours: { from: 8, to: 17 }, // diseño de juego
    preOpHours: 12, // diseño de juego
    duration: { medianHours: 2, sigma: 0.4 }, // REF_TODO: valor orientativo, verificar
    turnoverHours: { standard: 1, thorough: 2 }, // REF_TODO: valor orientativo, verificar
    deepCleanHours: 4, // diseño de juego
    shedByCarrier: 0.35, // REF_TODO: valor orientativo, verificar (contaminación que deja un portador)
    woundSeedingPerLevel: 0.2, // REF_TODO: valor orientativo, verificar (siembra de la herida desde el quirófano)
    postOpMinHours: 24, // REF_TODO: valor orientativo, verificar
  },
  // Central de esterilización del sótano −2: el material estéril que necesita el programa quirúrgico.
  sterilization: {
    autoclaves: 2, // diseño de juego
    loadHours: [7, 13], // diseño de juego (dos cargas por autoclave y día)
    cycleHours: 2, // REF_TODO: valor orientativo, verificar (ciclo completo con secado)
    // CALIBRADO: el control biológico convencional se incuba 48 h y el de lectura rápida, 1 h
    // (PMID 34926019 y PMID 8354870). El juego usa un término medio para que la decisión de
    // liberar antes o esperar quepa en un día de programa.
    indicatorHours: 24,
    setsPerCycle: 2, // diseño de juego (cajas completas de instrumental por ciclo)
    // CALIBRADO: 2 de 100 cargas de vapor con control biológico positivo en un hospital con
    // mantenimiento correcto (PMID 34926019). En centros con autoclaves mal mantenidos la cifra
    // es muchísimo peor (71 % de ciclos inefectivos, PMID 31751421).
    failureProb: 0.02,
    shelfLifeDays: 30, // REF_TODO: valor orientativo, verificar (caducidad del envasado)
    storeCapacity: 6, // diseño de juego (el almacén de estéril da para dos días de programa)
    initialRelease: 'wait', // diseño de juego (se empieza por lo seguro)
    // Diseño de juego, y exagerado a propósito: con ciclos validados el riesgo real de ISQ por el
    // instrumental es casi nulo (PMID 37890956), aunque hay brotes descritos por contaminación del
    // material tras la esterilización (PMID 22704634). El informe final se lo dice al jugador.
    failedSetRisk: 0.25,
  },
  // Infecciones que aparecen en casa tras el alta (diseño de juego).
  postDischarge: {
    windowDays: 21, // REF_TODO: valor orientativo, verificar (ventana de vigilancia tras la cirugía)
    hazardFactor: 0.8, // REF_TODO: valor orientativo, verificar
    passive: { prob: 0.3, delayDays: { min: 7, max: 25 } }, // diseño de juego
    followUp: { prob: 0.85, delayDays: { min: 2, max: 8 } }, // diseño de juego
  },
  // Sin traslado guionizado en este escenario; el perfil queda por exigencia del tipo (diseño de juego).
  transferPatient: {
    severity: 2,
    devices: { cvc: false, urinary: true, mv: false },
    broadAbx: false,
    minStayDays: 7,
    refusedReturnProb: 0,
    refusedReturnDays: { min: 6, max: 16 },
  },
  labOps, // laboratorio y fin de semana (src/scenarios/organization.ts)
  notification, // notificación obligatoria de brotes
  bedside, // herramientas a pie de cama (src/scenarios/shared/bedside.ts)
};
