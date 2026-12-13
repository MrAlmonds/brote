import type { PathogenDef } from '../../engine/types';

// Enterobacteria productora de carbapenemasa (KPC) en UCI.
//
// ⚠️ Ningún valor de este fichero tiene todavía una fuente bibliográfica verificada.
// Son valores orientativos para que el modelo se comporte de forma plausible ("brote lento con
// transmisión cruzada y reservorio en desagües"); se calibran en el H6 con el Monte Carlo.
// El ritmo está ACELERADO a propósito para que un brote quepa en doce semanas: sin intervenir salen unas
// 25 adquisiciones por 1.000 pacientes-día, más de lo que se publica en brotes reales. El juego lo avisa.
// El autor debe revisarlos y sustituir cada REF_TODO por su referencia.

export const kpc: PathogenDef = {
  id: 'kpc',
  importPrevalence: 0.01, // REF_TODO: valor orientativo, verificar (colonización por EPC al ingreso en UCI)
  transferMultiplier: 5, // REF_TODO: valor orientativo, verificar (riesgo relativo en traslados interhospitalarios)

  transmission: {
    patientToHands: 0.07, // REF_TODO: valor orientativo, verificar (por contacto con paciente colonizado)
    infectedMultiplier: 1.5, // REF_TODO: valor orientativo, verificar
    handsToPatient: 0.045, // REF_TODO: valor orientativo, verificar (por contacto con manos contaminadas)
    environmentToHands: 0.15, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    environmentToPatientPerDay: 0.5, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    sheddingPerDay: 0.6, // REF_TODO: valor orientativo, verificar
    surfaceHalfLifeDays: 4, // REF_TODO: valor orientativo, verificar (persistencia en superficies secas)
    sinkSeedingPerDay: 0.08, // REF_TODO: valor orientativo, verificar (colonización del desagüe por paciente colonizado)
    sinkToPatientPerDay: 0.04, // REF_TODO: valor orientativo, verificar (× nivel del desagüe)
    sinkHalfLifeDays: 120, // REF_TODO: valor orientativo, verificar (biopelícula persistente en desagües)
    broadAbxSusceptibility: 1.5, // REF_TODO: valor orientativo, verificar (presión selectiva del amplio espectro)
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
    maxRelativeRisk: 6, // REF_TODO: valor orientativo, verificar (tope conjunto de los factores de riesgo)
    attributableMortality: 0.25, // REF_TODO: valor orientativo, verificar (mortalidad atribuible de la infección por EPC)
    extraLos: { medianDays: 7, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar (prolongación de estancia)
    clearancePerDay: 0.003, // REF_TODO: valor orientativo, verificar (pérdida espontánea de la colonización)
  },

  decolonization: {
    successProb: 0.1, // REF_TODO: valor orientativo, verificar (eficacia baja: no es una práctica habitual en EPC)
    delayDays: 7, // REF_TODO: valor orientativo, verificar
  },

  lab: {
    clinical: {
      requestProbOnInfection: 0.85, // REF_TODO: valor orientativo, verificar
      collectionDelay: { min: 0, max: 12 }, // horas. REF_TODO: valor orientativo, verificar
      turnaround: { min: 48, max: 72 }, // horas (SPEC §3.4)
      sensitivity: 0.9, // REF_TODO: valor orientativo, verificar
      backgroundPerPatientDay: 0.08, // REF_TODO: valor orientativo, verificar (cultivos por otros motivos)
      backgroundSensitivityColonized: 0.25, // REF_TODO: valor orientativo, verificar
    },
    screening: {
      site: 'rectal', // frotis rectal para enterobacterias
      turnaround: { min: 24, max: 48 }, // horas. REF_TODO: valor orientativo, verificar (cultivo en medio cromogénico)
      sensitivity: {
        colonized: 0.8, // REF_TODO: valor orientativo, verificar
        infected: 0.9, // REF_TODO: valor orientativo, verificar
      },
      specificity: 0.98, // REF_TODO: valor orientativo, verificar
    },
    typing: {
      turnaround: { min: 5 * 24, max: 10 * 24 }, // horas. REF_TODO: valor orientativo, verificar
    },
  },
};
