import { useRef } from 'preact/hooks';
import type { GameOutcome } from '../engine';
import { locale, t } from '../app/i18n';
import { showDebrief, toMenu } from '../app/launch';
import { result } from '../app/store';
import { useFocusTrap } from './focusTrap';
import { formatNumber } from './format';
import { Icon, Stars } from './Icon';
import { Portrait } from './Portrait';

/** Fin de partida: cese (con humor) o escenario completado. Desde aquí se abre el informe final. */
export function EndScreen({ ending }: { ending: GameOutcome }) {
  const r = result.value;
  const fired = ending.reason === 'fired';
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, r ? ending.tick : 'wait');
  const speaker = !fired ? 'mentor' : ending.cause === 'reputation' ? 'journalist' : 'director';
  return (
    <div class="modal-backdrop">
      <div
        class={`modal end${fired ? ' end-fired' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-title"
        ref={ref}
      >
        {r ? (
          <Stars count={r.stars} label={t('ui.end.stars', { count: r.stars })} size={76} />
        ) : (
          <span class="stars-wait">
            <Icon name="wait" size={44} />
          </span>
        )}
        <h2 id="end-title">{fired ? t('ui.end.firedTitle') : t('ui.end.completedTitle')}</h2>
        <p class="end-score" role="status">
          {r ? t('ui.end.score', { score: formatNumber(locale.value, r.score) }) : t('ui.end.computing')}
        </p>
        <p>
          {fired && ending.cause
            ? t(`ui.end.cause.${ending.cause}`)
            : t('ui.end.completed', { day: Math.floor(ending.tick / 24) })}
        </p>
        <div class="speaker">
          <Portrait id={speaker} size={72} />
          <p class="quote">
            {fired && ending.cause ? t(`ui.end.firedQuote.${ending.cause}`) : t('ui.end.completedQuote')}
          </p>
        </div>
        <div class="modal-options">
          <button type="button" class="btn btn-primary btn-lg" disabled={!r} onClick={showDebrief}>
            <Icon name="surveillance" />
            {t('ui.end.debrief')}
          </button>
          <button type="button" class="btn btn-lg" onClick={toMenu}>
            {t('ui.end.menu')}
          </button>
        </div>
      </div>
    </div>
  );
}
