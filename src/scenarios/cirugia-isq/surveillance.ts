import type { SurveillanceDef } from '../../engine/types';

// Vigilancia de la planta de cirugía. ⚠️ Valores orientativos sin fuente verificada (REF_TODO).

export const cirugiaSurveillance: SurveillanceDef = {
  acquiredAfterHours: 48, // criterio de caso adquirido en la unidad (> 48 h tras el ingreso)
  negativeValidDays: 7, // diseño de juego
  referenceRates: {
    acquisition: 4, // REF_TODO: valor orientativo, verificar (portadores nasales adquiridos por 1.000 pacientes-día)
    infection: 1.2, // REF_TODO: valor orientativo, verificar (infecciones de sitio quirúrgico adquiridas por 1.000 pacientes-día)
  },
  referenceHospitals: {
    count: 40, // diseño de juego (hospitales simulados en el funnel plot)
    patientDays: { min: 1500, max: 6000 }, // plantas de 20 a 70 camas en el periodo. REF_TODO: valor orientativo, verificar
    overdispersionShape: 8, // REF_TODO: valor orientativo, verificar
  },
  // Diseño de juego: regla de alerta inicial, que el jugador puede cambiar.
  defaultAlertRule: { method: 'threshold', metric: 'infection', alpha: 0.05, minCases: 2 },
};
