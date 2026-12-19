// Estado visual de una cama a partir de lo CONOCIDO (nunca del estado real). Puro.

import type { BedView, BundleId, ParsedMap, PathogenId } from '../../engine';
import type { BedLayout } from './layout';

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

/** Color del mapa de calor por estado conocido (las camas vacías o cerradas no se pintan). */
export const HEAT_COLOR: Partial<Record<BedVisualState, string>> = {
  unknown: '#4e5068',
  negative: '#2f9e6c',
  colonized: '#ff6a2c',
  infected: '#d23a3a',
};

/** Zona del mapa de calor de una cama: el box entero, o un rectángulo alrededor en la sala abierta. */
export function heatRect(
  b: BedLayout,
  rooms: ParsedMap['rooms'],
): { x: number; y: number; w: number; h: number } {
  const room = rooms.find((r) => r.id === b.roomId);
  if (room && room.kind === 'single')
    return { x: room.rect.x, y: room.rect.y, w: room.rect.w, h: room.rect.h };
  return { x: b.x - 1, y: b.y - (b.headDown ? 1 : 0), w: 3, h: 2 };
}
