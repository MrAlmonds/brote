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
import { hasWebGL2, prefetchEngine, sceneShown } from '../game/godot/engine';
import { CHARACTER_IDS } from '../scenarios/uci-kpc/characters';
import { CAMPAIGN_ORDER } from '../scenarios';
import { Icon, Logo, Stars } from './Icon';
import { LanguageSelect } from './LanguageSelect';
import { Portrait } from './Portrait';
import { Fold, More } from './Disclosure';
import { parseSeed } from './seed';
import { TeacherMenu } from './Teacher';
import { WardPlate } from './WardPlate';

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
  // La elegida ahora mismo: se puede cambiar antes de que arranque la vista.
  const chosen = useRef(floor);
  chosen.current = floor;
  useEffect(() => {
    if (savesData() || !hasWebGL2()) return;
    prefetchEngine();
    // El menú se pinta antes: arrancar el motor no puede retrasarlo.
    const id = window.setTimeout(() => {
      if (ref.current)
        cover.current = new CoverView(
          ref.current,
          freeSpot,
          chosen.current,
          savedGame()?.scenarioId ?? chosen.current,
        );
    }, 50);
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

/** «UCI: enterobacterias…» en dos partes: la planta, que es lo que se busca, y el microorganismo. */
function splitTitle(id: string): { ward: string; topic: string } {
  const title = t(`scenarios.${id}.title`);
  const at = title.indexOf(': ');
  return at < 0 ? { ward: title, topic: '' } : { ward: title.slice(0, at), topic: title.slice(at + 2) };
}

/** Una planta para elegir. La elegida lleva la marca, el borde y el resumen de lo que espera en ella. */
function ScenarioCard({ id, selected, onSelect }: { id: string; selected: boolean; onSelect: () => void }) {
  const open = isUnlocked(id, campaignStars.value);
  const stars = campaignStars.value[id];
  const needs = requiredScenario(id);
  const { ward, topic } = splitTitle(id);
  return (
    <li>
      <label class={`scenario-card${selected ? ' is-selected' : ''}${open ? '' : ' is-locked'}`}>
        <input
          type="radio"
          class="sr-only"
          name="scenario"
          value={id}
          checked={selected}
          disabled={!open}
          onChange={onSelect}
        />
        <WardPlate id={id}>
          {(!open || selected) && (
            <i class="ward-mark">
              <Icon name={open ? 'check' : 'lock'} size={14} />
            </i>
          )}
        </WardPlate>
        <span class="scenario-name">
          <strong>{ward}</strong>
          {topic && <span class="small">{topic}</span>}
        </span>
        <Stars
          count={stars ?? 0}
          size={18}
          label={stars === undefined ? t('ui.menu.noStars') : t('ui.menu.stars', { count: stars })}
        />
        {open
          ? selected && <span class="scenario-body small">{t(`scenarios.${id}.body`)}</span>
          : needs && (
              <span class="scenario-body small scenario-lock">
                {t('ui.menu.locked', { name: splitTitle(needs).ward })}
              </span>
            )}
      </label>
    </li>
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
  /** Empezar otra pisa la guardada: se pregunta antes. */
  const confirmReplace = () =>
    !save || window.confirm(t('ui.menu.replace', { day: Math.floor(save.tick / 24) + 1 }));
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
          {save && (
            <div class="menu-continue">
              <button type="button" class="btn btn-primary btn-lg" onClick={resume}>
                <Icon name="play" />
                <span>
                  {t('ui.menu.continue', { day: Math.floor(save.tick / 24) + 1 })}
                  <small>{splitTitle(save.scenarioId).ward}</small>
                </span>
              </button>
            </div>
          )}
          {failed && (
            <p class="note note-yellow" role="alert">
              <Icon name="warning" size={18} />
              {t('ui.menu.restoreFailed')}
            </p>
          )}
          <form
            id="menu-form"
            class="menu-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (invalid) return;
              if (!confirmReplace()) return;
              newGame({ scenarioId, seed: parsed ?? undefined, tutorial: withTutorial });
            }}
          >
            <h2 id="menu-pick">{t(save ? 'ui.menu.pickOther' : 'ui.menu.scenarios')}</h2>
            <ul class="scenario-list" role="radiogroup" aria-labelledby="menu-pick">
              {CAMPAIGN_ORDER.map((id) => (
                <ScenarioCard
                  key={id}
                  id={id}
                  selected={scenarioId === id}
                  onSelect={() => setScenarioId(id)}
                />
              ))}
            </ul>
            {/* Se queda pegado al borde de abajo: el tutorial y empezar están siempre a la vista, también en el móvil. */}
            <div class={`menu-cta${save ? '' : ' is-sticky'}`}>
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
              {invalid && (
                <p class="small error" role="alert">
                  {t('ui.menu.invalidSeed')}
                </p>
              )}
              <button type="submit" class={`btn btn-lg${save ? '' : ' btn-primary'}`} disabled={invalid}>
                <Icon name={save ? 'repeat' : 'play'} />
                {t(save ? 'ui.menu.newGame' : 'ui.menu.play')}
              </button>
            </div>
          </form>
          <section class="menu-ways" aria-labelledby="menu-ways">
            <h3 id="menu-ways">{t('ui.menu.otherWays')}</h3>
            <button type="button" class="way" onClick={() => startRookie(scenarioId)}>
              <span class="way-icon">
                <Icon name="walk" />
              </span>
              <span>
                <strong>{t('ui.menu.rookie')}</strong>
                <small>{t('ui.menu.rookieHint')}</small>
              </span>
            </button>
            <Daily id={scenarioId} />
          </section>
          <div class="folds menu-folds">
            <AchievementsFold />
            <TeacherMenu
              onChallenge={(id, sd) => {
                if (!confirmReplace()) return;
                setScenarioId(id);
                setSeed(String(sd));
                newGame({ scenarioId: id, seed: sd, tutorial: false, challenge: true });
              }}
            />
            <Fold icon="settings" label={t('ui.menu.seed')} note={seed || undefined} open={invalid}>
              <label class="field">
                <span class="sr-only">{t('ui.menu.seed')}</span>
                <input
                  type="text"
                  form="menu-form"
                  inputMode="numeric"
                  autocomplete="off"
                  value={seed}
                  aria-invalid={invalid}
                  aria-describedby="seed-hint"
                  onInput={(e) => setSeed((e.currentTarget as HTMLInputElement).value)}
                />
              </label>
              <p id="seed-hint" class={`small ${invalid ? 'error' : 'muted'}`}>
                {invalid ? t('ui.menu.invalidSeed') : t('ui.menu.seedHint')}
              </p>
            </Fold>
          </div>
          <ul class="menu-cast" aria-label={t('ui.menu.cast')}>
            {CHARACTER_IDS.map((id) => (
              <li key={id} title={`${t(`characters.${id}.name`)} · ${t(`characters.${id}.role`)}`}>
                <Portrait id={id} size={52} />
                <span class="sr-only">{`${t(`characters.${id}.name`)}, ${t(`characters.${id}.role`)}`}</span>
              </li>
            ))}
          </ul>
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
              />
              <span>{t('ui.menu.stats')}</span>
            </label>
          )}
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
