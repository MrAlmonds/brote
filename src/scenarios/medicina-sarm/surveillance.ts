import type { SurveillanceDef } from '../../engine/types';

// Vigilancia de la planta de medicina. ⚠️ Valores orientativos sin fuente verificada (REF_TODO).

export const medicinaSurveillance: SurveillanceDef = {
  acquiredAfterHours: 48, // criterio de caso adquirido en la unidad (> 48 h tras el ingreso)
  negativeValidDays: 7, // diseño de juego
  referenceRates: {
    acquisition: 1.5, // REF_TODO: valor orientativo, verificar (casos adquiridos de SARM por 1.000 pacientes-día)
    infection: 0.3, // REF_TODO: valor orientativo, verificar (infecciones por SARM adquiridas por 1.000 pacientes-día)
  },
  referenceHospitals: {
    count: 40, // diseño de juego (hospitales simulados en el funnel plot)
    patientDays: { min: 1500, max: 6000 }, // plantas de 20 a 70 camas en el periodo. REF_TODO: valor orientativo, verificar
    overdispersionShape: 8, // REF_TODO: valor orientativo, verificar
  },
  // Diseño de juego: regla de alerta inicial, que el jugador puede cambiar.
  defaultAlertRule: { method: 'threshold', metric: 'acquisition', alpha: 0.05, minCases: 2 },
};
