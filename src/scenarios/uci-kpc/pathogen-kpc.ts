import type { PathogenDef } from '../../engine/types';

// Enterobacteria productora de carbapenemasa (KPC) en UCI.
//
// Calibración (diciembre de 2026, `npm run calibrate`, informe en reports/calibration.md):
//   - Los valores marcados CALIBRADO salen de una fuente comprobada en PubMed (REFERENCES.md) o se han
//     ajustado para que el modelo sin intervenir reproduzca una cifra publicada. Cada uno explica la
//     conversión. El autor debe revisarlos.
//   - Los REF_TODO siguen sin fuente.
// Sin intervenir, el modelo da unas 11–12 adquisiciones por 1.000 pacientes-día (diana 5–13, PMID 41451987,
// 25537877) y un 19 % de colonizados que se infectan (diana 12–22 %, PMID 26899297, 30688629).

export const kpc: PathogenDef = {
  id: 'kpc',
  // CALIBRADO (validado): da un 1,4 % de colonizados al ingreso, por debajo del 2,9 % de BGN multirresistentes
  // de MURAN-UCI, que incluye microorganismos no productores de carbapenemasa (PMID 41451987).
  importPrevalence: 0.01,
  transferMultiplier: 5, // REF_TODO: valor orientativo, verificar (riesgo relativo en traslados interhospitalarios)

  transmission: {
    // CALIBRADO: guantes o bata contaminados en el 10 % de las interacciones con portadores de EPC (PMID 33358930).
    patientToHands: 0.1,
    infectedMultiplier: 1.5, // REF_TODO: valor orientativo, verificar
    // CALIBRADO (ajuste a diana): elegido para que la adquisición sin intervenir caiga en 5–13 por 1.000
    // pacientes-día (PMID 41451987, 25537877). No hay medida directa por contacto.
    handsToPatient: 0.0175,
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
    // CALIBRADO (validado): con los factores de riesgo de la UCI, el 19 % de los colonizados se infecta durante
    // el ingreso (diana 16,5 %, PMID 26899297; 21 % de bacteriemias en UCI, PMID 30688629) y la mediana de
    // colonización a infección es de 3 días (4 días en PMID 30688629).
    infectionPerDay: 0.012,
    relativeRisk: {
      cvc: 2, // REF_TODO: valor orientativo, verificar
      mv: 2.5, // REF_TODO: valor orientativo, verificar
      urinary: 1.5, // REF_TODO: valor orientativo, verificar
      broadAbx: 2, // REF_TODO: valor orientativo, verificar
      surgical: 1.5, // REF_TODO: valor orientativo, verificar
      severity: [0.7, 1, 1.5], // REF_TODO: valor orientativo, verificar
    },
    maxRelativeRisk: 6, // REF_TODO: valor orientativo, verificar (tope conjunto de los factores de riesgo)
    // CALIBRADO: entre el 26 % y el 44 % de las muertes se atribuyen a la resistencia (PMID 24959688);
    // se toma el extremo inferior para no exagerar.
    attributableMortality: 0.26,
    extraLos: { medianDays: 7, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar (prolongación de estancia)
    // CALIBRADO: el 50 % se descoloniza en 3 meses (PMID 29111353) → 1 − 0,5^(1/90) ≈ 0,0077 al día.
    // Coherente con Lübbert 2014 (41 % negativo a los 3 meses, PMID 24679563).
    clearancePerDay: 0.0077,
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
      // PCR de genes de carbapenemasa en el frotis rectal: PMID 22622443 (sensibilidad 97 % frente a 77 %
      // del cultivo; unas 24 h frente a 64–72 h), 27345126 (3 h; especificidad 97 %) y 32142746
      // (sensibilidad 94 %, especificidad 98,6 %).
      pcr: {
        turnaround: { min: 4, max: 24 }, // horas. PMID 22622443, 27345126 (incluye el transporte y la tanda)
        sensitivity: {
          colonized: 0.94, // PMID 32142746, 22622443
          infected: 0.97, // PMID 22622443
        },
        specificity: 0.985, // PMID 32142746
      },
    },
    typing: {
      turnaround: { min: 5 * 24, max: 10 * 24 }, // horas. REF_TODO: valor orientativo, verificar
    },
  },
};
