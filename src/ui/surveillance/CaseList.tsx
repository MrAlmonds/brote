import { signal } from '@preact/signals';
import { locale, t } from '../../app/i18n';
import { selectedBed } from '../../app/store';
import { dayOf, hourOf } from '../../engine';
import { formatNumber } from '../format';
import type { CaseRow } from './derive';
import { More } from '../Disclosure';

type Filter = 'all' | 'acquired' | 'imported';
const FILTERS: readonly Filter[] = ['all', 'acquired', 'imported'];
const SHORT = 8;

const filter = signal<Filter>('all');
const expanded = signal(false);

/** Color de la etiqueta de cada clon: la misma letra, el mismo color en toda la ficha. */
const CLONE_COLORS = ['#3d3b8e', '#b4302c', '#0f6a52', '#8a5200', '#7a3d9a', '#1f6f8b'];
export const cloneColor = (label: string): string =>
  CLONE_COLORS[(label.toUpperCase().charCodeAt(0) - 65 + CLONE_COLORS.length * 4) % CLONE_COLORS.length]!;

/**
 * Listado de casos («line list»): la herramienta básica de un equipo de PCI. Cada fila es un caso conocido,
 * con la cama, el origen (adquirido o importado) y el clon si se ha tipado. Un clic abre al paciente.
 */
export function CaseList({ rows }: { rows: readonly CaseRow[] }) {
  const loc = locale.value;
  const f = filter.value;
  const shown = rows.filter((r) => f === 'all' || r.origin === f);
  const list = expanded.value ? shown : shown.slice(0, SHORT);
  const count = (id: Filter) => rows.filter((r) => id === 'all' || r.origin === id).length;
  const when = (tick: number) =>
    t('ui.surv.cases.when', {
      day: dayOf(tick) + 1,
      time: `${formatNumber(loc, hourOf(tick)).padStart(2, '0')}:00`,
    });
  return (
    <section aria-labelledby="cases-title" class="cases">
      <h3 id="cases-title" class="section-title">
        {t('ui.surv.cases.title')}
      </h3>
      <div class="segmented" role="radiogroup" aria-label={t('ui.surv.cases.filter.label')}>
        {FILTERS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={f === id}
            class="seg"
            onClick={() => {
              filter.value = id;
              expanded.value = false;
            }}
          >
            {t(`ui.surv.cases.filter.${id}`, { count: count(id) })}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p class="muted small">{t('ui.surv.cases.empty')}</p>
      ) : (
        <div class="case-scroll">
          <table class="case-table">
            <thead>
              <tr>
                <th scope="col">{t('ui.surv.cases.col.result')}</th>
                <th scope="col">{t('ui.surv.cases.col.bed')}</th>
                <th scope="col">{t('ui.surv.cases.col.origin')}</th>
                <th scope="col">{t('ui.surv.cases.col.clone')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.key} class={r.present ? '' : 'gone'}>
                  <td>{when(r.resultTick)}</td>
                  <td>
                    {r.present && r.bedId ? (
                      <button
                        type="button"
                        class="linklike bed-link"
                        onClick={() => (selectedBed.value = r.bedId)}
                      >
                        {r.bedId}
                      </button>
                    ) : (
                      <span title={t('ui.surv.cases.discharged')}>{r.bedId || '—'}</span>
                    )}
                  </td>
                  <td>
                    <span class={`origin origin-${r.origin}`}>{t(`ui.surv.cases.origin.${r.origin}`)}</span>
                    <span class="muted small case-kind">{t(`ui.surv.cases.kind.${r.kind}`)}</span>
                  </td>
                  <td>
                    {r.clone ? (
                      <span class="clone-chip" style={{ background: cloneColor(r.clone) }}>
                        {r.clone}
                      </span>
                    ) : (
                      <span class="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown.length > SHORT && (
        <button type="button" class="btn btn-sm btn-ghost" onClick={() => (expanded.value = !expanded.value)}>
          {expanded.value
            ? t('ui.surv.cases.less')
            : t('ui.surv.cases.more', { count: shown.length - SHORT })}
        </button>
      )}
      <More label={t('ui.info.howRead')}>
        <p class="chart-caveat">{t('ui.surv.cases.caveat')}</p>
      </More>
    </section>
  );
}
