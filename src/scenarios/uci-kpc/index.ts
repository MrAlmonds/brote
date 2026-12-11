import type { ScenarioDef } from '../../engine/types';
import { uciMap } from './map';

// Escenario 1: UCI – enterobacteria productora de carbapenemasa (KPC).
// Los parámetros de transmisión, laboratorio y eventos se añaden en los hitos H2–H5.
// Todos los valores sin fuente verificada están marcados REF_TODO para que el autor los revise.

export const uciKpc: ScenarioDef = {
  id: 'uci-kpc',
  durationDays: 84, // 12 semanas (SPEC §8).
  map: uciMap,
  initialOccupancy: 0.8, // REF_TODO: valor orientativo, verificar (ocupación inicial típica de UCI).
  services: [
    {
      id: 'icu',
      // Con estancia media ≈ 5,5 días (mediana 4, sigma 0,8), 1,8 llegadas/día dan ≈ 10 camas ocupadas de 12.
      admissionsPerDay: 1.8, // REF_TODO: valor orientativo, verificar
      los: { medianDays: 4, sigma: 0.8 }, // REF_TODO: valor orientativo, verificar
      baselineMortality: 0.12, // REF_TODO: valor orientativo, verificar (mortalidad bruta en UCI no atribuible)
      severityWeights: [0.3, 0.45, 0.25], // REF_TODO: valor orientativo, verificar
      deviceProb: {
        cvc: 0.6, // REF_TODO: valor orientativo, verificar
        urinary: 0.8, // REF_TODO: valor orientativo, verificar
        mv: 0.45, // REF_TODO: valor orientativo, verificar
      },
      abxProb: 0.6, // REF_TODO: valor orientativo, verificar
      broadAbxProb: 0.5, // REF_TODO: valor orientativo, verificar (fracción de amplio espectro entre los tratados)
      surgicalProb: 0.25, // REF_TODO: valor orientativo, verificar
      transferInProb: 0.1, // REF_TODO: valor orientativo, verificar
    },
  ],
  pathogens: [
    {
      id: 'kpc',
      importPrevalence: 0.01, // REF_TODO: valor orientativo, verificar (colonización por EPC al ingreso)
      transferMultiplier: 5, // REF_TODO: valor orientativo, verificar
    },
  ],
};
