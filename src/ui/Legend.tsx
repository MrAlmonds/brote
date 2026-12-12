import { t } from '../app/i18n';

/** Leyenda del estado conocido: cada estado lleva icono además de color (accesibilidad). */
const ITEMS = [
  { key: 'unknown', icon: '?', cls: 'lg-unknown' },
  { key: 'negative', icon: '✓', cls: 'lg-negative' },
  { key: 'colonized', icon: 'C', cls: 'lg-colonized' },
  { key: 'infected', icon: '+', cls: 'lg-infected' },
  { key: 'pending', icon: '⧗', cls: 'lg-pending' },
  { key: 'cart', icon: '▤', cls: 'lg-cart' },
] as const;

export function Legend() {
  return (
    <section class="legend" aria-label={t('ui.map.legend.title')}>
      <h2>{t('ui.map.legend.title')}</h2>
      <ul>
        {ITEMS.map((i) => (
          <li key={i.key}>
            <span class={`lg-icon ${i.cls}`} aria-hidden="true">
              {i.icon}
            </span>
            {t(`ui.map.legend.${i.key}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
