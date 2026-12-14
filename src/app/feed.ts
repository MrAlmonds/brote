// Registro de la planta: qué eventos visibles merecen una línea. Puro (sin DOM).

import type { ObservableEvent } from '../engine';

export const FEED_LIMIT = 200;

/** Eventos que aparecen en el registro (los contactos, la higiene y el relevo no: serían ruido). */
export function feedEvents(events: readonly ObservableEvent[]): ObservableEvent[] {
  return events.filter((e) => {
    switch (e.type) {
      case 'admission':
      case 'discharge':
      case 'death':
      case 'deterioration':
      case 'careEscalated':
      case 'orCleaned':
      case 'diverted':
      case 'typingResult':
      case 'alert':
      case 'actionRejected':
      case 'leverSuspended':
      case 'dialogOpened':
      case 'dialogResolved':
      case 'gameOver':
        return true;
      case 'labResult':
        return e.result.positive;
      case 'cleaning':
        return e.kind === 'terminal';
      default:
        return false;
    }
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
