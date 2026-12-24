import { resetEcho, branchEcho, echo } from './echo';
import { teaching } from './minigames';
import { saveGame } from './store';
// Ciclo de vida de la partida: menú → partida (motor + vista 3D) → informe final.
// Cada partida nueva crea su propia vista: así la escena no arrastra estado de la anterior.

import { areaLevel } from '../game/logic/floors';
import { hasWebGL2 } from '../game/godot/engine';
import { startGame } from '../game/startGame';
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
  walkMode,
} from './store';
import { travel } from './travel';

let container: HTMLElement | null = null;
let game: { destroy(): void } | null = null;

/** Sin WebGL 2 la partida sigue: la planta se sustituye por un aviso y se juega con la tabla de camas. */
function tryStartGame(el: HTMLElement, from = ''): { destroy(): void } | null {
  noWebGL.value = !hasWebGL2();
  return noWebGL.value ? null : startGame(el, from, enterByDoor);
}

/** De la calle al vestíbulo sin ascensor: se ha cruzado andando la puerta principal o la de Urgencias. */
function enterByDoor(door: string): void {
  if (!container || !hasSession() || lift.value) return;
  goToArea(0);
  game?.destroy();
  game = tryStartGame(container, door);
}

export function initLaunch(gameEl: HTMLElement): void {
  container = gameEl;
  // Tras recargar por un fallo de la vista 3D se vuelve directamente a la partida.
  if (!loadJSON<boolean>('resume', false)) return;
  saveJSON('resume', false);
  continueGame();
}

/** Recarga la página para volver a arrancar Godot; la partida en curso se guarda y se retoma sola. */
export function reloadGame(): void {
  saveGame();
  saveJSON('resume', rookie.value === null);
  window.location.reload();
}

export interface NewGameOptions {
  scenarioId?: string;
  seed?: number;
  tutorial: boolean;
  /** Partida de clase (código de reto): se juega igual, pero los minijuegos no dan premio. */
  challenge?: boolean;
}

export function newGame(opts: NewGameOptions): void {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  game?.destroy();
  rookie.value = null;
  teaching.value = opts.challenge === true;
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

/**
 * Cambia de planta: se cierran las puertas del ascensor, se monta la vista de la otra planta y se abren.
 * Con movimiento reducido el cambio es inmediato. La simulación sigue igual: solo cambia lo que se mira.
 * Quien va a pie sale del ascensor en la otra planta (las zonas comunes solo se miran desde arriba).
 */
export function changeFloor(id: string): void {
  if (!container || !hasSession() || lift.value) return;
  const level = areaLevel(id);
  const here = commonFloor.value;
  if (level === null ? here === null && floor.value === id : here === level) return;
  if (level === null && !getSession().sim.units[id]) return;
  const onFoot = walkMode.value;
  const swap = () => {
    if (level === null) goToFloor(id);
    else goToArea(level);
    game?.destroy();
    game = tryStartGame(container!, onFoot ? 'lift' : '');
  };
  travel(id, swap);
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
