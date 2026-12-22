// Herramientas a pie de cama: lo que el equipo comprueba con sus propios ojos. El resultado es inmediato aunque el juego
// esté en pausa, porque usarlas hace pasar esa hora.

import { signal } from '@preact/signals';
import type { Action, BedView, CleaningPoint, SimView } from '../engine';
import { dispatch, floorView, getSession, view, viewedUnit } from './store';

/** Hace una comprobación y la resuelve en el acto. */
export function useTool(action: Action): void {
  dispatch(action);
  const { clock } = getSession();
  if (clock.paused) clock.advance();
}

/** Linterna UV encendida a pie: qué cama se mira, qué brilla en ella y lo que ya se ha encontrado. */
export interface Lamp {
  bed: string;
  /** Hora en la que se encendió: si la siguiente no trae marcas, la comprobación no ha podido ser. */
  since: number;
  /** null hasta que el motor responde. */
  marks: CleaningPoint[] | null;
  found: CleaningPoint[];
}
export const lamp = signal<Lamp | null>(null);

export function lightLamp(bed: string): void {
  const v = floorView.peek() ?? view.peek();
  if (!v) return;
  lamp.value = { bed, since: v.tick, marks: null, found: [] };
  useTool({ type: 'checkCleaning', bedId: bed });
}

/** El motor ya ha respondido: aparecen las marcas o, si no había horas o dinero, la linterna se apaga. */
export function settleLamp(v: SimView): void {
  const l = lamp.peek();
  if (!l || l.marks) return;
  const missed = v.beds.find((b) => b.id === l.bed)?.terminal?.missed;
  if (missed) lamp.value = { ...l, marks: [...missed] };
  else if (v.tick > l.since) lamp.value = null;
}

/** Una marca entra en el haz (lo dice la vista 3D). Devuelve qué parte va encontrada, o null si no contaba. */
export function findMark(point: string): number | null {
  const l = lamp.peek();
  const mark = l?.marks?.find((m) => m === point);
  if (!l?.marks || !mark || l.found.includes(mark)) return null;
  lamp.value = { ...l, found: [...l.found, mark] };
  return (l.found.length + 1) / l.marks.length;
}

/** Cama a cuyo nombre va el hisopo de un lavabo (`sink:<x>,<y>`): la más cercana de su habitación. */
export function bedBySink(aim: string): string | null {
  const [x, y] = aim.slice('sink:'.length).split(',').map(Number);
  const map = getSession().sim.units[viewedUnit()]?.map;
  const room = map?.rooms.find((r) => r.sinks.some((s) => s.x === x && s.y === y));
  if (!map || !room || x === undefined || y === undefined) return null;
  const far = (b: { x: number; y: number }) => Math.abs(b.x - x) + Math.abs(b.y - y);
  return map.beds.filter((b) => b.roomId === room.id).sort((a, b) => far(a) - far(b))[0]?.id ?? null;
}

/** Camas recién limpiadas que aún se pueden mirar, la más reciente primero. */
export function checkableBeds(v: SimView): BedView[] {
  return v.beds
    .filter((b) => b.terminal?.checkable)
    .sort((a, b) => b.terminal!.tick - a.terminal!.tick || a.id.localeCompare(b.id));
}

/** Media de puntos limpios en las últimas comprobaciones (null si no hay ninguna). */
export function recentCleaning(v: SimView, last = 6): { share: number; checks: number } | null {
  const some = v.bedside.checks.slice(-last);
  if (some.length === 0) return null;
  const of = some.reduce((a, c) => a + c.of, 0);
  const missed = some.reduce((a, c) => a + c.missed.length, 0);
  return { share: (of - missed) / of, checks: some.length };
}
