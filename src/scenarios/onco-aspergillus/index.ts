import type { ScenarioDef } from '../../engine/types';
import { labOps, notification } from '../organization';
import { kpc } from '../uci-kpc/pathogen-kpc';
import { oncoMap } from './map';
import { aspergillus } from './pathogen-aspergillus';
import { legionella } from './pathogen-legionella';
import {
  oncoAir,
  oncoEconomy,
  oncoEvents,
  oncoInterventions,
  oncoMeters,
  oncoObjectives,
  oncoScoring,
  oncoWater,
} from './rules';
import { oncoStaffing } from './staffing';
import { oncoSurveillance } from './surveillance';
import { bedside } from '../shared/bedside';
import { defaultDeterioration } from '../shared/deterioration';

// Escenario 5: planta de oncohematología (planta 5) – el edificio como fuente de infección.
//
// Tres microorganismos a la vez, y a propósito: el de siempre, que va por las manos (la KPC que circula
// por el hospital, con los mismos parámetros que en la UCI), y dos que no van por las manos —Aspergillus
// por el aire de la obra y Legionella por el agua caliente—. Lo que funciona con uno no hace nada con los
// otros: esa es la lección de la planta.
//
// Todos los valores sin fuente verificada están marcados REF_TODO para que el autor los revise.

export const oncoAspergillus: ScenarioDef = {
  id: 'onco-aspergillus',
  durationDays: 84, // 12 semanas
  map: oncoMap,
  initialOccupancy: 0.85, // REF_TODO: valor orientativo, verificar
  services: [
    {
      id: 'haematology',
      // Con estancia media larga (mediana 9 días), 1,6 llegadas/día dan ≈ 14 camas ocupadas de 16.
      admissionsPerDay: 1.6, // REF_TODO: valor orientativo, verificar
      los: { medianDays: 9, sigma: 0.8 }, // REF_TODO: valor orientativo, verificar
      baselineMortality: 0.05, // REF_TODO: valor orientativo, verificar
      severityWeights: [0.25, 0.4, 0.35], // REF_TODO: valor orientativo, verificar
      deviceProb: {
        cvc: 0.8, // REF_TODO: valor orientativo, verificar (casi todos llevan un catéter central)
        urinary: 0.15, // REF_TODO: valor orientativo, verificar
        mv: 0, // diseño del escenario
      },
      deviceRemovalPerDay: {
        cvc: 0.05, // REF_TODO: valor orientativo, verificar (el catéter se queda semanas)
        urinary: 0.3, // REF_TODO: valor orientativo, verificar
        mv: 0.15, // diseño del escenario (sin uso)
      },
      abxProb: 0.75, // REF_TODO: valor orientativo, verificar (neutropenia febril)
      broadAbxProb: 0.45, // REF_TODO: valor orientativo, verificar
      surgicalProb: 0.02, // REF_TODO: valor orientativo, verificar
      transferInProb: 0.08, // REF_TODO: valor orientativo, verificar
      // Neutropénicos y trasplantados: los que tienen que estar en ambiente protegido.
      immunosuppressedProb: 0.55, // REF_TODO: valor orientativo, verificar
    },
  ],
  deterioration: defaultDeterioration,
  // El de contacto va primero: es el del brote que vigila la unidad. Llega más colonizado que a la UCI
  // porque son pacientes con ingresos repetidos y mucho antibiótico detrás.
  // REF_TODO: valor orientativo, verificar (colonización por EPC al ingreso en hematología)
  pathogens: [{ ...kpc, importPrevalence: 0.05 }, aspergillus, legionella],
  staffing: oncoStaffing,
  surveillance: oncoSurveillance,
  economy: oncoEconomy,
  interventions: oncoInterventions,
  meters: oncoMeters,
  events: oncoEvents,
  scoring: oncoScoring,
  objectives: oncoObjectives,
  air: oncoAir,
  water: oncoWater,
  transferPatient: {
    severity: 3,
    devices: { cvc: true, urinary: false, mv: false },
    broadAbx: true,
    minStayDays: 10,
    refusedReturnProb: 0,
    refusedReturnDays: { min: 6, max: 16 },
  },
  labOps, // laboratorio y fin de semana (src/scenarios/organization.ts)
  notification, // notificación obligatoria de brotes
  bedside, // herramientas a pie de cama (src/scenarios/shared/bedside.ts)
};
