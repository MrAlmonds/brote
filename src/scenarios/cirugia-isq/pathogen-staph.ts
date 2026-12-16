import type { PathogenDef } from '../../engine/types';

// Staphylococcus aureus y la infección de sitio quirúrgico (ISQ) en una planta de cirugía.
// Rasgos del modelo: la mayoría de las ISQ parten de la flora nasal del propio paciente; la transmisión cruzada es secundaria.
//
// Calibración (diciembre de 2026, `npm run calibrate`, informe en reports/calibration.md): los valores
// marcados CALIBRADO salen de una fuente comprobada en PubMed (REFERENCES.md) o se han ajustado para que el
// modelo sin intervenir reproduzca una cifra publicada; cada uno explica la conversión. El autor debe
// revisarlos. Los REF_TODO siguen sin fuente.

export const staph: PathogenDef = {
  id: 'staph',
  importPrevalence: 0.1, // REF_TODO: valor orientativo, verificar (portadores nasales de S. aureus al ingreso)
  transferMultiplier: 1, // diseño del escenario (sin traslados guionizados)

  transmission: {
    patientToHands: 0.05, // REF_TODO: valor orientativo, verificar (por contacto con paciente colonizado)
    infectedMultiplier: 1.6, // REF_TODO: valor orientativo, verificar
    handsToPatient: 0.02, // REF_TODO: valor orientativo, verificar (por contacto con manos contaminadas)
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
    // CALIBRADO (ajuste a diana): da ≈ 3,7 ISQ por S. aureus por 100 ingresos, por debajo del 9,9 % de ISQ por
    // cualquier microorganismo (PMID 27463235), y un 78 % de ellas tras el alta (60,1 %, rango 13,5–94,8 %).
    infectionPerDay: 0.006,
    relativeRisk: {
      cvc: 3, // REF_TODO: valor orientativo, verificar
      mv: 1, // diseño del escenario (en planta no hay ventilación mecánica)
      urinary: 1.5, // REF_TODO: valor orientativo, verificar
      broadAbx: 1.3, // REF_TODO: valor orientativo, verificar
      surgical: 5, // REF_TODO: valor orientativo, verificar (herida quirúrgica)
      severity: [0.8, 1, 1.4], // REF_TODO: valor orientativo, verificar
    },
    maxRelativeRisk: 8, // REF_TODO: valor orientativo, verificar (tope conjunto de los factores de riesgo)
    attributableMortality: 0.04, // REF_TODO: valor orientativo, verificar (mortalidad atribuible de la ISQ)
    extraLos: { medianDays: 6, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar (prolongación de estancia)
    clearancePerDay: 0.005, // REF_TODO: valor orientativo, verificar (pérdida espontánea de la colonización)
  },

  decolonization: {
    // CALIBRADO: la mupirocina nasal en portadores reduce las infecciones por S. aureus con RR 0,55 (PMID 18843708);
    // si los descolonizados no se infectan, RR ≈ 1 − éxito → éxito ≈ 0,45.
    successProb: 0.45,
    delayDays: 2, // REF_TODO: valor orientativo, verificar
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
      pcr: {
        turnaround: { min: 4, max: 16 }, // horas. REF_TODO: valor orientativo, verificar
        sensitivity: {
          colonized: 0.9, // REF_TODO: valor orientativo, verificar
          infected: 0.95, // REF_TODO: valor orientativo, verificar
        },
        specificity: 0.97, // REF_TODO: valor orientativo, verificar
      },
    },
    typing: {
      turnaround: { min: 4 * 24, max: 8 * 24 }, // horas. REF_TODO: valor orientativo, verificar
    },
  },
};
