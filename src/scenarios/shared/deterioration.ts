import type { DeteriorationDef } from '../../engine/types';

// Deterioro clínico previo a la muerte y escalada de cuidados (común a todos los escenarios).
// ⚠️ Ningún valor tiene fuente verificada: son valores orientativos de diseño para que el juego sea legible.

export const defaultDeterioration: DeteriorationDef = {
  baselineCauseWeights: {
    cardiac: 0.3, // REF_TODO: valor orientativo, verificar
    respiratory: 0.25, // REF_TODO: valor orientativo, verificar
    postoperative: 0.2, // REF_TODO: valor orientativo, verificar (solo pacientes quirúrgicos)
    multiOrgan: 0.25, // REF_TODO: valor orientativo, verificar
  },
  warningHours: 48, // REF_TODO: valor orientativo, verificar (antelación de los signos de deterioro)
  scareProb: 0.4, // diseño de juego (infectados que empeoran y se recuperan)
  scareHours: 30, // diseño de juego
  rescueInfection: 0.5, // REF_TODO: valor orientativo, verificar (efecto de actuar a tiempo ante una sepsis)
  rescueBaseline: 0.08, // REF_TODO: valor orientativo, verificar
  bodyRemovalHours: 4, // diseño de juego
  rescuedExtraDays: 4, // diseño de juego
};
