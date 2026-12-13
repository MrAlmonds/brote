import type { PathogenDef } from '../../engine/types';

// Clostridioides difficile (infección por C. difficile, ICD) en una unidad de geriatría.
//
// ⚠️ Ningún valor de este fichero tiene todavía una fuente bibliográfica verificada: son valores
// orientativos para que el modelo se comporte de forma plausible (esporas que resisten la solución
// hidroalcohólica y persisten en el entorno, riesgo muy ligado al antibiótico de amplio espectro) y se
// calibran con el Monte Carlo (npm run balance). El ritmo está ACELERADO a propósito. El autor debe revisarlos.

export const cdiff: PathogenDef = {
  id: 'cdiff',
  importPrevalence: 0.06, // REF_TODO: valor orientativo, verificar (portadores asintomáticos al ingreso en mayores)
  transferMultiplier: 3, // REF_TODO: valor orientativo, verificar (riesgo relativo en traslados desde residencias)

  transmission: {
    patientToHands: 0.03, // REF_TODO: valor orientativo, verificar (por contacto con paciente portador)
    infectedMultiplier: 3, // REF_TODO: valor orientativo, verificar (la diarrea multiplica la excreción de esporas)
    handsToPatient: 0.008, // REF_TODO: valor orientativo, verificar (por contacto con manos contaminadas)
    environmentToHands: 0.06, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    environmentToPatientPerDay: 0.04, // REF_TODO: valor orientativo, verificar (× nivel de contaminación)
    sheddingPerDay: 0.5, // REF_TODO: valor orientativo, verificar
    surfaceHalfLifeDays: 14, // REF_TODO: valor orientativo, verificar (las esporas persisten semanas en superficies)
    sinkSeedingPerDay: 0, // diseño del escenario: sin reservorio en los desagües
    sinkToPatientPerDay: 0, // diseño del escenario
    sinkHalfLifeDays: 1, // diseño del escenario (no se usa)
    broadAbxSusceptibility: 2.5, // REF_TODO: valor orientativo, verificar (el amplio espectro altera la microbiota)
  },

  handHygieneEfficacy: {
    alcoholRub: 0.2, // REF_TODO: valor orientativo, verificar (la solución hidroalcohólica no elimina las esporas)
    soapAndWater: 0.85, // REF_TODO: valor orientativo, verificar (el lavado con agua y jabón las arrastra)
  },
  ppeEfficacy: 0.7, // REF_TODO: valor orientativo, verificar (guantes + bata)

  cleaningEfficacy: {
    routine: 0.2, // REF_TODO: valor orientativo, verificar (los detergentes habituales no son esporicidas)
    reinforced: 0.8, // REF_TODO: valor orientativo, verificar (cloro o esporicida)
    terminal: 0.9, // REF_TODO: valor orientativo, verificar
    uv: 0.9, // REF_TODO: valor orientativo, verificar
  },

  progression: {
    infectionPerDay: 0.03, // REF_TODO: valor orientativo, verificar (portador → infección clínica con diarrea)
    relativeRisk: {
      cvc: 1, // diseño del escenario (sin efecto)
      mv: 1, // diseño del escenario (sin efecto)
      urinary: 1, // diseño del escenario (sin efecto)
      broadAbx: 3, // REF_TODO: valor orientativo, verificar
      surgical: 1, // diseño del escenario (sin efecto)
      severity: [0.8, 1, 1.4], // REF_TODO: valor orientativo, verificar
    },
    maxRelativeRisk: 6, // REF_TODO: valor orientativo, verificar (tope conjunto de los factores de riesgo)
    attributableMortality: 0.08, // REF_TODO: valor orientativo, verificar (mortalidad atribuible de la infección)
    extraLos: { medianDays: 6, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar (prolongación de estancia)
    clearancePerDay: 0.01, // REF_TODO: valor orientativo, verificar (pérdida espontánea de la colonización)
  },

  decolonization: {
    successProb: 0, // diseño del escenario: no existe una descolonización establecida
    delayDays: 7, // diseño del escenario (no se usa)
  },

  lab: {
    clinical: {
      requestProbOnInfection: 0.9, // REF_TODO: valor orientativo, verificar (diarrea → prueba de toxina)
      collectionDelay: { min: 0, max: 12 }, // horas. REF_TODO: valor orientativo, verificar
      turnaround: { min: 12, max: 36 }, // horas. REF_TODO: valor orientativo, verificar
      sensitivity: 0.9, // REF_TODO: valor orientativo, verificar
      backgroundPerPatientDay: 0.02, // REF_TODO: valor orientativo, verificar (pruebas por otros motivos)
      backgroundSensitivityColonized: 0.05, // REF_TODO: valor orientativo, verificar (sin diarrea casi nunca da positivo)
    },
    screening: {
      site: 'rectal', // frotis rectal para cultivo toxigénico
      turnaround: { min: 24, max: 48 }, // horas. REF_TODO: valor orientativo, verificar
      sensitivity: {
        colonized: 0.7, // REF_TODO: valor orientativo, verificar
        infected: 0.9, // REF_TODO: valor orientativo, verificar
      },
      specificity: 0.97, // REF_TODO: valor orientativo, verificar
    },
    typing: {
      turnaround: { min: 5 * 24, max: 10 * 24 }, // horas. REF_TODO: valor orientativo, verificar (ribotipado)
    },
  },
};
