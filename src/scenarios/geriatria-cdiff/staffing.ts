import type { StaffingDef } from '../../engine/types';
import { staffPeople } from '../people';

// Plantilla y conducta asistencial de una unidad de geriatría de 24 camas.
// ⚠️ Valores orientativos sin fuente verificada (REF_TODO): el autor debe revisarlos.

export const geriatriaStaffing: StaffingDef = {
  shifts: [
    { startHour: 7, nurse: 4, doctor: 2, aux: 5, cleaner: 1 }, // REF_TODO: valor orientativo, verificar
    { startHour: 15, nurse: 4, doctor: 1, aux: 4, cleaner: 1 }, // REF_TODO: valor orientativo, verificar
    { startHour: 23, nurse: 2, doctor: 1, aux: 2, cleaner: 0 }, // REF_TODO: valor orientativo, verificar
  ],
  contactsPerPatientHour: {
    nurse: 1.1, // REF_TODO: valor orientativo, verificar
    aux: 1, // REF_TODO: valor orientativo, verificar (higiene y movilización de pacientes dependientes)
    doctor: 0.15, // REF_TODO: valor orientativo, verificar
  },
  nightHours: [0, 6], // diseño de juego (franja nocturna)
  nightFactor: 0.5, // REF_TODO: valor orientativo, verificar
  doctorRoundHours: [9, 13], // diseño de juego (pase de visita de mañana)
  doctorRoundFactor: 3, // REF_TODO: valor orientativo, verificar
  severityFactor: [0.8, 1, 1.3], // REF_TODO: valor orientativo, verificar
  mechanicalVentilationFactor: 1, // diseño del escenario (sin ventilación mecánica)
  compliance: {
    before: { nurse: 0.4, aux: 0.35, doctor: 0.3 }, // REF_TODO: valor orientativo, verificar
    after: { nurse: 0.55, aux: 0.5, doctor: 0.45 }, // REF_TODO: valor orientativo, verificar
  },
  ppeCompliance: 0.6, // REF_TODO: valor orientativo, verificar
  workloadReference: 6, // diseño de juego (pacientes por enfermera sin penalización)
  workloadPenalty: 0.05, // REF_TODO: valor orientativo, verificar
  fatiguePenalty: 0.35, // REF_TODO: valor orientativo, verificar
  routineCleaningHour: 10, // diseño de juego
  terminalCleaning: {
    baseline: 0.6, // Mitchell 2019, PMID 30858014 (ensayo REACH: 55 % en baños y 64 % en habitaciones)
    withFeedback: 0.81, // Mitchell 2019, PMID 30858014 (REACH: 76 % en baños y 86 % en habitaciones)
  },
  people: staffPeople,
};
