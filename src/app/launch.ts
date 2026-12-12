// Ciclo de vida de la partida: menú → partida (motor + escena Phaser) → informe final.
// Cada partida nueva crea su propia instancia de Phaser: así la escena no arrastra estado de la anterior.

import type Phaser from 'phaser';
import { startGame } from '../game/startGame';
import { loadJSON, saveJSON } from './storage';
import { endSession, screen, startSession, tutorial } from './store';

let container: HTMLElement | null = null;
let game: Phaser.Game | null = null;

export function initLaunch(gameEl: HTMLElement): void {
  container = gameEl;
}

export interface NewGameOptions {
  seed?: number;
  tutorial: boolean;
}

export function newGame(opts: NewGameOptions): void {
  if (!container) throw new Error('initLaunch() no se ha llamado');
  game?.destroy(true);
  startSession('uci-kpc', opts.seed);
  tutorial.value = { active: opts.tutorial, step: 0, showing: false };
  game = startGame(container);
}

export function toMenu(): void {
  endSession();
  game?.destroy(true);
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
