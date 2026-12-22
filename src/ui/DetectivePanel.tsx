import type { SimView } from '../engine';
import { locale, t } from '../app/i18n';
import { detective, getSession, selectedBed } from '../app/store';
import { DETECTIVE_COLORS as C } from '../game/logic/statusGlyphs';
import { listOf } from './format';
import { IconButton } from './IconButton';
import { More } from './Disclosure';

type Mark = 'contact' | 'clone' | 'route' | 'positive';

/** Muestra de cada trazo: la forma (guiones, macizo, haz) lo distingue, además del color. */
function Swatch({ kind }: { kind: Mark }) {
  return (
    <svg width="34" height="16" viewBox="0 0 34 16" aria-hidden="true" focusable="false">
      {kind === 'positive' ? (
        <path d="M13 15l-1-14h10l-1 14z" fill={C.positive} opacity="0.85" />
      ) : (
        <path
          d={kind === 'route' ? 'M2 8h30' : 'M2 14Q17-6 32 14'}
          fill="none"
          stroke={C[kind]}
          stroke-width={kind === 'clone' ? 4 : 3}
          stroke-dasharray={kind === 'clone' ? undefined : '6 4'}
        />
      )}
    </svg>
  );
}

/** Cuaderno de la visión de investigador: leyenda de los vínculos y lo que se sabe hasta ahora. */
export function DetectivePanel({ view: v }: { view: SimView }) {
  if (!detective.value) return null;
  const { log, sim } = getSession();
  const f = log.findings(v, sim.scenario.pathogens[0]!.id, selectedBed.value);
  // Un clon con un solo paciente no une casos: se resume en una línea.
  const shared = f.clusters.filter((c) => c.patients > 1);
  const unique = f.clusters.filter((c) => c.patients === 1).length;
  // Lo que ha crecido en el entorno y coincide con el clon de algún paciente.
  const around = f.clusters.filter((c) => c.patients > 0 && c.places.length > 0);
  const marks: Mark[] = ['positive', 'contact'];
  if (shared.length > 0) marks.push('clone');
  if ((f.focus?.route.length ?? 0) > 1) marks.push('route');
  return (
    <section class="clues" aria-labelledby="clues-title">
      <header>
        <h2 id="clues-title">{t('ui.detective.title')}</h2>
        <IconButton
          icon="close"
          label={t('ui.detective.close')}
          variant="ghost"
          onClick={() => (detective.value = false)}
        />
      </header>
      <ul class="clues-legend">
        {marks.map((m) => (
          <li key={m}>
            <Swatch kind={m} />
            {t(`ui.detective.${m}`)}
          </li>
        ))}
      </ul>
      <ul class="clues-facts">
        <li>{t('ui.detective.positives', { count: f.positives.length })}</li>
        {shared.map((c) => (
          <li key={c.label}>{t('ui.detective.cluster', { label: c.label, count: c.patients })}</li>
        ))}
        {around.map((c) => (
          <li key={`${c.label}-place`}>
            {t('ui.detective.places', {
              label: c.label,
              list: listOf(
                locale.value,
                c.places.map((p) =>
                  t(p.site === 'sink' ? 'ui.detective.placeSink' : 'ui.detective.placeBed', { bed: p.bedId }),
                ),
              ),
            })}
          </li>
        ))}
        {unique > 0 && <li>{t('ui.detective.unique', { count: unique })}</li>}
        {f.clusters.length === 0 && f.positives.length > 1 && <li>{t('ui.detective.noTyping')}</li>}
        {f.focus ? (
          <>
            <li>{t('ui.detective.neighbours', { bed: f.focus.bedId, count: f.focus.neighbours })}</li>
            {f.focus.previousPositives > 0 && (
              <li>{t('ui.detective.previous', { count: f.focus.previousPositives })}</li>
            )}
          </>
        ) : (
          <li>{t('ui.detective.hint')}</li>
        )}
      </ul>
      <More label={t('ui.info.howRead')}>
        <p class="clues-caveat">{t('ui.detective.caveat')}</p>
      </More>
    </section>
  );
}
