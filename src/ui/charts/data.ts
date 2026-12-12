// Datos derivados para los gráficos de vigilancia. Puro: solo usa lo que expone la vista (lo conocido).

import type { DetectedCase, LabResult } from '../../engine';

export interface HeatGrid {
  beds: string[];
  weeks: number;
  /** counts[fila de cama][semana] */
  counts: number[][];
  max: number;
}

/**
 * Adquisiciones detectadas por cama y semana. La cama es la de la primera muestra positiva
 * (la del caso), y la semana, la de la toma de la muestra.
 */
export function acquisitionGrid(
  cases: readonly DetectedCase[],
  results: readonly LabResult[],
  beds: readonly string[],
  weeks: number,
  ticksPerWeek = 24 * 7,
): HeatGrid {
  const counts = beds.map(() => Array.from({ length: weeks }, () => 0));
  let max = 0;
  for (const c of cases) {
    if (c.kind !== 'carrier' || !c.acquired) continue;
    const r = results.find((x) => x.positive && x.patientId === c.patientId && x.takenTick === c.takenTick);
    const row = r ? beds.indexOf(r.bedId) : -1;
    const w = Math.floor(c.takenTick / ticksPerWeek);
    if (row < 0 || w < 0 || w >= weeks) continue;
    const v = ++counts[row]![w]!;
    if (v > max) max = v;
  }
  return { beds: [...beds], weeks, counts, max };
}

export type SirReading = 'above' | 'below' | 'compatible' | 'none';

/** Lectura de un SIR por su IC: por encima / por debajo si el IC excluye el 1. */
export function readSir(ratio: number, lower: number, upper: number): SirReading {
  if (!Number.isFinite(ratio)) return 'none';
  if (lower > 1) return 'above';
  if (upper < 1) return 'below';
  return 'compatible';
}
