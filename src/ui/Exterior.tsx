import { useEffect, useState } from 'preact/hooks';
import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { commonFloor, floor, hospitalView, lift, lookAt, outside, view } from '../app/store';
import { goOutside } from '../app/travel';
import { floorId } from '../game/logic/floors';
import { streetItems, type StreetItem } from '../game/logic/exterior';
import { Icon, type IconName } from './Icon';

const ICONS: Record<StreetItem, IconName> = {
  press: 'press',
  health: 'decolonize',
  audit: 'surveillance',
  flu: 'severity',
  closed: 'isolation',
  erQueue: 'beds',
  transfer: 'transfer',
  protest: 'press',
  truck: 'drain',
  hygiene: 'hygiene',
  vaccination: 'screening',
  cleaning: 'clean',
  family: 'organisation',
  thanks: 'morale',
};

/** Botón junto al ascensor: sale a la entrada y vuelve. Un punto avisa de que fuera hay algo nuevo. */
export function ExteriorButton() {
  const on = outside.value;
  const v = view.value;
  const items = v ? streetItems(v, hospitalView.value).join() : '';
  const [seen, setSeen] = useState(items);
  useEffect(() => {
    if (on || !items) setSeen(items);
  }, [on, items]);
  const before = seen.split(',');
  const area = commonFloor.value;
  const here = area === null ? (floor.value ?? '') : floorId({ unitId: null, level: area });
  const news = !on && items !== '' && items.split(',').some((id) => !before.includes(id));
  return (
    <button
      type="button"
      class={`exterior-btn${on ? ' on' : ''}`}
      title={t('ui.exterior.openHint')}
      disabled={lift.value !== null}
      onClick={() => goOutside(!on, here)}
    >
      <Icon name={on ? 'lift' : 'exterior'} size={20} />
      <span class="exterior-label">{t(on ? 'ui.exterior.back' : 'ui.exterior.open')}</span>
      {news && (
        <span class="exterior-dot" title={t('ui.exterior.news')}>
          <span aria-hidden="true">{t('ui.exterior.new')}</span>
          <span class="sr-only">{t('ui.exterior.news')}</span>
        </span>
      )}
    </button>
  );
}

/** Qué hay ahora en la entrada: cada ficha acerca la cámara a lo que nombra. */
export function StreetCard({ view: v }: { view: SimView }) {
  const items = streetItems(v, hospitalView.value);
  return (
    <section class="street-card" aria-label={t('ui.exterior.title')}>
      <h2>{t('ui.exterior.title')}</h2>
      {items.length === 0 ? (
        <p>{t('ui.exterior.calm')}</p>
      ) : (
        <ul>
          {items.map((id) => {
            const name = t(`ui.exterior.item.${id}`);
            return (
              <li key={id}>
                <button
                  type="button"
                  class="street-chip"
                  aria-label={t('ui.exterior.show', { name })}
                  onClick={() => lookAt(id)}
                >
                  <Icon name={ICONS[id]} size={18} />
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
