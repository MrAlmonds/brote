import type { PathogenDef } from '../../engine/types';

// Legionella pneumophila y la neumonía nosocomial por el agua caliente del edificio.
//
// Rasgos del modelo: tampoco se transmite de persona a persona. Se respira el aerosol de la ducha o del
// grifo. Igual que con el Aspergillus, todos los parámetros de contacto son cero y la adquisición la
// resuelve `src/engine/building.ts`, con el nivel de la red de agua caliente.
//
// El paso por «colonizado» del motor representa aquí la incubación (de dos a diez días), no un portador.

export const legionella: PathogenDef = {
  id: 'legionella',
  importPrevalence: 0, // diseño del escenario: lo que se coge, se coge en este edificio
  transferMultiplier: 1, // diseño del escenario

  transmission: {
    patientToHands: 0,
    infectedMultiplier: 1,
    handsToPatient: 0,
    environmentToHands: 0,
    environmentToPatientPerDay: 0,
    sheddingPerDay: 0,
    surfaceHalfLifeDays: 1,
    sinkSeedingPerDay: 0,
    sinkToPatientPerDay: 0,
    sinkHalfLifeDays: 1,
    broadAbxSusceptibility: 1,
  },

  handHygieneEfficacy: { alcoholRub: 0, soapAndWater: 0 },
  ppeEfficacy: 0,
  cleaningEfficacy: { routine: 0, reinforced: 0, terminal: 0, uv: 0 },

  progression: {
    // La incubación de la enfermedad del legionario es de dos a diez días: aquí, un riesgo diario alto que
    // la declara en esa ventana. REF_TODO: valor orientativo, verificar.
    infectionPerDay: 0.3,
    relativeRisk: {
      cvc: 1, // diseño del escenario
      mv: 1.2, // REF_TODO: valor orientativo, verificar
      urinary: 1, // diseño del escenario
      broadAbx: 1, // diseño del escenario
      surgical: 1, // diseño del escenario
      severity: [0.7, 1, 1.6], // REF_TODO: valor orientativo, verificar
    },
    maxRelativeRisk: 3, // diseño de juego
    // CALIBRADO: la neumonía por Legionella de adquisición hospitalaria tiene una letalidad del 28 %
    // (PMID 17564984); en la vigilancia europea de todos los casos fue del 8,2 % (PMID 16371692), más baja
    // porque incluye los casos comunitarios y de viaje.
    attributableMortality: 0.28,
    extraLos: { medianDays: 10, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar
    clearancePerDay: 0.1, // diseño del escenario (quien no enferma en la ventana, no enferma)
  },

  decolonization: { successProb: 0, delayDays: 1 }, // diseño del escenario

  lab: {
    clinical: {
      // La neumonía por Legionella se busca con antígeno en orina: resultado el mismo día.
      requestProbOnInfection: 0.85, // REF_TODO: valor orientativo, verificar
      collectionDelay: { min: 2, max: 12 }, // horas. REF_TODO: valor orientativo, verificar
      turnaround: { min: 2, max: 8 }, // horas. REF_TODO: valor orientativo, verificar (antígeno en orina)
      sensitivity: 0.8, // REF_TODO: valor orientativo, verificar (serogrupo 1)
      backgroundPerPatientDay: 0.02, // REF_TODO: valor orientativo, verificar
      backgroundSensitivityColonized: 0.02, // REF_TODO: valor orientativo, verificar
    },
    screening: {
      // No se criba a los pacientes buscando Legionella: se vigila el agua. Estos números están para que el
      // motor tenga qué leer; el cribado de la planta es el del microorganismo de contacto.
      site: 'urine',
      turnaround: { min: 2, max: 8 }, // horas. diseño del escenario
      sensitivity: { colonized: 0.05, infected: 0.8 }, // diseño del escenario
      specificity: 0.99, // diseño del escenario
      pcr: {
        turnaround: { min: 2, max: 6 }, // horas. diseño del escenario
        sensitivity: { colonized: 0.1, infected: 0.9 }, // diseño del escenario
        specificity: 0.99, // diseño del escenario
      },
    },
    typing: {
      turnaround: { min: 7 * 24, max: 14 * 24 }, // horas. REF_TODO: valor orientativo, verificar
    },
  },
};
