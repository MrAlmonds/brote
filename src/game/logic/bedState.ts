// Estado visual de una cama a partir de lo CONOCIDO (nunca del estado real). Puro.

import type { BedView, PathogenId } from '../../engine';
import type { PaletteKey } from '../sprites/palette';

export type BedVisualState = 'empty' | 'closed' | 'unknown' | 'negative' | 'colonized' | 'infected';

export interface BedVisual {
  state: BedVisualState;
  /** Hay muestras en el laboratorio pendientes de resultado. */
  pending: boolean;
  color: PaletteKey;
}

const COLOR: Record<BedVisualState, PaletteKey> = {
  empty: 'metal',
  closed: 'redDark',
  unknown: 'metal',
  negative: 'green',
  colonized: 'red',
  infected: 'redDark',
};

export function bedVisual(bed: BedView, pathogen: PathogenId): BedVisual {
  const p = bed.patient;
  let state: BedVisualState;
  if (!bed.open && !p) state = 'closed';
  else if (!p) state = 'empty';
  else state = p.known[pathogen] ?? 'unknown';
  return { state, pending: (p?.pendingSamples ?? 0) > 0, color: COLOR[state] };
}
