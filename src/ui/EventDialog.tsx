import { useRef } from 'preact/hooks';
import { canAfford, dayOf, dialogOptionCost, type Dialog } from '../engine';
import { locale, t } from '../app/i18n';
import { formatCost } from './format';
import { cinematic } from '../app/settings';
import { deferred, detective, dispatch, getSession, isPending, nextDialog, view } from '../app/store';
import { EVENT_SPEAKERS } from '../scenarios/uci-kpc/characters';
import { useFocusTrap } from './focusTrap';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { WeekSummary } from './WeekReport';

/** Si no queda otro aviso esperando, el reloj sigue. */
function resume(): void {
  const clock = getSession().clock;
  const v = view.value;
  if (clock.paused && !(v && nextDialog(v))) clock.togglePause();
}

/** Aviso de un evento: modal; el juego está en pausa hasta que se decide o se deja para luego. */
export function EventDialog({ dialog }: { dialog: Dialog }) {
  const ref = useRef<HTMLDivElement>(null);
  const answered = isPending((a) => a.type === 'resolveEvent' && a.dialogId === dialog.id);
  useFocusTrap(ref, dialog.id);
  if (answered) return null;
  const params = dialog.data;
  const hours = Math.max(0, dialog.expiresTick - (view.value?.tick ?? dialog.openedTick));
  const week = getSession().weeks.of(dialog.id);
  const speaker = EVENT_SPEAKERS[dialog.eventId];
  const choose = (option: string) => {
    dispatch({ type: 'resolveEvent', dialogId: dialog.id, option });
    resume();
  };
  const later = () => {
    deferred.value = [...deferred.value, dialog.id];
    resume();
  };
  // Con la cámara de cine, la ventana se aparta para que se vea a quien habla en la planta.
  const onStage = cinematic.value && !detective.value && speaker !== undefined;
  return (
    <div class={`modal-backdrop${onStage ? ' on-stage' : ''}`}>
      <div
        class={`modal event${week ? ' with-week' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`dlg-${dialog.id}`}
        aria-describedby={`dlg-body-${dialog.id}`}
        ref={ref}
      >
        {speaker && (
          <div class="speaker speaker-lg">
            <Portrait id={speaker} size={80} />
            <div>
              <strong>{t(`characters.${speaker}.name`)}</strong>
              <span class="muted small">{t(`characters.${speaker}.role`)}</span>
              <q>{t(`events.${dialog.eventId}.quote`, params)}</q>
            </div>
          </div>
        )}
        {/* Con el resumen de la semana delante, se empieza a leer por arriba y no por la primera opción. */}
        <h2 id={`dlg-${dialog.id}`} tabIndex={week ? -1 : undefined} data-autofocus={week ? true : undefined}>
          {t(`events.${dialog.eventId}.title`)}
        </h2>
        {dialog.follows && (
          <p class="follows">
            <Icon name="repeat" size={16} />
            {t('ui.dialog.follows', {
              day: dayOf(dialog.follows.tick) + 1,
              option: t(`events.${dialog.follows.eventId}.options.${dialog.follows.option}`),
            })}
          </p>
        )}
        {week && <WeekSummary week={week} />}
        <p id={`dlg-body-${dialog.id}`}>{t(`events.${dialog.eventId}.body`, params)}</p>
        <div class="modal-options">
          {dialog.options.map((o) => {
            const cost = dialogOptionCost(dialog.eventId, o);
            const why = cost && canAfford(getSession().sim.state, cost);
            return (
              <button
                key={o}
                type="button"
                class="btn option"
                disabled={why !== null}
                onClick={() => choose(o)}
              >
                <span>
                  {t(`events.${dialog.eventId}.options.${o}`, params)}
                  {o === dialog.defaultOption && (
                    <small class="option-default">{t('ui.dialog.byDefault', { hours })}</small>
                  )}
                  {cost && <small class="option-cost">{formatCost(t, locale.value, cost)}</small>}
                  {why && <small class="option-cost">{t(`ui.reasons.${why}`)}</small>}
                </span>
              </button>
            );
          })}
        </div>
        <div class="dialog-foot">
          <button type="button" class="btn btn-ghost btn-sm" onClick={later}>
            <Icon name="wait" size={18} />
            {t('ui.dialog.later')}
          </button>
        </div>
      </div>
    </div>
  );
}
