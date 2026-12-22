import { t } from '../../app/i18n';
import type { FilmFacts } from '../../game/logic/film';
import { Icon } from '../Icon';
import { VIA_ICON } from './paint';

/** Lo que enseña la película: la cadena más larga, el tiempo a ciegas y las vías por las que viajó. */
export function FilmFactsList({ facts, onSee }: { facts: FilmFacts; onSee: (tick: number) => void }) {
  const { zero, blind, routes, spreaders } = facts;
  if (!zero && !blind && routes.length === 0) return null;
  const max = Math.max(1, ...routes.map((r) => r.count));
  return (
    <div class="film-facts">
      {zero && (
        <article>
          <h3>{t('ui.film.facts.zero')}</h3>
          <p>
            {t('ui.film.facts.zeroBody', {
              day: Math.floor(zero.tick / 24) + 1,
              bed: zero.bedId,
              count: zero.descendants,
            })}
          </p>
          <button type="button" class="btn btn-sm" onClick={() => onSee(zero.tick)}>
            <Icon name="play" size={16} />
            {t('ui.film.facts.see')}
          </button>
        </article>
      )}
      {blind && (
        <article>
          <h3>{t('ui.film.facts.blind')}</h3>
          <p>
            {t(`ui.film.facts.${blind.everKnown ? 'blindBody' : 'blindNever'}`, {
              days: blind.days,
              caught: blind.caught,
            })}
          </p>
        </article>
      )}
      {routes.length > 0 && (
        <article>
          <h3>{t('ui.film.facts.routes')}</h3>
          <ul class="film-routes">
            {routes.map((r) => (
              <li key={r.route}>
                <Icon name={VIA_ICON[r.route] ?? 'hand'} size={18} />
                <span>{t(`ui.film.facts.route.${r.route}`)}</span>
                <i style={{ width: `${(100 * r.count) / max}%` }} aria-hidden="true" />
                <strong>{r.count}</strong>
              </li>
            ))}
          </ul>
        </article>
      )}
      {spreaders && (
        <article>
          <h3>{t('ui.film.facts.spreaders')}</h3>
          <p>
            {t('ui.film.facts.spreadersBody', {
              count: spreaders.count,
              carriers: spreaders.carriers,
              share: Math.round(spreaders.share * 100),
            })}
          </p>
        </article>
      )}
    </div>
  );
}
