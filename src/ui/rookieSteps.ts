// Visita guiada del primer día: el recorrido por la UCI antes de ejercer. Puro. A diferencia del tutorial de
// los días 1–3, no depende de la hora de juego: el reloj está parado y cada paso lo pasa quien juega.

import type { Action } from '../engine';
import type { Tab } from '../app/store';

/** Lo que pide probar un paso: entrar en un tipo de sala o dar una orden. */
export type RookieTask = { enter: 'single' | 'bay' } | { order: readonly Action['type'][] };

export interface RookieStep {
  id: string;
  /** Sala cuya ficha tiene que estar abierta al llegar al paso. */
  room?: 'single' | 'bay';
  tab?: Tab;
  /** Selector CSS de lo que se resalta. */
  target?: string;
  task?: RookieTask;
  /** Enseña la leyenda de símbolos de estado. */
  symbols?: boolean;
}

export const ROOKIE_STEPS: readonly RookieStep[] = [
  { id: 'welcome' },
  { id: 'box', task: { enter: 'single' } },
  {
    id: 'boxClean',
    room: 'single',
    target: '.sheet .orders-room',
    task: { order: ['terminalClean', 'drainDisinfection'] },
  },
  {
    id: 'boxPrecautions',
    room: 'single',
    target: '.sheet .orders-patient',
    task: { order: ['setContactPrecautions', 'setIsolation'] },
  },
  { id: 'bay', task: { enter: 'bay' } },
  { id: 'bayRules', room: 'bay', target: '.sheet .orders-room' },
  { id: 'flow' },
  { id: 'screening', tab: 'actions', target: '.action-section', task: { order: ['setAdmissionScreening'] } },
  { id: 'samples', tab: 'actions', target: '.action-section' },
  { id: 'symbols', symbols: true },
  { id: 'definitions' },
  { id: 'hygiene', tab: 'actions' },
  { id: 'surveillance', tab: 'surveillance', target: '#tab-surveillance' },
  { id: 'alerts', tab: 'alerts', target: '#tab-alerts' },
  { id: 'floors', target: '.lift-panel' },
  { id: 'done' },
];

/** ¿Se ha hecho ya lo que pide el paso? */
export function taskDone(
  task: RookieTask,
  selected: 'single' | 'bay' | null,
  orders: readonly Pick<Action, 'type'>[],
): boolean {
  if ('enter' in task) return selected === task.enter;
  return orders.some((a) => task.order.includes(a.type));
}
