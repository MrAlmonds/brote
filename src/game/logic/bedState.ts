// Estado visual de una cama a partir de lo CONOCIDO (nunca del estado real). Puro.

import type { BedView, PathogenId } from '../../engine';

export type BedVisualState = 'empty' | 'closed' | 'unknown' | 'negative' | 'colonized' | 'infected';

export interface BedVisual {
  state: BedVisualState;
  /** Hay muestras en el laboratorio pendientes de resultado. */
  pending: boolean;
}

export function bedVisual(bed: BedView, pathogen: PathogenId): BedVisual {
  const p = bed.patient;
  let state: BedVisualState;
  if (!bed.open && !p) state = 'closed';
  else if (!p) state = 'empty';
  else state = p.known[pathogen] ?? 'unknown';
  return { state, pending: (p?.pendingSamples ?? 0) > 0 };
}
