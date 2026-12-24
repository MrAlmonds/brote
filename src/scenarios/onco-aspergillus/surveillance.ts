import type { SurveillanceDef } from '../../engine/types';
import { cirugiaSurveillance } from '../cirugia-isq/surveillance';

// Vigilancia de la planta de oncohematología. ⚠️ Valores orientativos sin fuente verificada (REF_TODO).

export const oncoSurveillance: SurveillanceDef = {
  ...cirugiaSurveillance,
  referenceRates: {
    acquisition: 3, // REF_TODO: valor orientativo, verificar (adquisiciones por 1.000 pacientes-día)
    infection: 1.5, // REF_TODO: valor orientativo, verificar (infecciones adquiridas por 1.000 pacientes-día)
  },
  referenceHospitals: {
    ...cirugiaSurveillance.referenceHospitals,
    patientDays: { min: 900, max: 3500 }, // plantas de 12 a 40 camas. REF_TODO: valor orientativo, verificar
  },
};
