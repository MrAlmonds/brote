import { render } from 'preact';
import { App } from './ui/App';
import { startGame } from './game/startGame';
import { t } from './app/i18n';
import { startSession } from './app/store';
import './styles.css';

const gameEl = document.getElementById('game');
const uiEl = document.getElementById('ui');
if (!gameEl || !uiEl) throw new Error('Missing #game or #ui container');

gameEl.setAttribute('aria-label', t('ui.game.canvasLabel'));
startSession();
startGame(gameEl);
render(<App />, uiEl);
