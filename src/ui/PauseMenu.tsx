import { canFullscreen, fullscreen, toggleFullscreen } from '../app/fullscreen';
import { echo } from '../app/echo';
import { Echo, echoReady } from './Echo';
import { useRef, useState } from 'preact/hooks';
import { openArcade } from '../app/arcade';
import { foundGames, openMinigame } from '../app/minigames';
import type { MinigameId } from '../engine';
import { t } from '../app/i18n';
import { toMenu } from '../app/launch';
import {
  GRAPHICS,
  autoPause,
  cinematic,
  music,
  sound,
  dayNight,
  graphics,
  type Graphics,
} from '../app/settings';
import { getSession, pauseMenu, saveGame } from '../app/store';
import { openBriefing } from './Briefing';
import { Fold } from './Disclosure';
import { useFocusTrap } from './focusTrap';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { LanguageSelect } from './LanguageSelect';

let resumeOnClose = false;

/** Abre el menú de pausa y detiene el reloj; al cerrarlo, el juego sigue si estaba en marcha. */
export function openPauseMenu(): void {
  const clock = getSession().clock;
  resumeOnClose = !clock.paused;
  if (!clock.paused) clock.togglePause();
  saveGame();
  pauseMenu.value = true;
}

function close(): void {
  pauseMenu.value = false;
  const clock = getSession().clock;
  if (resumeOnClose && clock.paused) clock.togglePause();
}

/** Controles: gesto o botón, y la tecla equivalente (las teclas físicas no se traducen). */
const CONTROLS: readonly { id: string; keys?: readonly string[] }[] = [
  { id: 'move' },
  { id: 'zoom', keys: ['+', '−'] },
  { id: 'rotate', keys: ['Q', 'E', 'R', 'F'] },
  { id: 'center', keys: ['0'] },
  { id: 'bed' },
  { id: 'pause', keys: ['space'] },
  { id: 'menu', keys: ['Esc'] },
  { id: 'speed', keys: ['1', '2', '3'] },
  { id: 'heat', keys: ['C'] },
  { id: 'detective', keys: ['I'] },
  { id: 'outside', keys: ['X'] },
];

/** Dentro del recorrido a pie los mandos son otros: andar, mirar y usar lo que se tiene delante. */
const WALK_CONTROLS: readonly { id: string; keys?: readonly string[] }[] = [
  { id: 'enter' },
  { id: 'walk', keys: ['W', 'A', 'S', 'D'] },
  { id: 'look' },
  { id: 'use', keys: ['F'] },
  { id: 'leave', keys: ['Esc'] },
];

const VIEW_SWITCHES = [
  { id: 'cinematic', value: cinematic },
  { id: 'dayNight', value: dayNight },
  { id: 'autoPause', value: autoPause },
  { id: 'sound', value: sound },
  { id: 'music', value: music },
] as const;

/** La pantalla completa no es una preferencia guardada: se le pide al navegador y puede negarse. */
const FULLSCREEN_SWITCH = {
  id: 'fullscreen',
  value: {
    get value() {
      return fullscreen.value;
    },
    set value(_on: boolean) {
      void toggleFullscreen();
    },
  },
} as const;

type Switch = { id: string; value: { value: boolean } };

/** Un ajuste: nombre e interruptor; la explicación, en el botón de información. */
function Setting({ id, value }: Switch) {
  const [open, setOpen] = useState(false);
  const name = t(`ui.viewSettings.${id}`);
  const label = t('ui.info.about', { name });
  return (
    <div class="setting">
      <span class="setting-name" id={`set-${id}`}>
        {name}
      </span>
      <button
        type="button"
        class="info-btn"
        aria-expanded={open}
        aria-controls={`hint-${id}`}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
      />
      <input
        type="checkbox"
        role="switch"
        class="switch"
        aria-labelledby={`set-${id}`}
        checked={value.value}
        onChange={(e) => (value.value = e.currentTarget.checked)}
      />
      <small id={`hint-${id}`} class="muted" hidden={!open}>
        {t(`ui.viewSettings.${id}Hint`)}
      </small>
      {id === 'music' && <small class="muted">{t('ui.viewSettings.musicCredit')}</small>}
    </div>
  );
}

