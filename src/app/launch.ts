// Ciclo de vida de la partida: menú → partida (motor + vista 3D) → informe final.
// Cada partida nueva crea su propia vista: así la escena no arrastra estado de la anterior.

import { startGame } from '../game/startGame';
import { loadJSON, saveJSON } from './storage';
import {
  briefing,
  endSession,
  getSession,
  noWebGL,
  restoreSession,
  savedGame,
  screen,
  startSession,
  tutorial,
} from './store';

let container: HTMLElement | null = null;
let game: { destroy(): void } | null = null;

/** Sin WebGL la partida sigue: la planta se sustituye por un aviso y se juega con la tabla de camas. */
function tryStartGame(el: HTMLElement): { destroy(): void } | null {
  noWebGL.value = false;
  try {
    return startGame(el);
  } catch (err) {
    // Un fallo al montar la escena no siempre es falta de WebGL: se deja constancia en la consola.
    if (hasWebGL()) console.error('BROTE: no se pudo montar la vista 3D', err);
    // El constructor puede haber dejado un canvas (y su contexto) a medias.
    for (const c of Array.from(el.querySelectorAll('canvas'))) {
      c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      c.remove();
    }
    noWebGL.value = true;
    return null;
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export function initLaunch(gameEl: HTMLElement): void {
  container = gameEl;
}

export interface NewGameOptions {
  scenarioId?: string;
  seed?: number;
  tutorial: boolean;
}

export function newGame(opts: NewGameOptions): void {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  game?.destroy();
  startSession(opts.scenarioId ?? 'uci-kpc', opts.seed);
  // Antes de que corra el reloj, dirección presenta el encargo y los objetivos.
  const clock = getSession().clock;
  if (!clock.paused) clock.togglePause();
  briefing.value = true;
  tutorial.value = { active: opts.tutorial, step: 0, showing: false };
  game = tryStartGame(container);
}

/** Continúa la partida guardada. Si ya no se puede rehacer (otra versión del juego), devuelve false. */
export function continueGame(): boolean {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  const save = savedGame();
  if (!save) return false;
  game?.destroy();
  game = null;
  if (!restoreSession(save)) return false;
  tutorial.value = { active: false, step: 0, showing: false };
  game = tryStartGame(container);
  return true;
}

export function toMenu(): void {
  endSession();
  game?.destroy();
  game = null;
  tutorial.value = { active: false, step: 0, showing: false };
  screen.value = 'menu';
}

export function showDebrief(): void {
  screen.value = 'debrief';
}

/** ¿Ha terminado (o saltado) ya el tutorial alguna vez? */
export function tutorialSeen(): boolean {
  return loadJSON<boolean>('tutorialSeen', false);
}

export function markTutorialSeen(): void {
  saveJSON('tutorialSeen', true);
}
