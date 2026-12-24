// Registro de la planta: qué eventos visibles merecen una línea. Puro (sin DOM).

import type { ObservableEvent } from '../engine';

export const FEED_LIMIT = 200;

type Kind = ObservableEvent['type'];
type Rule<K extends Kind> = boolean | ((e: Extract<ObservableEvent, { type: K }>) => boolean);

/**
 * Qué sale en el registro. Está cada tipo de evento, uno a uno, para que al añadir uno nuevo al motor haya que
 * decidirlo aquí (si falta, no compila). Lo que no sale es ruido: contactos, higiene de manos, relevos…
 */
const IN_FEED: { [K in Kind]: Rule<K> } = {
  admission: true,
  discharge: true,
  transferIn: true,
  transferOut: true,
  diverted: true,
  death: true,
  bodyRemoved: false,
  deterioration: true,
  careEscalated: true,
  surgeryStart: false,
  surgeryEnd: false,
  orCleaned: true,
  sterilizationCycle: false,
  sterilizationFailure: true,
  lotRecalled: true,
  surgerySuspended: true,
  phlebitisSeen: true,
  bloodCultureResult: true,
  imagingResult: true,
  lineInspected: true,
  cleaningChecked: true,
  handsWatched: true,
  swabResult: true,
  staffAbsent: true,
  notificationRequired: true,
  notificationOverdue: true,
  supply: true,
  action: false,
  actionRejected: true,
  shiftChange: false,
  contact: false,
  handHygiene: false,
  cleaning: (e) => e.kind === 'terminal',
  sampleTaken: false,
  labResult: (e) => e.result.positive,
  typingResult: true,
  alert: true,
  dialogOpened: true,
  dialogResolved: true,
  leverSuspended: true,
  meterDelta: false,
  gameOver: true,
  worksStarted: true,
  worksSealed: true,
  filtersUpgraded: true,
  waterFlushed: false,
  emergencyCrowded: true,
};

/** Eventos que aparecen en el registro. */
export function feedEvents(events: readonly ObservableEvent[]): ObservableEvent[] {
  return events.filter((e) => {
    const rule = IN_FEED[e.type] as Rule<Kind>;
    return typeof rule === 'function' ? rule(e as never) : rule;
  });
}

/** Añade los eventos nuevos al principio (más recientes arriba) y recorta. */
export function pushFeed(
  feed: readonly ObservableEvent[],
  events: readonly ObservableEvent[],
): ObservableEvent[] {
  const fresh = feedEvents(events);
  if (fresh.length === 0) return feed as ObservableEvent[];
  return [...fresh.reverse(), ...feed].slice(0, FEED_LIMIT);
}
