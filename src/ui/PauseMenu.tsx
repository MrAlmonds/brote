import { useRef } from 'preact/hooks';
import { t } from '../app/i18n';
import { toMenu } from '../app/launch';
import { getSession, pauseMenu } from '../app/store';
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
  { id: 'center', keys: ['0'] },
  { id: 'bed' },
  { id: 'pause', keys: ['space'] },
  { id: 'speed', keys: ['1', '2', '3'] },
  { id: 'heat', keys: ['C'] },
];

export function PauseMenu() {
  const ref = useRef<HTMLDivElement>(null);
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
        <LanguageSelect visibleLabel />
        <h3>{t('ui.pause.controls')}</h3>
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
        <div class="modal-options">
          <button type="button" class="btn btn-primary btn-lg" onClick={close} data-autofocus>
            <Icon name="play" />
            {t('ui.pause.resume')}
          </button>
          <button type="button" class="btn btn-lg" onClick={toMenu} aria-describedby="exit-hint">
            <Icon name="exit" />
            {t('ui.pause.exit')}
          </button>
        </div>
        <p id="exit-hint" class="muted small">
          {t('ui.pause.exitHint')}
        </p>
      </div>
    </div>
  );
}
