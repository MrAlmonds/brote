import type { SurveillanceDef } from '../../engine/types';

// Vigilancia de la UCI. ⚠️ Valores orientativos sin fuente verificada (REF_TODO).

export const uciSurveillance: SurveillanceDef = {
  // Criterio habitual de infección relacionada con la asistencia: > 48 h tras el ingreso.
  acquiredAfterHours: 48, // criterio de caso adquirido en la unidad (> 48 h tras el ingreso)
  negativeValidDays: 7, // diseño de juego (un frotis negativo se da por bueno una semana)
  referenceRates: {
    acquisition: 2, // REF_TODO: valor orientativo, verificar (casos adquiridos de EPC detectados por 1.000 pacientes-día)
    infection: 0.5, // REF_TODO: valor orientativo, verificar (infecciones por EPC adquiridas por 1.000 pacientes-día)
  },
  referenceHospitals: {
    count: 40, // diseño de juego (hospitales simulados en el funnel plot)
    patientDays: { min: 600, max: 6000 }, // UCIs de 6 a 20 camas en el periodo. REF_TODO: valor orientativo, verificar
    overdispersionShape: 8, // REF_TODO: valor orientativo, verificar (heterogeneidad entre hospitales)
  },
  // Diseño de juego: regla de alerta inicial, que el jugador puede cambiar.
  defaultAlertRule: { method: 'threshold', metric: 'acquisition', alpha: 0.05, minCases: 2 },
};
