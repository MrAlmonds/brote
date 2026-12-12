import { LOCALES, type Locale } from '../i18n';
import { locale, setLocale, t } from '../app/i18n';
import { SPEEDS } from '../app/clock';
import { clockState, getSession, heatLayer, selectedBed, view } from '../app/store';
import { BedCard } from './BedCard';
import { Legend } from './Legend';
import { ICON } from './icons';

export function App() {
  const v = view.value;
  const { paused, speed } = clockState.value;
  const clock = getSession().clock;
  const ended = v?.status !== 'running';
  return (
    <div class="overlay">
      <header class="topbar">
        <div>
          <h1 class="title-pixel">{t('app.title')}</h1>
          <p class="tagline">{t('app.tagline')}</p>
        </div>
        {v && (
          <div class="clock" role="group" aria-label={t('ui.clock.speed', { speed })}>
            <span class="clock-day">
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
              onClick={() => (heatLayer.value = !heatLayer.value)}
            >
              {t('ui.map.heat')}
            </button>
          </div>
        )}
        <label class="lang">
          <span>{t('ui.language.label')}</span>
          <select
            value={locale.value}
            onChange={(e) => setLocale((e.currentTarget as HTMLSelectElement).value as Locale)}
          >
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {t(`ui.language.names.${l}`)}
              </option>
            ))}
          </select>
        </label>
      </header>
      <Legend />
      {v && selectedBed.value && <BedCard bedId={selectedBed.value} view={v} />}
      <p class="hint">{t('ui.map.hint')}</p>
    </div>
  );
}
