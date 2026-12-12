import type { GameOutcome } from '../engine';
import { locale, t } from '../app/i18n';
import { result, startSession } from '../app/store';
import { formatNumber } from './format';
import { ICON } from './icons';

/** Fin de partida (cese o escenario completado). El debrief completo llega en H10. */
export function EndScreen({ ending }: { ending: GameOutcome }) {
  const r = result.value;
  const fired = ending.reason === 'fired';
  return (
    <div class="modal-backdrop">
      <div class="modal end" role="dialog" aria-modal="true" aria-labelledby="end-title">
        <h2 id="end-title">{fired ? t('ui.end.firedTitle') : t('ui.end.completedTitle')}</h2>
        <p>
          {fired && ending.cause
            ? t(`ui.end.cause.${ending.cause}`)
            : t('ui.end.completed', { day: Math.floor(ending.tick / 24) })}
        </p>
        {r ? (
          <>
            <p class="stars" aria-label={t('ui.end.stars', { count: r.stars })}>
              {Array.from({ length: 3 }, (_, i) => (i < r.stars ? ICON.star : ICON.starEmpty)).join('')}
            </p>
            <p>{t('ui.end.score', { score: formatNumber(locale.value, r.score) })}</p>
          </>
        ) : (
          <p class="muted">{t('ui.end.computing')}</p>
        )}
        <p class="muted small">{t('ui.end.debriefSoon')}</p>
        <button type="button" class="btn option" onClick={() => startSession()}>
          {t('ui.end.newGame')}
        </button>
      </div>
    </div>
  );
}