/** Preferencias de la vista: se guardan en el navegador. */
function ViewSettings() {
  return (
    <div class="view-settings">
      {VIEW_SWITCHES.map((s) => (
        <Setting key={s.id} {...s} />
      ))}
      {canFullscreen() && <Setting {...FULLSCREEN_SWITCH} />}
      <label class="check">
        <span>{t('ui.viewSettings.graphics')}</span>
        <select value={graphics.value} onChange={(e) => (graphics.value = e.currentTarget.value as Graphics)}>
          {GRAPHICS.map((g) => (
            <option key={g} value={g}>
              {t(`ui.viewSettings.level.${g}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const MINI_ICON: Record<MinigameId, 'autoclave' | 'mop' | 'waste'> = {
  trace: 'autoclave',
  clean: 'mop',
  waste: 'waste',
};

export function PauseMenu() {
  const ref = useRef<HTMLDivElement>(null);
  const found = foundGames.value;
  useFocusTrap(ref, 'pause');
  return (
    <div
      class="modal-backdrop"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // La misma pulsación no debe llegar al atajo de la planta, que cerraría también la ficha.
        e.stopPropagation();
        close();
      }}
    >
      <div class="modal pause" role="dialog" aria-modal="true" aria-labelledby="pause-title" ref={ref}>
        <header class="modal-head">
          <h2 id="pause-title">{t('ui.pause.title')}</h2>
          <IconButton icon="close" label={t('ui.pause.resume')} variant="ghost" onClick={close} />
        </header>
        <div class="modal-options">
          <button type="button" class="btn btn-primary btn-lg" onClick={close} data-autofocus>
            <Icon name="play" />
            {t('ui.pause.resume')}
          </button>
          <div class="modal-pair">
            <button
              type="button"
              class="btn"
              onClick={() => {
                pauseMenu.value = false;
                openBriefing();
              }}
            >
              <Icon name="goal" size={20} />
              {t('ui.briefing.open')}
            </button>
            <button type="button" class="btn" onClick={toMenu} aria-describedby="exit-hint">
              <Icon name="exit" size={20} />
              {t('ui.pause.exit')}
            </button>
          </div>
          <p id="exit-hint" class="muted small">
            {t('ui.pause.exitHint')}
          </p>
        </div>
        <button
          type="button"
          class="btn arcade-open"
          onClick={() => {
            // Primero se cierra el menú: así el reloj vuelve a como estaba antes de abrirlo.
            close();
            openArcade();
          }}
        >
          <Icon name="arcade" size={22} />
          <span>
            {t('ui.arcade.open')}
            <small>{t('ui.arcade.openHint')}</small>
          </span>
        </button>
        {found.length > 0 && (
          <div class="mini-list">
            {found.map((id) => (
              <button
                key={id}
                type="button"
                class="btn mini-open"
                data-mini={id}
                onClick={() => {
                  close();
                  openMinigame(id);
                }}
              >
                <Icon name={MINI_ICON[id]} size={22} />
                <span>
                  {t(`ui.mini.${id}.title`)}
                  <small>{t(`ui.mini.${id}.openHint`)}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        {/* Una comparación en marcha se ve sin abrir nada. */}
        {echo.value && <Echo />}
        <div class="folds">
          <Fold icon="settings" label={t('ui.viewSettings.title')}>
            <LanguageSelect visibleLabel />
            <ViewSettings />
          </Fold>
          <Fold icon="move" label={t('ui.pause.controls')}>
            <dl class="controls-list">
              {CONTROLS.map(({ id, keys }) => (
                <div key={id}>
                  <dt>{t(`ui.pause.control.${id}`)}</dt>
                  <dd>
                    <span>{t(`ui.pause.gesture.${id}`)}</span>
                    {keys?.map((k) => (
                      <kbd key={k}>{k === 'space' ? t('ui.pause.space') : k}</kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </Fold>
          <Fold icon="walk" label={t('ui.pause.walkTitle')}>
            <p class="muted small">{t('ui.pause.walkIntro')}</p>
            <dl class="controls-list">
              {WALK_CONTROLS.map(({ id, keys }) => (
                <div key={id}>
                  <dt>{t(`ui.pause.walkControl.${id}`)}</dt>
                  <dd>
                    <span>{t(`ui.pause.walkGesture.${id}`)}</span>
                    {keys?.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </Fold>
          {!echo.value && echoReady() && (
            <Fold icon="repeat" label={t('echo.title')}>
              <Echo />
            </Fold>
          )}
        </div>
      </div>
    </div>
  );
}
