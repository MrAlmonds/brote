// Pasos del tutorial de los días 1–3. Puro: cada paso aparece a partir de una hora de juego y señala
// (opcionalmente) un elemento de la interfaz.

import type { Tab } from '../app/store';

export interface TutorialStep {
  id: string;
  /** Hora de juego a partir de la cual aparece. */
  tick: number;
  /** Selector CSS del elemento que se resalta (null = globo centrado). */
  target: string | null;
  /** Pestaña que se abre para que el elemento sea visible. */
  tab?: Tab;
  /** Cierra la hoja inferior del móvil: lo señalado está sobre el plano. */
  closeSheet?: boolean;
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'welcome', tick: 0, target: null },
  { id: 'map', tick: 0, target: null },
  { id: 'unknown', tick: 2, target: null },
  { id: 'resources', tick: 3, target: '.resources' },
  { id: 'meters', tick: 3, target: '.meters' },
  { id: 'actions', tick: 5, target: '.action-section', tab: 'actions' },
  { id: 'clock', tick: 6, target: '.clock' },
  { id: 'lab', tick: 32, target: '#tab-surveillance', tab: 'surveillance' },
  { id: 'alerts', tick: 44, target: '#tab-alerts', tab: 'alerts' },
  { id: 'floors', tick: 50, target: '.lift-panel', closeSheet: true },
  { id: 'done', tick: 56, target: null },
];

/** ¿Toca mostrar el paso `step` en esta hora? (Nunca encima de un aviso abierto.) */
export function stepDue(step: number, tick: number, dialogOpen: boolean): boolean {
  const s = TUTORIAL_STEPS[step];
  return s !== undefined && !dialogOpen && tick >= s.tick;
}
