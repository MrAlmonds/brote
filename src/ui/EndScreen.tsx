import type { GameOutcome } from '../engine';
import { locale, t } from '../app/i18n';
import { showDebrief, toMenu } from '../app/launch';
import { result } from '../app/store';
import { formatNumber } from './format';
import { ICON } from './icons';
import { Portrait } from './Portrait';
import { useRef } from 'preact/hooks';
import { useFocusTrap } from './focusTrap';

/** Fin de partida: cese (con humor) o escenario completado. Desde aquí se abre el informe final. */
export function EndScreen({ ending }: { ending: GameOutcome }) {
  const r = result.value;
  const fired = ending.reason === 'fired';
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, ending.tick);
  const speaker = !fired ? 'mentor' : ending.cause === 'reputation' ? 'journalist' : 'director';
  return (
    <div class="modal-backdrop">
      <div class="modal end" role="dialog" aria-modal="true" aria-labelledby="end-title" ref={ref}>
        <h2 id="end-title">{fired ? t('ui.end.firedTitle') : t('ui.end.completedTitle')}</h2>
        <p>
          {fired && ending.cause
            ? t(`ui.end.cause.${ending.cause}`)
            : t('ui.end.completed', { day: Math.floor(ending.tick / 24) })}
        </p>
        <div class="speaker">
          <Portrait id={speaker} size={64} />
          <p class="quote">
            {fired && ending.cause ? t(`ui.end.firedQuote.${ending.cause}`) : t('ui.end.completedQuote')}
          </p>
        </div>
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
        <div class="modal-options">
          <button type="button" class="btn btn-primary" disabled={!r} onClick={showDebrief}>
            {t('ui.end.debrief')}
          </button>
          <button type="button" class="btn option" onClick={toMenu}>
            {t('ui.end.menu')}
          </button>
        </div>
      </div>
    </div>
  );
}
