// Estado visual de una cama a partir de lo CONOCIDO (nunca del estado real). Puro.

import type { BedView, BundleId, PathogenId } from '../../engine';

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

/** Cómo se ve cada bundle en la cama: cumplido o no, y null si el paciente no lleva ese dispositivo. */
export interface BundleVisual {
  /** Ventilación mecánica: cabecero elevado a 30° (cumplido) o plano. */
  headOfBed: 'raised' | 'flat' | null;
  /** Sonda vesical: bolsa colgada por debajo de la cama sin tocar el suelo, o en el suelo. */
  urineBag: 'hung' | 'floor' | null;
  /** Catéter venoso central: apósito limpio y fechado, o despegado. */
  cvcDressing: 'clean' | 'worn' | null;
}

export const NO_BUNDLES: BundleVisual = { headOfBed: null, urineBag: null, cvcDressing: null };

/**
 * Los dispositivos son lo que se sabe del paciente y el bundle es lo que ha decidido el jugador: la cama
 * enseña cómo se cuida con esa decisión, nunca el riesgo real ni si el paciente se infectará.
 */
export function bundleVisual(
  devices: { cvc: boolean; urinary: boolean; mv: boolean } | null,
  bundles: Record<BundleId, { active: boolean }>,
): BundleVisual {
  if (!devices) return NO_BUNDLES;
  return {
    headOfBed: devices.mv ? (bundles.mv.active ? 'raised' : 'flat') : null,
    urineBag: devices.urinary ? (bundles.urinary.active ? 'hung' : 'floor') : null,
    cvcDressing: devices.cvc ? (bundles.cvc.active ? 'clean' : 'worn') : null,
  };
}
