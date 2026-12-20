import type { LinesDef } from '../../engine/types';

// Vías periféricas, flebitis, bacteriemia por S. aureus y sus complicaciones (endocarditis, focos a distancia).
// ⚠️ Ningún valor tiene fuente verificada: son valores orientativos de diseño para que la cadena sea legible
// en una partida de 12 semanas. Hay que revisarlos con la literatura antes de presentarlos como datos reales.

export const medicinaLines: LinesDef = {
  pvcAtAdmission: 0.45, // REF_TODO: valor orientativo, verificar (fracción de ingresados con vía periférica)
  pvcNewPerDay: 0.05, // REF_TODO: valor orientativo, verificar (vías nuevas por día en quien no la lleva)
  pvcRemovalPerDay: 0.09, // REF_TODO: valor orientativo, verificar (muchas vías se quedan puestas «por si acaso»)
  dwellThresholdDays: 4, // REF_TODO: valor orientativo, verificar (permanencia a partir de la cual crece el riesgo)
  phlebitis: {
    perDay: 0.025, // REF_TODO: valor orientativo, verificar
    perExtraDay: 0.15, // REF_TODO: valor orientativo, verificar
    recognizePerDay: 0.3, // REF_TODO: valor orientativo, verificar (sin escala sistemática se ve tarde)
    recognizeWithCarePerDay: 0.8, // REF_TODO: valor orientativo, verificar
    careRiskReduction: 0.5, // REF_TODO: valor orientativo, verificar
    careRemovalMultiplier: 2.5, // REF_TODO: valor orientativo, verificar (retirar las vías sin indicación)
    gradeWeights: [0.55, 0.3, 0.15], // REF_TODO: valor orientativo, verificar
    worsenPerDay: 0.15, // REF_TODO: valor orientativo, verificar
  },
  bacteremia: {
    perDayByGrade: [0.004, 0.02, 0.05], // REF_TODO: valor orientativo, verificar (riesgo diario según el grado)
    colonizedFactor: 4, // REF_TODO: valor orientativo, verificar (el portador de SARM se bacteriemia más)
    cvcPerDay: 0.0015, // REF_TODO: valor orientativo, verificar
    baseResistantShare: 0.08, // REF_TODO: valor orientativo, verificar (SARM entre los no colonizados)
    resistantSharePerPressure: 0.003, // diseño de juego (presión antibiótica → resistencia)
    maxResistantShare: 0.5, // diseño de juego
    extraLos: { medianDays: 5, sigma: 0.5 }, // REF_TODO: valor orientativo, verificar
  },
  diagnosis: {
    clinicalCulturePerDay: 0.25, // REF_TODO: valor orientativo, verificar (hemocultivos por fiebre sin que nadie los pida)
    afterPhlebitisFactor: 2.5, // diseño de juego (la flebitis vista pone en alerta)
    usualEmpiricOnGram: true, // diseño de juego (el equipo médico trata un Gram positivo sin esperar al antibiograma)
    sensitivity: 0.9, // REF_TODO: valor orientativo, verificar
    gramTurnaround: { min: 18, max: 36 }, // REF_TODO: valor orientativo, verificar
    antibiogramExtra: { min: 12, max: 30 }, // REF_TODO: valor orientativo, verificar
    imagingSensitivity: { tte: 0.6, tee: 0.92, imaging: 0.8 }, // REF_TODO: valor orientativo, verificar
    imagingTurnaround: {
      tte: { min: 4, max: 24 }, // REF_TODO: valor orientativo, verificar
      tee: { min: 12, max: 48 }, // REF_TODO: valor orientativo, verificar
      imaging: { min: 24, max: 72 }, // REF_TODO: valor orientativo, verificar
    },
  },
  course: {
    clearPerDay: 0.35, // REF_TODO: valor orientativo, verificar
    focusPresentFactor: 0.4, // REF_TODO: valor orientativo, verificar (sin retirar el foco, la sangre tarda en limpiarse)
    glycopeptideOnSusceptible: 0.55, // REF_TODO: valor orientativo, verificar (peor que un betalactámico en SASM)
    broadOnSusceptible: 0.65, // REF_TODO: valor orientativo, verificar
    toEndocarditisPerDay: { untreated: 0.03, treated: 0.004 }, // REF_TODO: valor orientativo, verificar
    toMetastaticPerDay: { untreated: 0.025, treated: 0.004 }, // REF_TODO: valor orientativo, verificar
    sepsisDeathPerDay: 0.03, // REF_TODO: valor orientativo, verificar
    complicatedDeathFactor: 2.5, // REF_TODO: valor orientativo, verificar
    courseDays: { uncomplicated: 14, complicated: 42 }, // REF_TODO: valor orientativo, verificar (duración del tratamiento)
    empiricMaxDays: 3, // diseño de juego
    feverProb: 0.8, // REF_TODO: valor orientativo, verificar
  },
  pressure: {
    perTherapyDay: { glycopeptide: 1, broad: 2 }, // diseño de juego
    decayPerDay: 0.05, // diseño de juego
  },
  costs: {
    removeLine: { euros: 5, hours: 0.25 }, // diseño de juego
    lineCarePerWeek: { euros: 150, hours: 2 }, // diseño de juego
    bloodCultures: { euros: 40, hours: 0.25 }, // diseño de juego
    startTherapy: { euros: 20, hours: 0.25 }, // diseño de juego
    imaging: {
      tte: { euros: 200, hours: 0.5 }, // diseño de juego
      tee: { euros: 450, hours: 1 }, // diseño de juego
      imaging: { euros: 800, hours: 1 }, // diseño de juego
    },
  },
};
