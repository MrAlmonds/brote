import { resetEcho, branchEcho, echo } from './echo';
import { saveGame } from './store';
// Ciclo de vida de la partida: menú → partida (motor + vista 3D) → informe final.
// Cada partida nueva crea su propia vista: así la escena no arrastra estado de la anterior.

import { areaLevel } from '../game/logic/floors';
import { startGame } from '../game/startGame';
import { prefersReducedMotion } from '../game/keyboard';
import { loadJSON, saveJSON } from './storage';
import {
  briefing,
  endSession,
  commonFloor,
  floor,
  getSession,
  goToArea,
  goToFloor,
  hasSession,
  lift,
  noWebGL,
  restoreSession,
  rookie,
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
    if (hasWebGL()) console.error('Higiea: no se pudo montar la vista 3D', err);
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
  rookie.value = null;
  startSession(opts.scenarioId ?? 'uci-kpc', opts.seed);
  // Antes de que corra el reloj, dirección presenta el encargo y los objetivos.
  const clock = getSession().clock;
  if (!clock.paused) clock.togglePause();
  briefing.value = true;
  tutorial.value = { active: opts.tutorial, step: 0, showing: false };
  game = tryStartGame(container);
}

/** Visita guiada del primer día: la planta elegida con el reloj parado, sin encargo, sin objetivos y sin guardar. */
export function startRookie(scenarioId = 'uci-kpc'): void {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  game?.destroy();
  // Antes de crear la sesión: así no se pisa la partida guardada.
  rookie.value = 0;
  startSession(scenarioId, 1);
  const clock = getSession().clock;
  if (!clock.paused) clock.togglePause();
  briefing.value = false;
  tutorial.value = { active: false, step: 0, showing: false };
  game = tryStartGame(container);
}

/** Continúa la partida guardada. Si ya no se puede rehacer (otra versión del juego), devuelve false. */
export function continueGame(): boolean {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  const save = savedGame();
  if (!save) return false;
  game?.destroy();
  game = null;
  rookie.value = null;
  if (!restoreSession(save)) return false;
  resetEcho(save);
  tutorial.value = { active: false, step: 0, showing: false };
  game = tryStartGame(container);
  return true;
}

/** Duración (ms) de cada mitad del viaje en ascensor: puertas que se cierran y que se abren. */
export const LIFT_MS = 380;

/**
 * Cambia de planta: se cierran las puertas del ascensor, se monta la vista de la otra planta y se abren.
 * Con movimiento reducido el cambio es inmediato. La simulación sigue igual: solo cambia lo que se mira.
 */
export function changeFloor(id: string): void {
  if (!container || !hasSession() || lift.value) return;
  const level = areaLevel(id);
  const here = commonFloor.value;
  if (level === null ? here === null && floor.value === id : here === level) return;
  if (level === null && !getSession().sim.units[id]) return;
  const swap = () => {
    if (level === null) goToFloor(id);
    else goToArea(level);
    game?.destroy();
    game = tryStartGame(container!);
  };
  if (prefersReducedMotion()) {
    swap();
    return;
  }
  lift.value = { to: id, phase: 'closing' };
  setTimeout(() => {
    swap();
    lift.value = { to: id, phase: 'opening' };
    setTimeout(() => (lift.value = null), LIFT_MS);
  }, LIFT_MS);
}

export function toMenu(): void {
  lift.value = null;
  endSession();
  rookie.value = null;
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

export function replayEcho() {
  const e = echo.value;
  if (!container || !e || !restoreSession(e.base)) return false;
  game?.destroy();
  tutorial.value = { active: false, step: 0, showing: false };
  branchEcho(e);
  game = tryStartGame(container);
  saveGame();
  return true;
}
