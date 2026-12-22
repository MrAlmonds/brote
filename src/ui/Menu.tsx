import { AchievementsFold } from './Achievements';
import { Daily } from './Echo';
import { useEffect, useRef, useState } from 'preact/hooks';
import { campaignStars, isUnlocked, requiredScenario } from '../app/campaign';
import { t } from '../app/i18n';
import { install, installMode } from '../app/install';
import { continueGame, newGame, startRookie, tutorialSeen } from '../app/launch';
import { clearSave, savedGame } from '../app/store';
import { setShareStats, shareStats, statsUrl } from '../app/telemetry';
import { CoverView, localHour } from '../game/godot/CoverView';
import { hasWebGL2, sceneShown } from '../game/godot/engine';
import { CHARACTER_IDS } from '../scenarios/uci-kpc/characters';
import { CAMPAIGN_ORDER } from '../scenarios';
import { Icon, Logo, Stars } from './Icon';
import { LanguageSelect } from './LanguageSelect';
import { Portrait } from './Portrait';
import { More } from './Disclosure';
import { parseSeed } from './seed';
import { TeacherMenu } from './Teacher';

/** Semilla de la URL (?seed=123), para que un docente reparta el mismo enlace a toda la clase. */
function seedFromUrl(): string {
  try {
    return new URLSearchParams(window.location.search).get('seed') ?? '';
  } catch {
    return '';
  }
}

/** Con ahorro de datos, el hospital no se descarga hasta que se empieza una partida. */
function savesData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

/** Hueco para el edificio: en pantalla ancha, a la izquierda de la tarjeta; en vertical, entre el título y ella. */
function freeSpot(): DOMRect | null {
  return document.querySelector('.menu-diorama')?.getBoundingClientRect() ?? null;
}

/**
 * El hospital al fondo del menú. Primero, una imagen (la misma escena, de día o de noche); en cuanto arranca Godot,
 * la escena viva encima. Sin WebGL se queda la imagen y el menú funciona igual.
 */
