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
  // CALIBRADO: ocupación del 79,5 % en los servicios de medicina intensiva españoles (PMID 24011639).
  initialOccupancy: 0.8,
  services: [
    {
      id: 'icu',
      // Con estancia media ≈ 5,5 días (mediana 4, sigma 0,8), 1,8 llegadas/día dan ≈ 10 camas ocupadas de 12.
      admissionsPerDay: 1.8, // REF_TODO: valor orientativo, verificar
      los: { medianDays: 4, sigma: 0.8 }, // REF_TODO: valor orientativo, verificar
      // CALIBRADO: mortalidad bruta del 11,4 % en 142.859 ingresos en 188 UCI españolas (PMID 26456793).
      baselineMortality: 0.114,
      severityWeights: [0.3, 0.45, 0.25], // REF_TODO: valor orientativo, verificar
      // CALIBRADO (ajuste a diana): puestos y retiradas elegidos para reproducir los días de dispositivo por día de
      // estancia de 44 UCI catalanas: central 0,60, sonda 0,66 y ventilación 0,39 (PMID 40082118).
      deviceProb: {
        cvc: 0.78, // ajustado (PMID 40082118)
        urinary: 0.88, // ajustado (PMID 40082118)
        mv: 0.56, // ajustado (PMID 40082118)
      },
      deviceRemovalPerDay: {
        cvc: 0.065, // ajustado (PMID 40082118)
        urinary: 0.07, // ajustado (PMID 40082118)
        mv: 0.09, // ajustado (PMID 40082118)
      },
      // CALIBRADO: recibe antibiótico el 70 % de los pacientes de UCI en un día cualquiera (PMID 32207816).
      abxProb: 0.7,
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
