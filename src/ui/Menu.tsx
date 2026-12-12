import { useState } from 'preact/hooks';
import { t } from '../app/i18n';
import { newGame, tutorialSeen } from '../app/launch';
import { LanguageSelect } from './LanguageSelect';
import { Portrait } from './Portrait';
import { parseSeed } from './seed';
import { CHARACTER_IDS } from '../scenarios/uci-kpc/characters';

/** Semilla de la URL (?seed=123), para que un docente reparta el mismo enlace a toda la clase. */
function seedFromUrl(): string {
  try {
    return new URLSearchParams(window.location.search).get('seed') ?? '';
  } catch {
    return '';
  }
}

export function Menu() {
  const [seed, setSeed] = useState(seedFromUrl);
  const [withTutorial, setWithTutorial] = useState(() => !tutorialSeen());
  const parsed = parseSeed(seed);
  const invalid = parsed === 'invalid';
  return (
    <main class="menu">
      <div class="menu-card">
        <div class="menu-head">
          <h1 class="title-pixel menu-title">{t('app.title')}</h1>
          <LanguageSelect />
        </div>
        <p class="menu-subtitle">{t('ui.menu.subtitle')}</p>
        <div class="menu-cast" aria-hidden="true">
          {CHARACTER_IDS.map((id) => (
            <Portrait key={id} id={id} size={48} />
          ))}
        </div>
        <section class="menu-scenario">
          <h2>{t('ui.menu.scenarioTitle')}</h2>
          <p>{t('ui.menu.scenarioBody')}</p>
        </section>
        <form
          class="menu-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (invalid) return;
            newGame({ seed: parsed ?? undefined, tutorial: withTutorial });
          }}
        >
          <label class="field">
            <span>{t('ui.menu.seed')}</span>
            <input
              type="text"
              inputMode="numeric"
              value={seed}
              aria-invalid={invalid}
              aria-describedby="seed-hint"
              onInput={(e) => setSeed((e.currentTarget as HTMLInputElement).value)}
            />
          </label>
          <p id="seed-hint" class={`small ${invalid ? 'error' : 'muted'}`}>
            {invalid ? t('ui.menu.invalidSeed') : t('ui.menu.seedHint')}
          </p>
          <label class="check">
            <input
              type="checkbox"
              checked={withTutorial}
              onChange={(e) => setWithTutorial((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>{t('ui.menu.tutorial')}</span>
          </label>
          <button type="submit" class="btn btn-primary" disabled={invalid}>
            {t('ui.menu.play')}
          </button>
        </form>
        <p class="muted small">{t('ui.menu.synthetic')}</p>
      </div>
    </main>
  );
}
