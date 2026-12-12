// Ciclo de vida de la partida: menú → partida (motor + vista 3D) → informe final.
// Cada partida nueva crea su propia vista: así la escena no arrastra estado de la anterior.

import { startGame } from '../game/startGame';
import { loadJSON, saveJSON } from './storage';
import { endSession, screen, startSession, tutorial } from './store';

let container: HTMLElement | null = null;
let game: { destroy(): void } | null = null;

export function initLaunch(gameEl: HTMLElement): void {
  container = gameEl;
}

export interface NewGameOptions {
  seed?: number;
  tutorial: boolean;
}

export function newGame(opts: NewGameOptions): void {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  game?.destroy();
  startSession('uci-kpc', opts.seed);
  tutorial.value = { active: opts.tutorial, step: 0, showing: false };
  game = startGame(container);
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
