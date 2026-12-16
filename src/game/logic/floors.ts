// Plantas del edificio para la vista y el ascensor. Puro: sin Three.js ni DOM.

import type { FloorView, HospitalView } from '../../engine';

/** Altura de una planta en el diorama (unidades de casilla). */
export const STOREY = 1.6;

/** Cuánto baja el suelo de la calle cuando se mira una planta alta (la planta queda a su altura). */
export const groundDrop = (level: number): number => Math.max(0, level) * STOREY;

/** Plantas de arriba abajo, como en el panel de un ascensor. */
export function floorsTopDown(h: HospitalView): FloorView[] {
  return [...h.floors].sort((a, b) => b.level - a.level);
}

/** Plantas con camas a las que se puede ir (las zonas comunes aún no tienen planta propia en la vista). */
export function navigable(h: HospitalView): FloorView[] {
  return floorsTopDown(h).filter((f) => f.unitId !== null);
}

/** Planta con camas siguiente hacia arriba (+1) o hacia abajo (-1); null si no hay más. */
export function adjacentFloor(h: HospitalView, current: string, dir: 1 | -1): string | null {
  const here = h.floors.find((f) => f.unitId === current);
  if (!here) return null;
  const candidates = h.floors
    .filter((f) => f.unitId !== null && (dir > 0 ? f.level > here.level : f.level < here.level))
    .sort((a, b) => (dir > 0 ? a.level - b.level : b.level - a.level));
  return candidates[0]?.unitId ?? null;
}

/** Nivel de la planta de una unidad (0 si no está en el edificio). */
export function levelOf(h: HospitalView | null, unitId: string): number {
  return h?.floors.find((f) => f.unitId === unitId)?.level ?? 0;
}

/** Rótulo corto del botón del ascensor: S para el sótano, B para la planta baja, el número para las demás. */
export function floorKey(level: number): string {
  if (level < 0) return level === -1 ? 'S' : `S${-level}`;
  if (level === 0) return 'B';
  return String(level);
}
