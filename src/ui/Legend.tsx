import { t } from '../app/i18n';
import { StatusBadge } from './Icon';

/** Leyenda del estado conocido: las mismas chapas que flotan sobre las camas (símbolo + color). */
const ITEMS = ['unknown', 'negative', 'colonized', 'infected', 'pending', 'cart'] as const;

export function Legend({ compact = false }: { compact?: boolean }) {
  if (compact)
    return (
      <details class="legend legend-strip">
        <summary>{t('ui.map.legend.title')}</summary>
        <ul>
          {ITEMS.slice(0, 5).map((key) => (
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
        {ITEMS.map((key) => (
          <li key={key}>
            <StatusBadge kind={key} size={26} />
            {t(`ui.map.legend.${key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
