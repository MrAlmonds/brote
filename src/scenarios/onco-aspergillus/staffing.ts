import { cirugiaStaffing } from '../cirugia-isq/staffing';
import type { StaffingDef } from '../../engine/types';

// Plantilla de una planta de oncohematología de 16 camas: menos camas que cirugía, pero más carga por
// cama (quimioterapia, neutropenia, aislamientos). La conducta asistencial —cumplimiento, EPI, fatiga— es
// la misma del resto del hospital, que ya está calibrada; aquí solo cambian los turnos y la carga.

export const oncoStaffing: StaffingDef = {
  ...cirugiaStaffing,
  shifts: [
    { startHour: 7, nurse: 5, doctor: 2, aux: 4, cleaner: 2 }, // REF_TODO: valor orientativo, verificar
    { startHour: 15, nurse: 4, doctor: 1, aux: 3, cleaner: 1 }, // REF_TODO: valor orientativo, verificar
    { startHour: 23, nurse: 3, doctor: 1, aux: 2, cleaner: 0 }, // REF_TODO: valor orientativo, verificar
  ],
  workloadReference: 4, // diseño de juego (pacientes por enfermera sin penalización)
  severityFactor: [0.9, 1, 1.4], // REF_TODO: valor orientativo, verificar
};
