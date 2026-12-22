import { t } from '../app/i18n';
import { view } from '../app/store';
import { StatusBadge } from './Icon';

/** Leyenda del estado conocido: las mismas chapas que flotan sobre las camas (símbolo + color). */
const ITEMS = ['unknown', 'negative', 'colonized', 'infected', 'pending', 'act', 'cart'] as const;

export function Legend({ compact = false }: { compact?: boolean }) {
  // La chapa de a quién se acompaña solo está mientras se le acompaña.
  const watched = view.value?.bedside.watching ? (['watched'] as const) : [];
  if (compact)
    return (
      <details class="legend legend-strip">
        <summary>{t('ui.map.legend.title')}</summary>
        <ul>
          {[...ITEMS.slice(0, 6), ...watched].map((key) => (
            <li key={key}>
              <StatusBadge kind={key} size={20} />
              {t(`ui.map.legend.${key}`)}
            </li>
          ))}
        </ul>
      </details>
    );
  return (
    <section class="legend" aria-label={t('ui.map.legend.title')}>
      <h3>{t('ui.map.legend.title')}</h3>
      <ul>
        {[...ITEMS, ...watched].map((key) => (
          <li key={key}>
            <StatusBadge kind={key} size={26} />
            {t(`ui.map.legend.${key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
