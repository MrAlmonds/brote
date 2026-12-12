import { t } from '../app/i18n';
import { StatusBadge } from './Icon';

/** Leyenda del estado conocido: las mismas chapas que flotan sobre las camas (símbolo + color). */
const ITEMS = ['unknown', 'negative', 'colonized', 'infected', 'pending', 'cart'] as const;

export function Legend({ compact = false }: { compact?: boolean }) {
  return (
    <section class={compact ? 'legend legend-strip' : 'legend'} aria-label={t('ui.map.legend.title')}>
      {!compact && <h3>{t('ui.map.legend.title')}</h3>}
      <ul>
        {(compact ? ITEMS.slice(0, 5) : ITEMS).map((key) => (
          <li key={key}>
            <StatusBadge kind={key} size={compact ? 20 : 26} />
            {t(`ui.map.legend.${key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
