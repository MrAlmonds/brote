import { locale, t } from '../app/i18n';
import { LanguageSelect } from './LanguageSelect';
import { SPEEDS } from '../app/clock';
import { clockState, getSession, heatLayer, view } from '../app/store';
import { formatNumber } from './format';
import { ICON } from './icons';

const LOW = 25;

function Meter({ id, value }: { id: 'trust' | 'morale' | 'reputation'; value: number }) {
  const label = t(`ui.meters.${id}`);
  const v = Math.round(value);
  return (
    <div class={`meter meter-${id}${v < LOW ? ' meter-low' : ''}`}>
      <span class="meter-label">{label}</span>
      <span
        class="meter-bar"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
        aria-label={label}
        aria-valuetext={t('ui.meters.meterValue', { label, value: v })}
      >
        <span style={{ width: `${Math.max(0, Math.min(100, v))}%` }} />
      </span>
      <span class="meter-value">
        {v}
        {v < LOW && <span class="sr-only">{t('ui.meters.low')}</span>}
      </span>
    </div>
  );
}

export function TopBar() {
  const v = view.value;
  const { paused, speed } = clockState.value;
  const clock = getSession().clock;
  const scenario = getSession().sim.scenario;
  const loc = locale.value;
  if (!v) return null;
  const ended = v.status !== 'running';
  const m = v.meters;
  return (
    <header class="topbar">
      <h1 class="title-pixel">{t('app.title')}</h1>
      <div class="clock" role="group" aria-label={t('ui.clock.speed', { speed })}>
        <span class="clock-day" aria-live="off">
          {ended
            ? t('ui.clock.ended')
            : t('ui.clock.day', { day: v.day + 1, hour: String(v.hour).padStart(2, '0') })}
        </span>
        <button
          type="button"
          class="btn"
          aria-pressed={paused}
          aria-label={paused ? t('ui.clock.resume') : t('ui.clock.pause')}
          title={paused ? t('ui.clock.resume') : t('ui.clock.pause')}
          disabled={ended}
          onClick={() => clock.togglePause()}
        >
          {paused ? ICON.play : ICON.pause}
        </button>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            class="btn"
            aria-pressed={speed === s}
            aria-label={t('ui.clock.speed', { speed: s })}
            title={t('ui.clock.speed', { speed: s })}
            onClick={() => clock.setSpeed(s)}
          >
            {`×${s}`}
          </button>
        ))}
        <button
          type="button"
          class="btn"
          aria-pressed={heatLayer.value}
          aria-label={t('ui.map.heat')}
          onClick={() => (heatLayer.value = !heatLayer.value)}
        >
          <span class="lbl-long">{t('ui.map.heat')}</span>
          <span class="lbl-short">{t('ui.map.heatShort')}</span>
        </button>
      </div>
      <div class="resources">
        <div
          class={`res${m.budget < 0 ? ' res-low' : ''}`}
          title={t('ui.meters.budgetHint', {
            monthly: formatNumber(loc, scenario.economy.monthlyBudget),
          })}
        >
          <span class="res-label lbl-long">{t('ui.meters.budget')}</span>
          <span class="sr-only-mobile">{t('ui.meters.budget')}</span>
          <strong>{t('ui.meters.budgetValue', { value: formatNumber(loc, m.budget) })}</strong>
        </div>
        <div class={`res${m.pciHours <= 2 ? ' res-low' : ''}`} title={t('ui.meters.hoursHint')}>
          <span class="res-label lbl-long">{t('ui.meters.hours')}</span>
          <span class="sr-only-mobile">{t('ui.meters.hours')}</span>
          <strong>
            {t('ui.meters.hoursValue', { value: formatNumber(loc, m.pciHours, m.pciHours % 1 ? 1 : 0) })}
          </strong>
        </div>
        <div class="res">
          <span class="res-label lbl-long">{t('ui.meters.beds')}</span>
          <span class="res-label lbl-short">{t('ui.meters.bedsShort')}</span>
          <strong>{t('ui.meters.bedsValue', { value: m.operativeBeds, total: v.beds.length })}</strong>
        </div>
      </div>
      <div class="meters">
        <Meter id="trust" value={m.trust} />
        <Meter id="morale" value={m.morale} />
        <Meter id="reputation" value={m.reputation} />
      </div>
      <LanguageSelect />
    </header>
  );
}
