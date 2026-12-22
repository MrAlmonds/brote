import type { ScenarioDef } from '../../engine/types';
import { labOps, notification } from '../organization';
import { uciMap } from './map';
import { kpc } from './pathogen-kpc';
import { uciStaffing } from './staffing';
import { uciEconomy, uciEvents, uciInterventions, uciMeters, uciObjectives, uciScoring } from './rules';
import { uciSurveillance } from './surveillance';
import { bedside } from '../shared/bedside';
import { defaultDeterioration } from '../shared/deterioration';

// Escenario 1: UCI – enterobacteria productora de carbapenemasa (KPC).
// Todos los valores sin fuente verificada están marcados REF_TODO para que el autor los revise.

export const uciKpc: ScenarioDef = {
  id: 'uci-kpc',
  durationDays: 84, // 12 semanas (SPEC §8).
  map: uciMap,
  initialOccupancy: 0.8, // REF_TODO: valor orientativo, verificar (ocupación inicial típica de UCI).
  services: [
    {
      id: 'icu',
      // Con estancia media ≈ 5,5 días (mediana 4, sigma 0,8), 1,8 llegadas/día dan ≈ 10 camas ocupadas de 12.
      admissionsPerDay: 1.8, // REF_TODO: valor orientativo, verificar
      los: { medianDays: 4, sigma: 0.8 }, // REF_TODO: valor orientativo, verificar
      baselineMortality: 0.12, // REF_TODO: valor orientativo, verificar (mortalidad bruta en UCI no atribuible)
      severityWeights: [0.3, 0.45, 0.25], // REF_TODO: valor orientativo, verificar
      deviceProb: {
        cvc: 0.6, // REF_TODO: valor orientativo, verificar
        urinary: 0.8, // REF_TODO: valor orientativo, verificar
        mv: 0.45, // REF_TODO: valor orientativo, verificar
      },
      deviceRemovalPerDay: {
        cvc: 0.1, // REF_TODO: valor orientativo, verificar
        urinary: 0.1, // REF_TODO: valor orientativo, verificar
        mv: 0.15, // REF_TODO: valor orientativo, verificar
      },
      abxProb: 0.6, // REF_TODO: valor orientativo, verificar
      broadAbxProb: 0.5, // REF_TODO: valor orientativo, verificar (fracción de amplio espectro entre los tratados)
      surgicalProb: 0.25, // REF_TODO: valor orientativo, verificar
      transferInProb: 0.1, // REF_TODO: valor orientativo, verificar
    },
  ],
  deterioration: defaultDeterioration,
  pathogens: [kpc], // diseño de juego (estructura del escenario)
  staffing: uciStaffing,
  surveillance: uciSurveillance,
  economy: uciEconomy,
  interventions: uciInterventions,
  meters: uciMeters,
  events: uciEvents,
  scoring: uciScoring,
  objectives: uciObjectives,
  // Diseño del escenario: el traslado es un paciente complejo de estancia larga (SPEC §8: brote lento).
  // El paciente del traslado guionizado: diseño de juego (un caso grave que dispara el brote).
  transferPatient: {
    severity: 3,
    devices: { cvc: true, urinary: true, mv: true },
    broadAbx: true,
    minStayDays: 14,
    refusedReturnProb: 0.6, // diseño de juego (rechazar no es gratis: la cepa circula en la comarca)
    refusedReturnDays: { min: 6, max: 16 }, // diseño de juego
  },
  labOps, // laboratorio y fin de semana (src/scenarios/organization.ts)
  notification, // notificación obligatoria de brotes
  bedside, // herramientas a pie de cama (src/scenarios/shared/bedside.ts)
};
