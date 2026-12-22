import type { StaffingDef } from '../../engine/types';
import { staffPeople } from '../people';

// Plantilla y conducta asistencial de la UCI de 12 camas.
// ⚠️ Valores orientativos sin fuente verificada (REF_TODO): el autor debe revisarlos.

export const uciStaffing: StaffingDef = {
  // Tres turnos de 8 h: mañana, tarde y noche.
  shifts: [
    { startHour: 7, nurse: 5, doctor: 2, aux: 3, cleaner: 1 }, // REF_TODO: valor orientativo, verificar
    { startHour: 15, nurse: 5, doctor: 1, aux: 3, cleaner: 1 }, // REF_TODO: valor orientativo, verificar
    { startHour: 23, nurse: 4, doctor: 1, aux: 2, cleaner: 0 }, // REF_TODO: valor orientativo, verificar
  ],
  contactsPerPatientHour: {
    nurse: 1.5, // REF_TODO: valor orientativo, verificar
    aux: 0.6, // REF_TODO: valor orientativo, verificar
    doctor: 0.25, // REF_TODO: valor orientativo, verificar
  },
  nightHours: [0, 6], // diseño de juego (franja nocturna)
  nightFactor: 0.6, // REF_TODO: valor orientativo, verificar
  doctorRoundHours: [9, 13], // diseño de juego (pase de visita de mañana)
  doctorRoundFactor: 3, // REF_TODO: valor orientativo, verificar (concentración de contactos médicos en el pase de visita)
  severityFactor: [0.8, 1, 1.3], // REF_TODO: valor orientativo, verificar
  mechanicalVentilationFactor: 1.3, // REF_TODO: valor orientativo, verificar
  compliance: {
    // Momentos OMS 1–2 (antes) y 3–5 (después).
    before: { nurse: 0.5, aux: 0.45, doctor: 0.4 }, // REF_TODO: valor orientativo, verificar
    after: { nurse: 0.65, aux: 0.6, doctor: 0.55 }, // REF_TODO: valor orientativo, verificar
  },
  ppeCompliance: 0.7, // REF_TODO: valor orientativo, verificar
  workloadReference: 2, // diseño de juego (pacientes por enfermera sin penalización)
  workloadPenalty: 0.1, // REF_TODO: valor orientativo, verificar
  fatiguePenalty: 0.35, // REF_TODO: valor orientativo, verificar
  routineCleaningHour: 10, // diseño de juego
  terminalCleaning: {
    baseline: 0.495, // Carling 2010, PMID 20081531 (27 UCI: 49,5 % de los puntos marcados)
    withFeedback: 0.82, // Carling 2010, PMID 20081531 (82 % tras varios ciclos de enseñar los resultados)
  },
  people: staffPeople,
};
