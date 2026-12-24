// Lo que se puede hacer a pie con lo que se tiene delante, y el estado de las propias manos. Nada de esto toca la
// simulación: quien recorre la planta es el equipo de control de infecciones, no el personal del turno.

import { signal } from '@preact/signals';
import type { SimView, StaffView } from '../engine';
import { bedVisual } from '../game/logic/bedState';
import { scenarios } from '../scenarios';
import { openArcade } from './arcade';
import { openMinigame } from './minigames';
import { activeTab, floorView, selectedBed, sheetOpen, view, viewedUnit, walkAim } from './store';
import { findMark, lamp, lightLamp, useTool } from './tools';
import { walkCue } from './walkSound';

/**
 * Las manos de quien recorre: se usan al visitar a un paciente y se limpian en el gel o en el lavabo. Con
 * C. difficile quedan esporas, y a esas el gel no les hace nada.
 */
export type Hands = 'clean' | 'used' | 'spores';
export const hands = signal<Hands>('clean');
/** Última cama visitada a pie. */
export const lastVisited = signal<string | null>(null);
/** Última respuesta al limpiarse las manos (para decirla un momento en la ficha de lo que se tiene delante). */
export const handsNote = signal<'done' | 'spores' | null>(null);

let noteTimer: ReturnType<typeof setTimeout> | null = null;
function say(what: 'done' | 'spores'): void {
  handsNote.value = what;
  if (noteTimer) clearTimeout(noteTimer);
  noteTimer = setTimeout(() => (handsNote.value = null), what === 'done' ? 2200 : 4200);
}

function buzz(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Sin vibración no se pierde nada.
  }
}

/** Visita una cama: se abre su ficha y, si hay alguien, las manos dejan de estar limpias. */
export function visitBed(id: string): void {
  selectedBed.value = id;
  const v = floorView.peek() ?? view.peek();
  const bed = v?.beds.find((b) => b.id === id);
  if (!bed?.patient) return;
  lastVisited.value = id;
  const pathogen = scenarios[viewedUnit()]?.pathogens[0]?.id ?? '';
  const state = bedVisual(bed, pathogen).state;
  const spores = pathogen === 'cdiff' && (state === 'colonized' || state === 'infected');
  if (spores) hands.value = 'spores';
  else if (hands.value === 'clean') hands.value = 'used';
}

export function cleanHands(at: 'gel' | 'sink'): void {
  walkCue(at === 'gel' ? 'gel' : 'water');
  buzz(12);
  if (at === 'gel' && hands.value === 'spores') {
    say('spores');
    return;
  }
  hands.value = 'clean';
  lastVisited.value = null;
  say('done');
}

/** Horas que dura el recuerdo de un acompañamiento: hasta entonces, a esa persona no hace falta volver a mirarla. */
export const COACH_REST = 24;
/** ¿Se puede acompañar ahora a esta persona? A una sola a la vez, y no dos veces en el mismo día. */
export function canCoach(v: SimView, who: StaffView): boolean {
  return (
    who.role !== 'cleaner' &&
    !v.bedside.watching &&
    !v.bedside.sessions.some((s) => s.staffId === who.id && v.tick - s.tick < COACH_REST)
  );
}

/** Enciende la linterna sobre la cama que se tiene delante (L) o la guarda. */
export function toggleLamp(bed = walkAim.peek().replace(/^bed:/, '')): void {
  if (lamp.peek()) {
    walkCue('lamp');
    lamp.value = null;
    return;
  }
  const v = floorView.peek() ?? view.peek();
  if (!v?.beds.find((b) => b.id === bed)?.terminal?.checkable) return;
  walkCue('lamp');
  selectedBed.value = null;
  sheetOpen.value = false;
  lightLamp(bed);
}

/** La linterna ha dado con una marca: suena (más agudo cuantas menos quedan) y vibra. */
export function foundMark(point: string): void {
  const share = findMark(point);
  if (share === null) return;
  walkCue('found', { pan: 0, force: share });
  buzz(share === 1 ? 40 : 18);
}

/** Usa lo que se tiene delante (botón de la ficha, F o Intro). */
export function useAim(): void {
  if (lamp.peek()) {
    toggleLamp();
    return;
  }
  const aim = walkAim.peek();
  if (aim.startsWith('bed:')) {
    walkCue('tap');
    visitBed(aim.slice(4));
  } else if (aim.startsWith('staff:')) {
    const v = floorView.peek() ?? view.peek();
    const who = v?.staff.find((s) => s.id === aim.slice(6));
    if (!v || !who || !canCoach(v, who)) return;
    walkCue('tap');
    useTool({ type: 'coachStaff', staffId: who.id });
  } else if (aim === 'gel') cleanHands('gel');
  else if (aim.startsWith('sink')) cleanHands('sink');
  else if (aim === 'pc') {
    walkCue('tap');
    openArcade();
  } else if (aim === 'autoclave' || aim === 'cart' || aim === 'bins') {
    // Los minijuegos se encuentran tocando el cacharro: la central, el carro de limpieza o los contenedores.
    walkCue('tap');
    openMinigame(aim === 'autoclave' ? 'trace' : aim === 'cart' ? 'clean' : 'waste');
  } else if (aim === 'board') {
    walkCue('tap');
    activeTab.value = 'ward';
    sheetOpen.value = true;
  }
}
