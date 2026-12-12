import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { getSession, selectedBed } from '../app/store';
import { bedVisual } from '../game/logic/bedState';
import { ICON } from './icons';

/** Ficha mínima de la cama seleccionada (solo lo conocido). La ficha completa con acciones llega en H8. */
export function BedCard({ bedId, view }: { bedId: string; view: SimView }) {
  const bed = view.beds.find((b) => b.id === bedId);
  if (!bed) return null;
  const pathogen = getSession().sim.scenario.pathogens[0]!.id;
  const vis = bedVisual(bed, pathogen);
  const p = bed.patient;
  const devices = p ? (['cvc', 'urinary', 'mv'] as const).filter((d) => p.devices[d]) : [];
  return (
    <section class="bedcard" aria-live="polite">
      <header>
        <h2>{t('ui.bed.title', { id: bed.id })}</h2>
        <button
          type="button"
          class="btn"
          aria-label={t('ui.bed.close')}
          title={t('ui.bed.close')}
          onClick={() => (selectedBed.value = null)}
        >
          {ICON.close}
        </button>
      </header>
      <p class="muted">{t(`ui.bed.room.${bed.roomKind === 'single' ? 'single' : 'bay'}`)}</p>
      {!p && <p>{bed.open ? t('ui.bed.empty') : t('ui.bed.closed')}</p>}
      {p && (
        <ul>
          <li>{t('ui.bed.days', { count: p.daysInUnit })}</li>
          <li>
            <span class={`lg-icon lg-${vis.state}`} aria-hidden="true" />
            {t('ui.bed.known', { state: t(`ui.map.legend.${vis.state}`) })}
          </li>
          {p.pendingSamples > 0 && <li>{t('ui.bed.pending', { count: p.pendingSamples })}</li>}
          <li>
            {devices.length > 0
              ? t('ui.bed.devices', { list: devices.map((d) => t(`ui.bed.device.${d}`)).join(', ') })
              : t('ui.bed.noDevices')}
          </li>
          {p.precautions.contact && <li>{t('ui.bed.contact')}</li>}
          {p.precautions.isolation && <li>{t('ui.bed.isolation')}</li>}
        </ul>
      )}
    </section>
  );
}
