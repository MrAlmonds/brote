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
  { id: 'walk', target: '.map-controls' },
  { id: 'floors', target: '.lift-panel' },
  { id: 'done' },
];

const section = (id: string) => `section[aria-labelledby="sec-${id}"]`;
const actions = (id: string, sec: string, order?: Action['type'][]): RookieStep => ({
  id,
  tab: 'actions',
  target: section(sec),
  ...(order ? { task: { order } } : {}),
});

/**
 * Las visitas de las demás plantas suponen hecha la de la UCI: solo cuentan lo que cambia en cada una.
 */
export const ROOKIE_TOURS: Record<string, readonly RookieStep[]> = {
  'uci-kpc': ROOKIE_STEPS,
  'medicina-sarm': [
    { id: 'welcome' },
    { id: 'single', task: { enter: 'single' } },
    { id: 'double', task: { enter: 'bay' } },
    actions('hands', 'hygiene', ['hygieneCampaign', 'setAudit']),
    actions('nasal', 'screening', ['setAdmissionScreening']),
    { id: 'decolonize' },
    actions('cohort', 'organisation'),
    actions('lines', 'antibiotics', ['setLineCare']),
    actions('door', 'frontdoor', ['setDoorScreening']),
    actions('imaging', 'frontdoor', ['setImagingOrder', 'setImagingCleaning']),
    { id: 'walk', target: '.map-controls' },
    { id: 'done' },
  ],
  'geriatria-cdiff': [
    { id: 'welcome' },
    { id: 'rooms', task: { enter: 'single' } },
    actions('spores', 'hygiene', ['setSoapWater']),
    actions('cleaning', 'environment', ['setReinforcedCleaning']),
    actions('antibiotics', 'antibiotics', ['setStewardship']),
    actions('samples', 'screening'),
    { id: 'done' },
  ],
  'cirugia-isq': [
    { id: 'welcome' },
    { id: 'flora' },
    actions('theatres', 'surgery', ['setOrTurnover', 'deepCleanOr']),
    actions('wound', 'antibiotics', ['setBundle']),
    actions('nasal', 'screening', ['setAdmissionScreening']),
    actions('followUp', 'screening', ['setFollowUp']),
    { id: 'done' },
  ],
  'onco-aspergillus': [
    { id: 'welcome' },
    { id: 'protected', task: { enter: 'single' } },
    actions('works', 'building', ['sealWorks', 'upgradeFilters']),
    actions('water', 'building', ['flushWater']),
    { id: 'hands' },
    { id: 'done' },
  ],
};

/** Clave de los textos de un paso. */
export const stepKey = (scenarioId: string, stepId: string): string =>
  scenarioId === 'uci-kpc' ? `ui.rookie.steps.${stepId}` : `ui.rookie.${scenarioId}.${stepId}`;

/** ¿Se ha hecho ya lo que pide el paso? */
export function taskDone(
  task: RookieTask,
  selected: 'single' | 'bay' | null,
  orders: readonly Pick<Action, 'type'>[],
): boolean {
  if ('enter' in task) return selected === task.enter;
  return orders.some((a) => task.order.includes(a.type));
}