function Backdrop({ floor }: { floor: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cover = useRef<CoverView | null>(null);
  useEffect(() => {
    if (savesData() || !hasWebGL2()) return;
    // El menú se pinta antes: descargar y arrancar el motor no puede retrasarlo.
    const id = window.setTimeout(() => {
      if (ref.current) cover.current = new CoverView(ref.current, freeSpot, floor);
    }, 400);
    return () => {
      window.clearTimeout(id);
      cover.current?.destroy();
      cover.current = null;
    };
  }, []);
  useEffect(() => cover.current?.setFloor(floor), [floor]);
  const hour = localHour();
  const night = hour < 7 || hour >= 20;
  return (
    <div
      class={`menu-backdrop${night ? ' is-night' : ''}${sceneShown.value ? ' is-live' : ''}`}
      ref={ref}
      aria-hidden="true"
    />
  );
}

export function Menu() {
  const [seed, setSeed] = useState(seedFromUrl);
  const [withTutorial, setWithTutorial] = useState(() => !tutorialSeen());
  const [scenarioId, setScenarioId] = useState('uci-kpc');
  const parsed = parseSeed(seed);
  const invalid = parsed === 'invalid';
  const [save, setSave] = useState(savedGame);
  const [failed, setFailed] = useState(false);
  const resume = () => {
    if (continueGame()) return;
    clearSave();
    setSave(null);
    setFailed(true);
  };
  return (
    <main class="menu">
      <Backdrop floor={scenarioId} />
      <div class="menu-inner">
        <header class="menu-hero">
          <h1 class="menu-title">
            <span class="sr-only">{t('app.title')}</span>
            <Logo />
          </h1>
          <p class="menu-subtitle">{t('ui.menu.subtitle')}</p>
          <div class="menu-diorama" aria-hidden="true" />
        </header>
        <div class="menu-card">
          <div class="menu-lang">
            <LanguageSelect />
          </div>
          <h2>{t('ui.menu.scenarios')}</h2>
          <ul class="scenario-list" role="radiogroup" aria-label={t('ui.menu.scenarios')}>
            {CAMPAIGN_ORDER.map((id) => {
              const open = isUnlocked(id, campaignStars.value);
              const stars = campaignStars.value[id];
              const needs = requiredScenario(id);
              const selected = scenarioId === id;
              return (
                <li key={id}>
                  <label class={`scenario-card${selected ? ' is-selected' : ''}${open ? '' : ' is-locked'}`}>
                    <input
                      type="radio"
                      class="sr-only"
                      name="scenario"
                      value={id}
                      checked={selected}
                      disabled={!open}
                      onChange={() => setScenarioId(id)}
                    />
                    <span class="scenario-head">
                      <strong>{t(`scenarios.${id}.title`)}</strong>
                      <Stars
                        count={stars ?? 0}
                        size={20}
                        label={
                          stars === undefined ? t('ui.menu.noStars') : t('ui.menu.stars', { count: stars })
                        }
                      />
                    </span>
                    {open ? (
                      selected && <span class="small muted">{t(`scenarios.${id}.body`)}</span>
                    ) : (
                      <span class="small scenario-lock">
                        <Icon name="warning" size={16} />
                        {t('ui.menu.locked', { name: t(`scenarios.${needs ?? id}.title`) })}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
          <Daily id={scenarioId} />
          <ul class="menu-cast" aria-label={t('ui.menu.cast')}>
            {CHARACTER_IDS.map((id) => (
              <li key={id} title={`${t(`characters.${id}.name`)} · ${t(`characters.${id}.role`)}`}>
                <Portrait id={id} size={52} />
                <span class="sr-only">{`${t(`characters.${id}.name`)}, ${t(`characters.${id}.role`)}`}</span>
              </li>
            ))}
          </ul>
          {save && (
            <div class="menu-continue">
              <button type="button" class="btn btn-primary btn-lg" onClick={resume}>
                <Icon name="play" />
                {t('ui.menu.continue', { day: Math.floor(save.tick / 24) + 1 })}
              </button>
            </div>
          )}
          {failed && (
            <p class="note note-yellow" role="alert">
              <Icon name="warning" size={18} />
              {t('ui.menu.restoreFailed')}
            </p>
          )}
          <div class="menu-rookie">
            <button
              type="button"
              class="btn btn-lg"
              title={t('ui.menu.rookieHint')}
              onClick={() => startRookie(scenarioId)}
            >
              <Icon name="screening" />
              {t('ui.menu.rookie')}
            </button>
          </div>
          <form
            class="menu-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (invalid) return;
              newGame({ scenarioId, seed: parsed ?? undefined, tutorial: withTutorial });
            }}
          >
            <label class="check">
              <span>{t('ui.menu.tutorial')}</span>
              <input
                type="checkbox"
                role="switch"
                class="switch"
                checked={withTutorial}
                onChange={(e) => setWithTutorial((e.currentTarget as HTMLInputElement).checked)}
              />
            </label>
            <button type="submit" class={`btn btn-lg${save ? '' : ' btn-primary'}`} disabled={invalid}>
              <Icon name={save ? 'repeat' : 'play'} />
              {t(save ? 'ui.menu.newGame' : 'ui.menu.play')}
            </button>
            <details class="seed" open={seed !== ''}>
              <summary>{t('ui.menu.seed')}</summary>
              <label class="field">
                <span class="sr-only">{t('ui.menu.seed')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autocomplete="off"
                  value={seed}
                  aria-invalid={invalid}
                  aria-describedby="seed-hint"
                  onInput={(e) => setSeed((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
              <p
                id="seed-hint"
                class={`small ${invalid ? 'error' : 'muted'}`}
                role={invalid ? 'alert' : undefined}
              >
                {invalid ? t('ui.menu.invalidSeed') : t('ui.menu.seedHint')}
              </p>
            </details>
            <TeacherMenu
              onChallenge={(id, sd) => {
                setScenarioId(id);
                setSeed(String(sd));
                newGame({ scenarioId: id, seed: sd, tutorial: false });
              }}
            />
          </form>
          {installMode() === 'button' && (
            <button type="button" class="btn btn-sm menu-install" onClick={() => void install()}>
              <Icon name="install" size={18} />
              {t('ui.menu.install')}
            </button>
          )}
          {statsUrl && (
            <label class="menu-note small">
              <input
                type="checkbox"
                checked={shareStats.value}
                onChange={(e) => setShareStats(e.currentTarget.checked)}
              />{' '}
              {t('ui.menu.stats')}
            </label>
          )}
          <div class="folds menu-folds">
            <AchievementsFold />
          </div>
          <More label={t('ui.info.game')}>
            <p>{t('ui.menu.synthetic')}</p>
            <p>{t('ui.menu.continueHint')}</p>
            {installMode() === 'manual' && <p>{t('ui.menu.installHint')}</p>}
            <p>{t('ui.menu.copyright')}</p>
          </More>
        </div>
      </div>
    </main>
  );
}
