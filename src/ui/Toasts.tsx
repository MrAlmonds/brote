import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ObservableEvent, SimView } from '../engine';
import { feed, selectedBed } from '../app/store';
import { feedBed, feedLine, feedStyle } from './feedLine';
import { Icon } from './Icon';

/** Lo que el jugador tiene que ver aunque no mire el registro: el resto solo va a la pestaña Planta. */
const SHOWN: ReadonlySet<ObservableEvent['type']> = new Set([
  'labResult',
  'phlebitisSeen',
  'bloodCultureResult',
  'imagingResult',
  'death',
  'deterioration',
  'alert',
  'typingResult',
  'actionRejected',
  'leverSuspended',
  'supply',
  'notificationRequired',
  'notificationOverdue',
  'swabResult',
]);
const VISIBLE_MS = 6000;
const MAX = 3;

interface Toast {
  id: number;
  event: ObservableEvent;
}

let nextId = 0;

/** Avisos breves sobre la planta, con un toque que abre la ficha de la cama. `children` va el primero. */
export function Toasts({ view: v, children }: { view: SimView; children?: ComponentChildren }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seen = useRef<readonly ObservableEvent[]>(feed.value);
  const items = feed.value;

  useEffect(() => {
    const before = new Set(seen.current);
    seen.current = items;
    const fresh = items.filter((e) => !before.has(e) && SHOWN.has(e.type));
    if (fresh.length === 0) return;
    const added = fresh.reverse().map((event) => ({ id: nextId++, event }));
    setToasts((old) => [...old, ...added].slice(-MAX));
    const ids = new Set(added.map((a) => a.id));
    setTimeout(() => setToasts((old) => old.filter((x) => !ids.has(x.id))), VISIBLE_MS);
  }, [items]);

  return (
    <div class="toasts" role="status">
      {children}
      {toasts.map(({ id, event }) => {
        const text = feedLine(event, v);
        if (!text) return null;
        const bed = feedBed(event);
        const { tone, icon } = feedStyle(event);
        const content = (
          <>
            <span class="feed-icon">
              <Icon name={icon} size={18} />
            </span>
            <span>{text}</span>
          </>
        );
        return bed ? (
          <button
            key={id}
            type="button"
            class={`toast feed-${tone}`}
            onClick={() => (selectedBed.value = bed)}
          >
            {content}
          </button>
        ) : (
          <div key={id} class={`toast feed-${tone}`}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
