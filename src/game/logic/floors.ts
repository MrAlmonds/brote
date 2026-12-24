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

const AREA = 'area:';

/** Identificador de una planta para la vista: la unidad, o el nivel si son zonas comunes. */
export const floorId = (f: Pick<FloorView, 'unitId' | 'level'>): string => f.unitId ?? `${AREA}${f.level}`;

/** Nivel de una planta de zonas comunes a partir de su identificador; null si es una unidad. */
export const areaLevel = (id: string): number | null =>
  id.startsWith(AREA) ? Number(id.slice(AREA.length)) : null;

/** Planta siguiente hacia arriba (+1) o hacia abajo (-1); null si no hay más. */
export function adjacentFloor(h: HospitalView, current: string, dir: 1 | -1): string | null {
  const here = h.floors.find((f) => floorId(f) === current);
  if (!here) return null;
  const next = h.floors
    .filter((f) => (dir > 0 ? f.level > here.level : f.level < here.level))
    .sort((a, b) => (dir > 0 ? a.level - b.level : b.level - a.level))[0];
  return next ? floorId(next) : null;
}

/** Nivel de la planta de una unidad (0 si no está en el edificio). */
export function levelOf(h: HospitalView | null, unitId: string): number {
  return h?.floors.find((f) => f.unitId === unitId)?.level ?? 0;
}

/**
 * Zona común de un nivel sin camas, para el rótulo: la central de esterilización en el −2, el laboratorio
 * en el −1 y el vestíbulo en la planta baja.
 */
export const areaKey = (level: number): string =>
  level <= -2 ? 'sterilization' : level < 0 ? 'lab' : 'lobby';

/** La escena que dibuja Godot para cada zona común. */
export const areaScene = (level: number): string => (level <= -2 ? 'cssd' : level < 0 ? 'lab' : 'cafe');

/** Rótulo corto del botón del ascensor: S para el sótano, B para la planta baja, el número para las demás. */
export function floorKey(level: number): string {
  if (level < 0) return level === -1 ? 'S' : `S${-level}`;
  if (level === 0) return 'B';
  return String(level);
}
