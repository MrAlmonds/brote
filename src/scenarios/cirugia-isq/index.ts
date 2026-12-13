import type { ScenarioDef } from '../../engine/types';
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
  pathogens: [staph], // diseño de juego (estructura del escenario)
  staffing: cirugiaStaffing,
  surveillance: cirugiaSurveillance,
  economy: cirugiaEconomy,
  interventions: cirugiaInterventions,
  meters: cirugiaMeters,
  events: cirugiaEvents,
  scoring: cirugiaScoring,
  objectives: cirugiaObjectives,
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
};
