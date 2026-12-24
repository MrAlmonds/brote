import type { ScenarioDef } from '../../engine/types';
import { labOps, notification } from '../organization';
import { medicinaLines } from './lines';
import { medicinaMap } from './map';
import { mrsa } from './pathogen-mrsa';
import {
  medicinaEconomy,
  medicinaEmergency,
  medicinaEvents,
  medicinaInterventions,
  medicinaMeters,
  medicinaObjectives,
  medicinaRadiology,
  medicinaScoring,
} from './rules';
import { medicinaStaffing } from './staffing';
import { medicinaSurveillance } from './surveillance';
import { bedside } from '../shared/bedside';
import { defaultDeterioration } from '../shared/deterioration';

// Escenario 2: planta de medicina – SARM.
// Todos los valores sin fuente verificada están marcados REF_TODO para que el autor los revise.

export const medicinaSarm: ScenarioDef = {
  id: 'medicina-sarm',
  durationDays: 84, // 12 semanas
  map: medicinaMap,
  initialOccupancy: 0.85, // REF_TODO: valor orientativo, verificar (ocupación inicial típica de una planta de medicina)
  services: [
    {
      id: 'medicine',
      // Con estancia media ≈ 9,8 días (mediana 7,7, sigma 0,7), 2,5 llegadas/día dan ≈ 25 camas ocupadas de 30.
      admissionsPerDay: 2.5, // REF_TODO: valor orientativo, verificar
      // CALIBRADO: estancia media de 9,84 días en 2.134.363 ingresos en medicina interna (PMID 23992405);
      // con sigma 0,7, la mediana es 9,84 / e^0,245.
      los: { medianDays: 7.7, sigma: 0.7 },
      // CALIBRADO: mortalidad del 9,8 % en medicina interna en España (PMID 24679445).
      baselineMortality: 0.098,
      severityWeights: [0.5, 0.35, 0.15], // REF_TODO: valor orientativo, verificar
      deviceProb: {
        // CALIBRADO (ajuste a diana): el 81,9 % lleva catéter y el 95,4 % de ellos es periférico (PMID 25824558);
        // queda un 4 % con catéter central.
        cvc: 0.06,
        // CALIBRADO (ajuste a diana): el 12,1 % de los ingresados en medicina lleva sonda (PMID 23601704).
        urinary: 0.22,
        mv: 0, // diseño del escenario
      },
      deviceRemovalPerDay: {
        cvc: 0.1, // REF_TODO: valor orientativo, verificar
        urinary: 0.12, // REF_TODO: valor orientativo, verificar
        mv: 0.15, // diseño del escenario (sin uso: en planta no hay ventilación mecánica)
      },
      abxProb: 0.5, // REF_TODO: valor orientativo, verificar
      broadAbxProb: 0.3, // REF_TODO: valor orientativo, verificar
      surgicalProb: 0.1, // REF_TODO: valor orientativo, verificar
      transferInProb: 0.08, // REF_TODO: valor orientativo, verificar
    },
  ],
  deterioration: defaultDeterioration,
  pathogens: [mrsa], // diseño de juego (estructura del escenario)
  staffing: medicinaStaffing,
  surveillance: medicinaSurveillance,
  economy: medicinaEconomy,
  interventions: medicinaInterventions,
  meters: medicinaMeters,
  events: medicinaEvents,
  scoring: medicinaScoring,
  objectives: medicinaObjectives,
  // El paciente del traslado guionizado: diseño de juego (un paciente de residencia con sonda urinaria y estancia larga).
  transferPatient: {
    severity: 2,
    devices: { cvc: false, urinary: true, mv: false },
    broadAbx: false,
    minStayDays: 10,
    refusedReturnProb: 0.6, // diseño de juego
    refusedReturnDays: { min: 6, max: 16 }, // diseño de juego
  },
  labOps, // laboratorio y fin de semana (src/scenarios/organization.ts)
  notification, // notificación obligatoria de brotes
  bedside, // herramientas a pie de cama (src/scenarios/shared/bedside.ts)
  lines: medicinaLines, // vías, flebitis y bacteriemia por S. aureus
  emergency: medicinaEmergency, // urgencias de la planta baja: la cola y el pasillo
  radiology: medicinaRadiology, // el TC del sótano y el orden de la lista
};
