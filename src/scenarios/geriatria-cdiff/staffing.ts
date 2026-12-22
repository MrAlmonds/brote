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
    // CALIBRADO (dentro del intervalo): 5,5 entradas por paciente y hora, el 45 % de enfermería, y se toca al
    // paciente en el 45 % (PMID 23240264): 1,1 contactos, o 1,9 si se cuenta su entorno; aquí, con auxiliares.
    nurse: 1.1,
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
    // CALIBRADO (dentro del intervalo): Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que
    // después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358);
    // médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678).
    before: { nurse: 0.4, aux: 0.35, doctor: 0.28 },
    // CALIBRADO (dentro del intervalo): Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que
    // después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358);
    // médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678).
    after: { nurse: 0.55, aux: 0.5, doctor: 0.39 },
  },
  // CALIBRADO: bata en el 74,3 % y guantes en el 80,1 % de las entradas (PMID 24521583); se toma el más bajo.
  ppeCompliance: 0.74,
  workloadReference: 6, // diseño de juego (pacientes por enfermera sin penalización)
  // CALIBRADO (dentro del intervalo): al doblar las oportunidades por hora, la OR de incumplir es 1,3–2,1
  // (PMID 10068358), entre un 13 % y un 35 % menos de cumplimiento, repartido por paciente de más.
  workloadPenalty: 0.05,
  fatiguePenalty: 0.35, // REF_TODO: valor orientativo, verificar
  routineCleaningHour: 10, // diseño de juego
  terminalCleaning: {
    baseline: 0.6, // Mitchell 2019, PMID 30858014 (ensayo REACH: 55 % en baños y 64 % en habitaciones)
    withFeedback: 0.81, // Mitchell 2019, PMID 30858014 (REACH: 76 % en baños y 86 % en habitaciones)
  },
  people: staffPeople,
};
