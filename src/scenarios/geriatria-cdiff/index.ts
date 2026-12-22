import type { ScenarioDef } from '../../engine/types';
import { labOps, notification } from '../organization';
import { geriatriaMap } from './map';
import { cdiff } from './pathogen-cdiff';
import {
  geriatriaEconomy,
  geriatriaEvents,
  geriatriaInterventions,
  geriatriaMeters,
  geriatriaObjectives,
  geriatriaScoring,
} from './rules';
import { geriatriaStaffing } from './staffing';
import { geriatriaSurveillance } from './surveillance';
import { bedside } from '../shared/bedside';
import { defaultDeterioration } from '../shared/deterioration';

// Escenario 3: unidad de geriatría – Clostridioides difficile.
// Todos los valores sin fuente verificada están marcados REF_TODO para que el autor los revise.

export const geriatriaCdiff: ScenarioDef = {
  id: 'geriatria-cdiff',
  durationDays: 84, // 12 semanas
  map: geriatriaMap,
  initialOccupancy: 0.85, // REF_TODO: valor orientativo, verificar (ocupación inicial típica de geriatría)
  services: [
    {
      id: 'geriatrics',
      // Con estancia media ≈ 11,5 días (mediana 9, sigma 0,7), 1,8 llegadas/día dan ≈ 20 camas ocupadas de 24.
      admissionsPerDay: 1.8, // REF_TODO: valor orientativo, verificar
      // Contrastado y NO aplicado: una unidad geriátrica de agudos (PMID 22401736) da 12,8 días de estancia media y
      // 12,9 % de mortalidad. Con esos valores, el cese con la estrategia razonable sube al 12 % (máximo 10 %).
      los: { medianDays: 9, sigma: 0.7 }, // REF_TODO: valor orientativo, verificar
      baselineMortality: 0.08, // REF_TODO: valor orientativo, verificar
      severityWeights: [0.35, 0.45, 0.2], // REF_TODO: valor orientativo, verificar
      deviceProb: {
        cvc: 0.03, // REF_TODO: valor orientativo, verificar
        urinary: 0.45, // REF_TODO: valor orientativo, verificar
        mv: 0, // diseño del escenario
      },
      deviceRemovalPerDay: {
        cvc: 0.1, // REF_TODO: valor orientativo, verificar
        urinary: 0.08, // REF_TODO: valor orientativo, verificar
        mv: 0.15, // diseño del escenario (sin uso: no hay ventilación mecánica)
      },
      abxProb: 0.55, // REF_TODO: valor orientativo, verificar
      broadAbxProb: 0.35, // REF_TODO: valor orientativo, verificar
      surgicalProb: 0.05, // REF_TODO: valor orientativo, verificar
      transferInProb: 0.12, // REF_TODO: valor orientativo, verificar
    },
  ],
  deterioration: defaultDeterioration,
  pathogens: [cdiff], // diseño de juego (estructura del escenario)
  staffing: geriatriaStaffing,
  surveillance: geriatriaSurveillance,
  economy: geriatriaEconomy,
  interventions: geriatriaInterventions,
  meters: geriatriaMeters,
  events: geriatriaEvents,
  scoring: geriatriaScoring,
  objectives: geriatriaObjectives,
  // El paciente del traslado guionizado: diseño de juego (un anciano de residencia con tratamiento antibiótico reciente).
  transferPatient: {
    severity: 2,
    devices: { cvc: false, urinary: true, mv: false },
    broadAbx: true,
    minStayDays: 12,
    refusedReturnProb: 0.6, // diseño de juego
    refusedReturnDays: { min: 6, max: 16 }, // diseño de juego
  },
  labOps, // laboratorio y fin de semana (src/scenarios/organization.ts)
  notification, // notificación obligatoria de brotes
  bedside, // herramientas a pie de cama (src/scenarios/shared/bedside.ts)
};
