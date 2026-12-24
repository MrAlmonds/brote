import type { HospitalDef } from '../engine/hospital';

// El hospital sintético en el que pasan todas las misiones: un solo edificio con sus plantas conectadas.
//
//   Planta 5 · Oncohematología (Aspergillus por el aire y Legionella por el agua)
//   Planta 4 · Geriatría (C. difficile)
//   Planta 3 · UCI (KPC)
//   Planta 2 · Medicina interna (SARM)
//   Planta 1 · Cirugía (ISQ)
//   Planta 0 · Vestíbulo, Urgencias y cafetería
//   Sótano −1 · Laboratorio de microbiología y farmacia
//   Sótano −2 · Central de esterilización y mantenimiento
//
// Las plantas comparten presupuesto, horas del equipo de PCI y medidores, se pasan pacientes (traslados y
// reingresos con la alerta de la historia clínica), comparten material móvil y personal que coincide en la
// cafetería. Todos los valores epidemiológicos de este fichero son orientativos.

export const hospital: HospitalDef = {
  floors: [
    { level: -2, unitId: null, areas: ['sterilization', 'maintenance'] },
    { level: -1, unitId: null, areas: ['lab', 'pharmacy', 'radiology'] },
    { level: 0, unitId: null, areas: ['lobby', 'emergency', 'cafeteria'] },
    { level: 1, unitId: 'cirugia-isq', areas: [] },
    { level: 2, unitId: 'medicina-sarm', areas: [] },
    { level: 3, unitId: 'uci-kpc', areas: [] },
    { level: 4, unitId: 'geriatria-cdiff', areas: [] },
    { level: 5, unitId: 'onco-aspergillus', areas: [] },
  ],
  // Fracción de las altas de cada planta que se trasladan a otra en vez de irse a casa.
  flows: [
    { from: 'uci-kpc', to: 'medicina-sarm', prob: 0.4 }, // REF_TODO: valor orientativo, verificar (bajada de nivel asistencial)
    { from: 'uci-kpc', to: 'cirugia-isq', prob: 0.1 }, // REF_TODO: valor orientativo, verificar
    { from: 'cirugia-isq', to: 'uci-kpc', prob: 0.03 }, // REF_TODO: valor orientativo, verificar (complicación posoperatoria)
    { from: 'medicina-sarm', to: 'geriatria-cdiff', prob: 0.06 }, // REF_TODO: valor orientativo, verificar
    { from: 'geriatria-cdiff', to: 'medicina-sarm', prob: 0.04 }, // REF_TODO: valor orientativo, verificar
    { from: 'onco-aspergillus', to: 'uci-kpc', prob: 0.05 }, // REF_TODO: valor orientativo, verificar (neutropenia grave)
    { from: 'onco-aspergillus', to: 'medicina-sarm', prob: 0.05 }, // REF_TODO: valor orientativo, verificar
    { from: 'medicina-sarm', to: 'onco-aspergillus', prob: 0.02 }, // REF_TODO: valor orientativo, verificar
  ],
  // Horas que un traslado espera cama en la planta de destino antes de quedarse donde está (se pierde).
  transferWaitHours: 24, // diseño de juego
  readmission: {
    // CALIBRADO: reingresa el 13,5 % de los pacientes de medicina interna en España (PMID 24679445).
    prob: 0.135,
    days: { min: 3, max: 30 }, // REF_TODO: valor orientativo, verificar
  },
  equipment: {
    devices: ['ultrasound', 'xray', 'ecg'], // diseño de juego
    visitsPerHour: 0.6, // REF_TODO: valor orientativo, verificar (exploraciones por aparato y hora en todo el hospital)
    contaminationProb: 0.2, // REF_TODO: valor orientativo, verificar (el aparato se contamina al explorar a un portador)
    transferProb: 0.03, // REF_TODO: valor orientativo, verificar (coloniza al siguiente paciente si no se limpió)
    disinfection: { routine: 0.4, reinforced: 0.85 }, // REF_TODO: valor orientativo, verificar (limpieza entre pacientes)
    reinforcedCostPerWeek: { euros: 200, hours: 1 }, // diseño de juego
  },
  flu: {
    startDay: 30, // diseño de juego (la temporada empieza a mitad de partida)
    seasonDays: 35, // diseño de juego
    // R0 ≈ transmissionPerDay × infectiousDays ≈ 1,8 sin vacunar (orden de magnitud de la gripe estacional).
    transmissionPerDay: 0.6, // REF_TODO: valor orientativo, verificar (contagio entre el personal, sobre todo en la cafetería)
    seedCases: 3, // diseño de juego
    infectiousDays: 3, // REF_TODO: valor orientativo, verificar
    absenceDays: 4, // REF_TODO: valor orientativo, verificar (días de baja)
    // CALIBRADO: 30,5 % y 29,5 % del personal vacunado en dos hospitales españoles (PMID 26726108 y 31391453).
    vaccinatedFraction: 0.3,
    // CALIBRADO: eficacia del 59 % (IC 95 % 51–67) en adultos de 18 a 65 años (PMID 22032844).
    vaccineEffectiveness: 0.59,
    campaignCoverage: 0.6, // REF_TODO: valor orientativo, verificar (cobertura tras una campaña de vacunación)
    campaignCost: { euros: 1200, hours: 6 }, // diseño de juego
  },
};
