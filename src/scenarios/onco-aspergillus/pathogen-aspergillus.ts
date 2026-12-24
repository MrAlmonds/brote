import type { PathogenDef } from '../../engine/types';

// Aspergillus fumigatus y la aspergilosis invasora en una planta de oncohematología.
//
// Rasgos del modelo: NO se transmite de persona a persona. Se respira. Por eso todos los parámetros de
// contacto, manos, entorno de la cama y desagües son cero: lavarse las manos no evita una aspergilosis.
// Lo que la evita es que no haya esporas donde respira el paciente (obra sellada, ambiente protegido).
// La adquisición la resuelve `src/engine/building.ts` con el nivel de esporas del aire.
//
// El motor pasa siempre por un estado de «colonizado» antes de la infección. En Aspergillus eso no es una
// colonización que se contagie: representa la inhalación y el periodo hasta que la enfermedad se declara.

export const aspergillus: PathogenDef = {
  id: 'aspergillus',
  // Nadie «ingresa colonizado» por Aspergillus en el sentido del juego: todo lo que pasa, pasa dentro.
  importPrevalence: 0, // diseño del escenario
  transferMultiplier: 1, // diseño del escenario

  transmission: {
    // Todo a cero: no hay transmisión cruzada. El riesgo viene del aire (building.ts).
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

  // Las manos y la bata no hacen nada contra una espora que ya está en el aire.
  handHygieneEfficacy: { alcoholRub: 0, soapAndWater: 0 },
  ppeEfficacy: 0,
  cleaningEfficacy: { routine: 0, reinforced: 0, terminal: 0, uv: 0 },

  progression: {
    // Diseño de juego: una vez inhalada, la enfermedad invasora tarda días en declararse. El riesgo real
    // depende sobre todo de la inmunodepresión, que aquí entra por `severity` y por el filtro del aire.
    infectionPerDay: 0.12, // REF_TODO: valor orientativo, verificar
    relativeRisk: {
      cvc: 1, // diseño del escenario (la vía no tiene que ver con el aire)
      mv: 1, // diseño del escenario
      urinary: 1, // diseño del escenario
      broadAbx: 1.2, // REF_TODO: valor orientativo, verificar (antibiótico de amplio espectro y fiebre persistente)
      surgical: 1, // diseño del escenario
      severity: [0.6, 1, 1.8], // REF_TODO: valor orientativo, verificar (la neutropenia profunda está en la gravedad 3)
    },
    maxRelativeRisk: 4, // diseño de juego
    // CALIBRADO: la letalidad de la aspergilosis invasora nosocomial en pacientes con enfermedad hematológica
    // fue del 57,6 % en una revisión sistemática de 53 brotes (PMID 16713019).
    attributableMortality: 0.576,
    extraLos: { medianDays: 14, sigma: 0.6 }, // REF_TODO: valor orientativo, verificar
    // Quien no enferma, deja de estar colonizado: el hongo no se queda de inquilino como una bacteria.
    clearancePerDay: 0.08, // diseño del escenario
  },

  decolonization: { successProb: 0, delayDays: 1 }, // diseño del escenario: no se descoloniza

  lab: {
    clinical: {
      requestProbOnInfection: 0.9, // REF_TODO: valor orientativo, verificar
      collectionDelay: { min: 6, max: 24 }, // horas. REF_TODO: valor orientativo, verificar
      turnaround: { min: 24, max: 72 }, // horas. REF_TODO: valor orientativo, verificar (cultivo y galactomanano)
      sensitivity: 0.8, // REF_TODO: valor orientativo, verificar
      backgroundPerPatientDay: 0.05, // REF_TODO: valor orientativo, verificar
      backgroundSensitivityColonized: 0.1, // REF_TODO: valor orientativo, verificar
    },
    screening: {
      // El «cribado» aquí es el galactomanano en sangre del paciente de alto riesgo, una o dos veces por semana.
      site: 'blood',
      turnaround: { min: 12, max: 48 }, // horas. REF_TODO: valor orientativo, verificar
      sensitivity: {
        // CALIBRADO: el galactomanano como cribado semanal tiene sensibilidad del 92 % y especificidad del 90 %
        // en pacientes hematológicos de alto riesgo (metaanálisis, PMID 26157047). Antes de la enfermedad
        // invasora rinde menos, así que el estado «colonizado» se queda por debajo.
        colonized: 0.5,
        infected: 0.92,
      },
      specificity: 0.9,
      pcr: {
        turnaround: { min: 6, max: 24 }, // horas. REF_TODO: valor orientativo, verificar
        sensitivity: {
          // CALIBRADO: la PCR rinde menos que el galactomanano como cribado (84 % de sensibilidad y 76 % de
          // especificidad; PMID 26157047). Aquí la PCR es más rápida y más cara, pero no es mejor prueba.
          colonized: 0.45,
          infected: 0.84,
        },
        specificity: 0.76,
      },
    },
    typing: {
      turnaround: { min: 5 * 24, max: 10 * 24 }, // horas. REF_TODO: valor orientativo, verificar
    },
  },
};
