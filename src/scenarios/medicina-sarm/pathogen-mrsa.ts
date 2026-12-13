import type { PathogenDef } from '../../engine/types';

// SARM (Staphylococcus aureus resistente a meticilina) en una planta de medicina.
//
// ⚠️ Ningún valor de este fichero tiene todavía una fuente bibliográfica verificada: son valores
// orientativos para que el modelo se comporte de forma plausible (transmisión sobre todo por las manos,
// reservorio nasal, sin reservorio en los desagües) y se calibran con el Monte Carlo (npm run balance).
// El ritmo está ACELERADO a propósito para que un brote quepa en doce semanas. El autor debe revisarlos.

export const mrsa: PathogenDef = {
  id: 'mrsa',
  importPrevalence: 0.04, // REF_TODO: valor orientativo, verificar (colonización nasal por SARM al ingreso en medicina)
  transferMultiplier: 3, // REF_TODO: valor orientativo, verificar (riesgo relativo en traslados desde residencias)

  transmission: {
    patientToHands: 0.1, // REF_TODO: valor orientativo, verificar (por contacto con paciente colonizado)
    infectedMultiplier: 1.6, // REF_TODO: valor orientativo, verificar
    handsToPatient: 0.035, // REF_TODO: valor orientativo, verificar (por contacto con manos contaminadas)
    environmentToHands: 0.08, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    environmentToPatientPerDay: 0.1, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    sheddingPerDay: 0.4, // REF_TODO: valor orientativo, verificar
    surfaceHalfLifeDays: 6, // REF_TODO: valor orientativo, verificar (persistencia en superficies)
    sinkSeedingPerDay: 0, // diseño del escenario: el SARM no forma reservorio en los desagües
    sinkToPatientPerDay: 0, // diseño del escenario
    sinkHalfLifeDays: 1, // diseño del escenario (no se usa)
    broadAbxSusceptibility: 1.3, // REF_TODO: valor orientativo, verificar (presión selectiva)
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
    infectionPerDay: 0.008, // REF_TODO: valor orientativo, verificar (colonizado → infección clínica)
    relativeRisk: {
      cvc: 3, // REF_TODO: valor orientativo, verificar
      mv: 1, // diseño del escenario (en planta no hay ventilación mecánica)
      urinary: 1.5, // REF_TODO: valor orientativo, verificar
      broadAbx: 1.3, // REF_TODO: valor orientativo, verificar
      surgical: 3, // REF_TODO: valor orientativo, verificar (herida quirúrgica)
      severity: [0.8, 1, 1.4], // REF_TODO: valor orientativo, verificar
    },
    maxRelativeRisk: 6, // REF_TODO: valor orientativo, verificar (tope conjunto de los factores de riesgo)
    attributableMortality: 0.12, // REF_TODO: valor orientativo, verificar (mortalidad atribuible de la infección por SARM)
    extraLos: { medianDays: 6, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar (prolongación de estancia)
    clearancePerDay: 0.005, // REF_TODO: valor orientativo, verificar (pérdida espontánea de la colonización)
  },

  decolonization: {
    successProb: 0.6, // REF_TODO: valor orientativo, verificar (mupirocina nasal y clorhexidina en portadores)
    delayDays: 5, // REF_TODO: valor orientativo, verificar
  },

  lab: {
    clinical: {
      requestProbOnInfection: 0.85, // REF_TODO: valor orientativo, verificar
      collectionDelay: { min: 0, max: 12 }, // horas. REF_TODO: valor orientativo, verificar
      turnaround: { min: 36, max: 60 }, // horas. REF_TODO: valor orientativo, verificar
      sensitivity: 0.9, // REF_TODO: valor orientativo, verificar
      backgroundPerPatientDay: 0.05, // REF_TODO: valor orientativo, verificar (cultivos por otros motivos)
      backgroundSensitivityColonized: 0.2, // REF_TODO: valor orientativo, verificar
    },
    screening: {
      site: 'nasal', // frotis nasal
      turnaround: { min: 12, max: 36 }, // horas. REF_TODO: valor orientativo, verificar (cultivo cromogénico o PCR)
      sensitivity: {
        colonized: 0.85, // REF_TODO: valor orientativo, verificar
        infected: 0.9, // REF_TODO: valor orientativo, verificar
      },
      specificity: 0.98, // REF_TODO: valor orientativo, verificar
    },
    typing: {
      turnaround: { min: 4 * 24, max: 8 * 24 }, // horas. REF_TODO: valor orientativo, verificar
    },
  },
};
