import { useEffect, useRef } from 'preact/hooks';
import type { Dialog } from '../engine';
import { t } from '../app/i18n';
import { dispatch, getSession, isPending } from '../app/store';
import { EVENT_SPEAKERS } from '../scenarios/uci-kpc/characters';
import { Portrait } from './Portrait';

/** Aviso de un evento: modal; el juego está en pausa hasta que se decide. */
export function EventDialog({ dialog }: { dialog: Dialog }) {
  const ref = useRef<HTMLDivElement>(null);
  const answered = isPending((a) => a.type === 'resolveEvent' && a.dialogId === dialog.id);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [dialog.id]);
  if (answered) return null;
  const params = dialog.data;
  const speaker = EVENT_SPEAKERS[dialog.eventId];
  const choose = (option: string) => {
    dispatch({ type: 'resolveEvent', dialogId: dialog.id, option });
    const clock = getSession().clock;
    if (clock.paused) clock.togglePause();
  };
  return (
    <div class="modal-backdrop">
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`dlg-${dialog.id}`}
        aria-describedby={`dlg-body-${dialog.id}`}
        ref={ref}
      >
        <h2 id={`dlg-${dialog.id}`}>{t(`events.${dialog.eventId}.title`)}</h2>
        {speaker && (
          <div class="speaker">
            <Portrait id={speaker} size={64} />
            <div>
              <strong>{t(`characters.${speaker}.name`)}</strong>
              <span class="muted small">{t(`characters.${speaker}.role`)}</span>
              <q>{t(`events.${dialog.eventId}.quote`, params)}</q>
            </div>
          </div>
        )}
        <p id={`dlg-body-${dialog.id}`}>{t(`events.${dialog.eventId}.body`, params)}</p>
        <div class="modal-options">
          {dialog.options.map((o) => (
            <button key={o} type="button" class="btn option" onClick={() => choose(o)}>
              {t(`events.${dialog.eventId}.options.${o}`, params)}
            </button>
          ))}
        </div>
        <p class="muted small">
          {t('ui.dialog.default', {
            option: t(`events.${dialog.eventId}.options.${dialog.defaultOption}`, params),
          })}
        </p>
      </div>
    </div>
  );
}
