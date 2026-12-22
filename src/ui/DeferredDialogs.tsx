import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { deferred, getSession } from '../app/store';
import { Icon } from './Icon';
import { WeekCard } from './WeekReport';

/** Avisos dejados para luego: un botón por aviso con las horas que quedan antes de que se decida solo. */
export function DeferredDialogs({ view: v }: { view: SimView }) {
  const open = v.dialogs.open.filter((d) => deferred.value.includes(d.id));
  if (open.length === 0) return null;
  const reopen = (id: string) => {
    deferred.value = deferred.value.filter((x) => x !== id);
    const clock = getSession().clock;
    if (!clock.paused) clock.togglePause();
  };
  return (
    <ul class="deferred" aria-label={t('ui.dialog.deferredLabel')}>
      {open.map((d) => {
        const hours = Math.max(0, d.expiresTick - v.tick);
        const week = getSession().weeks.of(d.id);
        if (week)
          return (
            <li key={d.id}>
              <WeekCard week={week} onOpen={() => reopen(d.id)} />
            </li>
          );
        return (
          <li key={d.id}>
            <button
              type="button"
              class={`toast deferred-chip${hours <= 12 ? ' feed-bad' : ' feed-warn'}`}
              onClick={() => reopen(d.id)}
            >
              <span class="feed-icon">
                <Icon name="wait" size={18} />
              </span>
              <span>{t('ui.dialog.pending', { title: t(`events.${d.eventId}.title`), hours })}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
