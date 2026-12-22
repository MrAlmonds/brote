import { render } from 'preact';
import { effect } from '@preact/signals';
import { App } from './ui/App';
import { ready, t } from './app/i18n';
import { initFullscreen } from './app/fullscreen';
import { initInstall } from './app/install';
import { initLaunch } from './app/launch';
import { initMusic } from './app/music';
import './styles.css';

const gameEl = document.getElementById('game');
const uiEl = document.getElementById('ui');
if (!gameEl || !uiEl) throw new Error('Missing #game or #ui container');

// Sin el diccionario del idioma, la primera pantalla saldría con las claves a la vista.
await ready;

effect(() => gameEl.setAttribute('aria-label', t('ui.game.canvasLabel')));
initLaunch(gameEl);
initMusic();
initInstall();
initFullscreen();
render(<App />, uiEl);
