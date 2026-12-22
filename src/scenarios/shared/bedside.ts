import type { BedsideDef } from '../../engine/types';

// Herramientas a pie de cama del equipo de control de infecciones, comunes a todas las plantas. Los costes son de
// diseño; los efectos llevan su fuente o REF_TODO. El punto de partida de la limpieza es de cada planta (staffing.ts).

export const bedside: BedsideDef = {
  cleaning: {
    // Carling 2008 (PMID 18171180), 23 hospitales: grifos y mesas auxiliares, más del 75 %; interruptores y
    // tiradores, menos del 30 %; teléfono, timbre y barandillas, de forma irregular. El resumen no da más cifras.
    points: {
      tap: 0.8, // Carling 2008, PMID 18171180 (lavabos, > 75 %)
      table: 0.8, // Carling 2008, PMID 18171180 (mesas auxiliares, > 75 %)
      rail: 0.5, // Carling 2008, PMID 18171180 (barandillas, irregular)
      call: 0.5, // Carling 2008, PMID 18171180 (timbre, irregular)
      phone: 0.5, // Carling 2008, PMID 18171180 (teléfono, irregular)
      locker: 0.5, // REF_TODO: valor orientativo, verificar (mesilla)
      chair: 0.45, // REF_TODO: valor orientativo, verificar (sillón)
      pole: 0.4, // REF_TODO: valor orientativo, verificar (palo de gotero)
      switch: 0.25, // Carling 2008, PMID 18171180 (interruptores, < 30 %)
      door: 0.25, // Carling 2008, PMID 18171180 (tiradores, < 30 %)
    },
    checkWindowHours: 24, // diseño de juego
    gainPerCheck: 0.3, // REF_TODO: valor orientativo, verificar (Carling 2010 llegó al 82 % tras varios ciclos)
    halfLifeDays: 28, // REF_TODO: valor orientativo, verificar (sin comprobaciones, la mejora se pierde)
  },
  coaching: {
    // Fuller 2012 (ensayo FIT, PMID 23110040): observar a una persona 20 minutos y comentarlo en el momento, en
    // ciclos de cuatro semanas, subió el cumplimiento 13–18 puntos en las UCI que lo aplicaron y 10–13 en geriatría.
    boost: 0.15, // Fuller 2012, PMID 23110040 (13–18 puntos en UCI y 10–13 en geriatría, por protocolo)
    gainPerSession: 0.5, // REF_TODO: valor orientativo, verificar
    halfLifeDays: 28, // REF_TODO: valor orientativo, verificar (el ensayo repetía el ciclo cada 4 semanas)
    contacts: 3, // diseño de juego
    maxHours: 3, // diseño de juego
    maxContacts: 5, // diseño de juego (los 20 minutos del ensayo no dan para más)
    praiseMorale: 1, // diseño de juego (en el ensayo, el pleno se felicitaba con un certificado)
  },
  swab: {
    turnaround: { min: 48, max: 72 }, // REF_TODO: valor orientativo, verificar (cultivo del entorno)
    sensitivity: 0.8, // REF_TODO: valor orientativo, verificar
    fullAt: 0.3, // REF_TODO: valor orientativo, verificar (nivel desde el que ya no se escapa por poca carga)
  },
  costs: {
    checkCleaning: { euros: 10, hours: 0.5 }, // diseño de juego (gel, linterna y repasar lo que falte)
    coachStaff: { euros: 0, hours: 0.5 }, // diseño de juego (20 minutos mirando y otro rato hablando)
    inspectLine: { euros: 0, hours: 0.25 }, // diseño de juego
    swab: { euros: 40, hours: 0.25 }, // diseño de juego
  },
};
