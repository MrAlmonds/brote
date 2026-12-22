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
    // CALIBRADO (dentro del intervalo): 5,5 entradas por paciente y hora, el 45 % de enfermería, y se toca al
    // paciente en el 45 % (PMID 23240264): 1,1 contactos, o 1,9 si se cuenta su entorno; aquí, con auxiliares.
    nurse: 1.2,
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
    // CALIBRADO (dentro del intervalo): entre el 32 % con observación encubierta (PMID 34368699) y el 59,6 % de media
    // en 61 estudios de UCI con alguien mirando (PMID 31219838); más bajo antes que después (PMID 20088678).
    // Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,75 veces (PMID 31219838).
    before: { nurse: 0.5, aux: 0.45, doctor: 0.38 },
    // CALIBRADO (dentro del intervalo): entre el 32 % con observación encubierta (PMID 34368699) y el 59,6 % de media
    // en 61 estudios de UCI con alguien mirando (PMID 31219838); más bajo antes que después (PMID 20088678).
    // Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,75 veces (PMID 31219838).
    after: { nurse: 0.65, aux: 0.6, doctor: 0.49 },
  },
  // CALIBRADO: bata en el 74,3 % y guantes en el 80,1 % de las entradas (PMID 24521583); se toma el más bajo.
  ppeCompliance: 0.74,
  workloadReference: 2, // diseño de juego (pacientes por enfermera sin penalización)
  // CALIBRADO (dentro del intervalo): al doblar las oportunidades por hora, la OR de incumplir es 1,3–2,1
  // (PMID 10068358), entre un 13 % y un 35 % menos de cumplimiento, repartido por paciente de más.
  workloadPenalty: 0.1,
  fatiguePenalty: 0.35, // REF_TODO: valor orientativo, verificar
  routineCleaningHour: 10, // diseño de juego
  terminalCleaning: {
    baseline: 0.495, // Carling 2010, PMID 20081531 (27 UCI: 49,5 % de los puntos marcados)
    withFeedback: 0.82, // Carling 2010, PMID 20081531 (82 % tras varios ciclos de enseñar los resultados)
  },
  people: staffPeople,
};
