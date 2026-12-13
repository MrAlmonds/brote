import type { SimView } from '../../engine';
import { t } from '../../app/i18n';
import { feed, selectedBed } from '../../app/store';
import { feedBed, feedLine, feedStyle } from '../feedLine';
import { getSession } from '../../app/store';
import { bedVisual } from '../../game/logic/bedState';
import { ICON } from '../glyphs';
import { Icon, StatusBadge } from '../Icon';
import { Legend } from '../Legend';

/** Camas de un vistazo: estado conocido, cribado vigente, precauciones y días; un toque abre la ficha. */
function BedTable({ view: v }: { view: SimView }) {
  const pathogen = getSession().sim.scenario.pathogens[0]!.id;
  const day = (tick: number | null | undefined) =>
    tick === null || tick === undefined
      ? ICON.dash
      : t('ui.ward.beds.day', { day: Math.floor(tick / 24) + 1 });
  return (
    <table class="db-table bed-table">
      <caption class="sr-only">{t('ui.ward.beds.title')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('ui.ward.beds.bed')}</th>
          <th scope="col">{t('ui.ward.beds.screen')}</th>
          <th scope="col">{t('ui.ward.beds.measures')}</th>
          <th scope="col">{t('ui.ward.beds.days')}</th>
        </tr>
      </thead>
      <tbody>
        {v.beds.map((b) => {
          const vis = bedVisual(b, pathogen);
          const p = b.patient;
          const positive = vis.state === 'colonized' || vis.state === 'infected';
          const unprotected = positive && p && !p.precautions.contact && !p.precautions.isolation;
          return (
            <tr key={b.id} class={unprotected ? 'bed-warn' : ''}>
              <th scope="row">
                <button type="button" class="linklike bed-link" onClick={() => (selectedBed.value = b.id)}>
                  <StatusBadge kind={vis.state} size={22} />
                  <span>
                    {b.id}
                    <span class="sr-only">{`, ${t(`ui.map.legend.${vis.state}`)}`}</span>
                  </span>
                </button>
              </th>
              <td>{p ? day(p.lastResultTick[pathogen]) : ICON.dash}</td>
              <td>
                {!p ? (
                  ICON.dash
                ) : p.precautions.isolation ? (
                  t('ui.bed.isolation')
                ) : p.precautions.contact ? (
                  t('ui.bed.contact')
                ) : unprotected ? (
                  <strong class="error">{t('ui.patient.noPrecautions.title')}</strong>
                ) : (
                  ICON.dash
                )}
              </td>
              <td>{p ? p.daysInUnit : ICON.dash}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Planta: tabla de camas y, debajo, el registro (lo más reciente, arriba). */
export function WardTab({ view: v }: { view: SimView }) {
  const items = feed.value;
  return (
    <div class="ward-tab">
      <h3 class="first">{t('ui.ward.beds.title')}</h3>
      <BedTable view={v} />
      <h3>{t('ui.ward.logTitle')}</h3>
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
