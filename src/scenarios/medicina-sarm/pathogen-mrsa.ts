import type { PathogenDef } from '../../engine/types';

// SARM (Staphylococcus aureus resistente a meticilina) en una planta de medicina.
// Rasgos del modelo: transmisión sobre todo por las manos, reservorio nasal, sin reservorio en los desagües.
//
// Calibración (diciembre de 2026, `npm run calibrate`, informe en reports/calibration.md): los valores
// marcados CALIBRADO salen de una fuente comprobada en PubMed (REFERENCES.md) o se han ajustado para que el
// modelo sin intervenir reproduzca una cifra publicada; cada uno explica la conversión. El autor debe
// revisarlos. Los REF_TODO siguen sin fuente.

export const mrsa: PathogenDef = {
  id: 'mrsa',
  importPrevalence: 0.04, // REF_TODO: valor orientativo, verificar (colonización nasal por SARM al ingreso en medicina)
  transferMultiplier: 3, // REF_TODO: valor orientativo, verificar (riesgo relativo en traslados desde residencias)

  transmission: {
    patientToHands: 0.1, // REF_TODO: valor orientativo, verificar (por contacto con paciente colonizado)
    infectedMultiplier: 1.6, // REF_TODO: valor orientativo, verificar
    // CALIBRADO (ajuste a diana): sin intervenir da ≈ 3,7 adquisiciones por 1.000 pacientes-día, del orden de
    // las 2,6–2,8 publicadas en plantas con SARM endémico (PMID 24836438). No hay medida directa por contacto.
    handsToPatient: 0.015,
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
    // CALIBRADO (ajuste a diana): el 4,1 % de los colonizados se infecta durante el ingreso. Fuera de UCI, el
    // 5,5–7 % se infecta antes del alta o en 180 días y ≈ 61–64 % de esas infecciones son tras el alta
    // (PMID 30107401) → ≈ 2–3 % durante el ingreso. Aquí van solo las infecciones que no entran por una vía:
    // las bacteriemias de catéter se suman aparte (lines.ts) y son algo más de la mitad del total.
    infectionPerDay: 0.0015,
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
    // CALIBRADO: la mupirocina nasal en portadores reduce las infecciones por S. aureus con RR 0,55 (PMID 18843708);
    // si los descolonizados no se infectan, RR ≈ 1 − éxito → éxito ≈ 0,45.
    successProb: 0.45,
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
      pcr: {
        turnaround: { min: 6, max: 16 }, // horas. PMID 24836438 (la PCR al ingreso da el resultado en unas 11 h)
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
