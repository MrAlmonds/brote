import type { PeopleDef } from '../engine/types';

// Las personas de la plantilla (común a todas las plantas del hospital). Nombres sintéticos, solo nombre
// e inicial: nadie identificable.

export const staffPeople: PeopleDef = {
  names: [
    'Nuria R.',
    'Jordi P.',
    'Lucía M.',
    'Marc T.',
    'Aitana G.',
    'Iker S.',
    'Carmen V.',
    'Pau F.',
    'Rocío L.',
    'Óscar B.',
    'Montse C.',
    'Adrià N.',
    'Inés H.',
    'Rubén A.',
    'Laia O.',
    'Hugo D.',
    'Alba E.',
    'Sergi Q.',
    'Noelia J.',
    'Dani K.',
    'Elena U.',
    'Xavi I.',
    'Sara Z.',
    'Raúl Y.',
    'Marta X.',
    'Joan W.',
    'Irene R.',
    'Álex P.',
    'Clara M.',
    'Toni T.',
    'Paula G.',
    'Quim S.',
    'Silvia V.',
    'Biel F.',
    'Nerea L.',
    'Gerard B.',
    'Ainhoa C.',
    'Víctor N.',
    'Mireia H.',
    'Luis A.',
    'Berta O.',
    'Íñigo D.',
    'Judit E.',
    'Pol Q.',
    'Lorena J.',
    'Fran K.',
    'Gemma U.',
    'Unai I.',
  ], // diseño de juego (nombres sintéticos)
  hygieneSpread: 0.15, // REF_TODO: valor orientativo, verificar (variación del cumplimiento entre profesionales)
  gloveReuseFraction: 0.15, // REF_TODO: valor orientativo, verificar (no se cambian los guantes entre pacientes)
  fatigue: {
    // Con la plantilla prevista, 8 h de turno y 16 h de descanso se compensan (8 × 1 = 16 × 0,5).
    perHourOnDuty: 1, // diseño de juego
    recoveryPerHourOff: 0.5, // diseño de juego
    proneSpread: 0.3, // REF_TODO: valor orientativo, verificar
    visibleAbove: 40, // diseño de juego (el equipo nota el cansancio)
  },
  hawthorne: {
    observedShare: 0.1, // diseño de juego (contactos que ve el auditor durante la auditoría)
    // CALIBRADO: Bruchez 2020 (PMID 34368699): en una UCI, 32 % de cumplimiento con observación encubierta
    // frente a 68 % abierta antes de la campaña y 56 % frente a 81 % después (diferencias de 25–36 puntos);
    // coherente con Srigley 2014 (PMID 25002555) y Hagel 2015 (PMID 25903555), unas 3 veces más
    // higienes con el auditor a la vista. Se toma una suma de 0,3; revisar.
    boost: 0.3,
  },
};
