import { Badge } from './Echo';
import { Delta, useDelta } from './delta';
import { locale, t } from '../app/i18n';
import { SPEEDS } from '../app/clock';
import { clockState, getSession, view } from '../app/store';
import { formatNumber } from './format';
import { Icon, Logo, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { openPauseMenu } from './PauseMenu';

const LOW = 25;

function Meter({ id, value }: { id: 'trust' | 'morale' | 'reputation'; value: number }) {
  const label = t(`ui.meters.${id}`);
  const v = Math.round(value);
  const low = v < LOW;
  const delta = useDelta(v, 2);
  return (
    <div class={`meter meter-${id}${low ? ' meter-low' : ''}`} title={label}>
      <span class="stat-icon">
        <Icon name={low ? 'warning' : id} size={20} />
      </span>
      <span class="meter-label">{t(`ui.meters.short.${id}`)}</span>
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
        {low && <span class="sr-only">{t('ui.meters.low')}</span>}
      </span>
      <Delta value={delta} text={String(Math.abs(delta))} />
    </div>
  );
}

interface ResourceProps {
  icon: IconName;
  label: string;
  value: string;
  /** La cifra sin la unidad, para el móvil: allí ya lo dice el icono. */
  short?: string;
  hint?: string;
  low?: boolean;
  /** Cambio reciente que se enseña un momento junto a la cifra. */
  delta?: number;
  deltaText?: string;
}

function Resource({
  icon,
  label,
  value,
  short,
  hint,
  low = false,
  delta = 0,
  deltaText = '',
}: ResourceProps) {
  return (
    <div class={`res res-${icon}${low ? ' res-low' : ''}`} title={hint ?? label}>
      <span class="stat-icon">
        <Icon name={low ? 'warning' : icon} size={20} />
      </span>
      <span class="res-label">{label}</span>
      <strong>
        <span class={short && 'res-full'}>{value}</span>
        {short && (
          <span class="res-short" aria-hidden="true">
            {short}
          </span>
        )}
      </strong>
      <Delta value={delta} text={deltaText} />
    </div>
  );
}

/** Marcador de la partida: reloj, recursos y medidores, en tarjetas que flotan sobre la planta. */
export function TopBar() {
  const v = view.value;
  const { paused, speed } = clockState.value;
  const clock = getSession().clock;
  const scenario = getSession().sim.scenario;
  const loc = locale.value;
  const spent = useDelta(v?.meters.budget ?? 0, 300);
  const used = useDelta(v?.meters.pciHours ?? 0, 1);
  if (!v) return null;
  const ended = v.status !== 'running';
  const m = v.meters;
  const total = scenario.durationDays;
  const money = formatNumber(loc, m.budget);
  const hours = formatNumber(loc, m.pciHours, m.pciHours % 1 ? 1 : 0);
  const progress = Math.min(100, ((v.day + v.hour / 24) / total) * 100);
  return (
    <header class="topbar">
      <h1 class="brand">
        <span class="sr-only">{t('app.title')}</span>
        <Logo />
      </h1>
      <div class="hud clock" role="group" aria-label={t('ui.clock.label')}>
        <div class="clock-read">
          <strong class="clock-day">
            {ended ? t('ui.clock.ended') : t('ui.clock.dayOnly', { day: v.day + 1, total })}
          </strong>
          <span class="clock-hour">
            {t('ui.clock.hour', { hour: String(v.hour).padStart(2, '0'), week: Math.floor(v.day / 7) + 1 })}
          </span>
          <span class="clock-progress" aria-hidden="true">
            <span style={{ width: `${progress}%` }} />
          </span>
        </div>
        <IconButton
          icon={paused ? 'play' : 'pause'}
          label={paused ? t('ui.clock.resume') : t('ui.clock.pause')}
          variant={paused && !ended ? 'primary' : undefined}
          disabled={ended}
          onClick={() => clock.togglePause()}
        />
        <div class="segmented speeds" role="group" aria-label={t('ui.clock.speeds')}>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              class="seg"
              aria-pressed={speed === s}
              aria-label={t('ui.clock.speed', { speed: s })}
              title={t('ui.clock.speed', { speed: s })}
              onClick={() => clock.setSpeed(s)}
            >
              {`×${s}`}
            </button>
          ))}
        </div>
      </div>
      <div class="hud resources">
        <Resource
          icon="budget"
          label={t('ui.meters.budget')}
          value={t('ui.meters.budgetValue', { value: money })}
          short={money}
          hint={t('ui.meters.budgetHint', { monthly: formatNumber(loc, scenario.economy.monthlyBudget) })}
          low={m.budget < 0}
          delta={spent}
          deltaText={formatNumber(loc, Math.abs(spent))}
        />
        <Resource
          icon="hours"
          label={t('ui.meters.hours')}
          value={t('ui.meters.hoursValue', { value: hours })}
          short={hours}
          hint={t('ui.meters.hoursHint')}
          low={m.pciHours <= 2}
          delta={used}
          deltaText={formatNumber(loc, Math.abs(used), used % 1 ? 1 : 0)}
        />
        <Resource
          icon="beds"
          label={t('ui.meters.beds')}
          value={t('ui.meters.bedsValue', { value: m.operativeBeds, total: v.beds.length })}
        />
      </div>
      <div class="hud meters">
        <Meter id="trust" value={m.trust} />
        <Meter id="morale" value={m.morale} />
        <Meter id="reputation" value={m.reputation} />
      </div>
      <div class="hud-menu">
        <Badge />
        <IconButton icon="menu" label={t('ui.pause.open')} onClick={openPauseMenu} />
      </div>
    </header>
  );
}
