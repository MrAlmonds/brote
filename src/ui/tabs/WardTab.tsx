import type { SimView } from '../../engine';
import { t } from '../../app/i18n';
import { feed, selectedBed } from '../../app/store';
import { feedBed, feedLine, feedStyle } from '../feedLine';
import { Icon } from '../Icon';
import { Legend } from '../Legend';

/** Registro de la planta: lo más reciente, arriba. */
export function WardTab({ view: v }: { view: SimView }) {
  const items = feed.value;
  return (
    <div class="ward-tab">
      <Legend />
      {items.length === 0 ? (
        <div class="empty">
          <Icon name="ward" size={40} />
          <p>{t('ui.ward.empty')}</p>
        </div>
      ) : (
        <ol class="feed">
          {items.map((e, i) => {
            const text = feedLine(e, v);
            if (!text) return null;
            const bed = feedBed(e);
            const { tone, icon } = feedStyle(e);
            return (
              <li key={`${e.tick}-${items.length - i}`} class={`feed-${tone}`}>
                <span class="feed-icon">
                  <Icon name={icon} size={18} />
                </span>
                {bed ? (
                  <button type="button" class="linklike" onClick={() => (selectedBed.value = bed)}>
                    {text}
                  </button>
                ) : (
                  <span>{text}</span>
                )}
                <span class="feed-time">
                  {t('ui.ward.time', {
                    day: Math.floor(e.tick / 24) + 1,
                    hour: String(e.tick % 24).padStart(2, '0'),
                  })}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
