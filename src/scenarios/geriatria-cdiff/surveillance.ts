import type { SurveillanceDef } from '../../engine/types';

// Vigilancia de la unidad de geriatría. ⚠️ Valores orientativos sin fuente verificada (REF_TODO).

export const geriatriaSurveillance: SurveillanceDef = {
  acquiredAfterHours: 48, // criterio de caso adquirido en la unidad (> 48 h tras el ingreso)
  negativeValidDays: 7, // diseño de juego
  referenceRates: {
    acquisition: 1.5, // REF_TODO: valor orientativo, verificar (portadores adquiridos por 1.000 pacientes-día)
    infection: 0.8, // REF_TODO: valor orientativo, verificar (infecciones por C. difficile adquiridas por 1.000 pacientes-día)
  },
  referenceHospitals: {
    count: 40, // diseño de juego (hospitales simulados en el funnel plot)
    patientDays: { min: 1000, max: 4500 }, // unidades de 15 a 55 camas en el periodo. REF_TODO: valor orientativo, verificar
    overdispersionShape: 8, // REF_TODO: valor orientativo, verificar
  },
  // Diseño de juego: aquí lo que se ve son las infecciones con diarrea, así que la alerta mira esas.
  defaultAlertRule: { method: 'threshold', metric: 'infection', alpha: 0.05, minCases: 2 },
};
