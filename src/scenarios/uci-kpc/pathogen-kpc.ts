import type { PathogenDef } from '../../engine/types';

// Enterobacteria productora de carbapenemasa (KPC) en UCI.
//
// ⚠️ Ningún valor de este fichero tiene todavía una fuente bibliográfica verificada.
// Son valores orientativos para que el modelo se comporte de forma plausible ("brote lento con
// transmisión cruzada y reservorio en desagües"); se calibran en el H6 con el Monte Carlo.
// El autor debe revisarlos y sustituir cada REF_TODO por su referencia.

export const kpc: PathogenDef = {
  id: 'kpc',
  importPrevalence: 0.01, // REF_TODO: valor orientativo, verificar (colonización por EPC al ingreso en UCI)
  transferMultiplier: 5, // REF_TODO: valor orientativo, verificar (riesgo relativo en traslados interhospitalarios)

  transmission: {
    patientToHands: 0.1, // REF_TODO: valor orientativo, verificar (por contacto con paciente colonizado)
    infectedMultiplier: 1.5, // REF_TODO: valor orientativo, verificar
    handsToPatient: 0.08, // REF_TODO: valor orientativo, verificar (por contacto con manos contaminadas)
    environmentToHands: 0.05, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    environmentToPatientPerDay: 0.01, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    sheddingPerDay: 0.25, // REF_TODO: valor orientativo, verificar
    surfaceHalfLifeDays: 4, // REF_TODO: valor orientativo, verificar (persistencia en superficies secas)
    sinkSeedingPerDay: 0.03, // REF_TODO: valor orientativo, verificar (colonización del desagüe por paciente colonizado)
    sinkToPatientPerDay: 0.015, // REF_TODO: valor orientativo, verificar (× nivel del desagüe)
    sinkHalfLifeDays: 120, // REF_TODO: valor orientativo, verificar (biopelícula persistente en desagües)
  },

  handHygieneEfficacy: {
    alcoholRub: 0.95, // REF_TODO: valor orientativo, verificar
    soapAndWater: 0.9, // REF_TODO: valor orientativo, verificar
  },
  ppeEfficacy: 0.7, // REF_TODO: valor orientativo, verificar (guantes + bata)

  cleaningEfficacy: {
    routine: 0.5, // REF_TODO: valor orientativo, verificar
    reinforced: 0.8, // REF_TODO: valor orientativo, verificar
    terminal: 0.9, // REF_TODO: valor orientativo, verificar
    uv: 0.98, // REF_TODO: valor orientativo, verificar
  },

  progression: {
    infectionPerDay: 0.012, // REF_TODO: valor orientativo, verificar (colonizado → infección clínica)
    relativeRisk: {
      cvc: 2, // REF_TODO: valor orientativo, verificar
      mv: 2.5, // REF_TODO: valor orientativo, verificar
      urinary: 1.5, // REF_TODO: valor orientativo, verificar
      broadAbx: 2, // REF_TODO: valor orientativo, verificar
      surgical: 1.5, // REF_TODO: valor orientativo, verificar
      severity: [0.7, 1, 1.5], // REF_TODO: valor orientativo, verificar
    },
    attributableMortality: 0.25, // REF_TODO: valor orientativo, verificar (mortalidad atribuible de la infección por EPC)
    extraLos: { medianDays: 7, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar (prolongación de estancia)
    clearancePerDay: 0.003, // REF_TODO: valor orientativo, verificar (pérdida espontánea de la colonización)
  },
};
