// Los minijuegos del hospital: abrirlos y cerrarlos (con el reloj parado), saber cuáles se han encontrado ya
// y cobrar el premio. No se abren solos: se encuentran tocando cosas de la planta (la central, el carro de
// limpieza, los contenedores del control) y también están en el menú de pausa, una vez encontrados.
//
// El premio es una acción más de la partida: queda en el registro, así que repetirla con la misma semilla da
// el mismo resultado. Uno por semana de juego como mucho, por jugar y no por puntuar; en modo docente, ninguno.

import { signal } from '@preact/signals';
import type { MinigameId } from '../engine';
import type { Beat } from '../game/logic/minigames';
import { sound } from './settings';
import { audioContext } from './sound';
import { loadJSON, saveJSON } from './storage';
import { dispatch, getSession, hasSession, pauseMenu, view } from './store';

export const MINIGAMES: MinigameId[] = ['trace', 'clean', 'waste'];

/** El minijuego abierto, si hay alguno. */
export const minigame = signal<MinigameId | null>(null);
/** Partida de clase: se juega igual, pero sin premio (todos compiten con las mismas cartas). */
export const teaching = signal(false);

interface Found {
  found: MinigameId[];
  best: Partial<Record<MinigameId, number>>;
}
const KEY = 'minigames';
const state = (): Found => loadJSON<Found>(KEY, { found: [], best: {} });

/** Los que ya se han encontrado en este navegador (el menú de pausa solo enseña esos). */
export const foundGames = signal<MinigameId[]>(state().found);
export const bestOf = (id: MinigameId): number => state().best[id] ?? 0;

/** Marca uno como encontrado la primera vez que se toca su cacharro. */
export function findGame(id: MinigameId): void {
  const s = state();
  if (s.found.includes(id)) return;
  s.found = [...s.found, id];
  saveJSON(KEY, s);
  foundGames.value = s.found;
}

/** Guarda la marca si mejora la anterior y dice si lo ha hecho. */
export function recordScore(id: MinigameId, score: number): boolean {
  const s = state();
  if (score <= (s.best[id] ?? 0)) return false;
  s.best[id] = score;
  saveJSON(KEY, s);
  return true;
}

let resume = false;
export function openMinigame(id: MinigameId): void {
  if (minigame.peek() || !hasSession()) return;
  findGame(id);
  const clock = getSession().clock;
  resume = !clock.paused;
  if (resume) clock.togglePause();
  pauseMenu.value = false;
  minigame.value = id;
}

export function closeMinigame(): void {
  minigame.value = null;
  if (!hasSession()) return;
  const clock = getSession().clock;
  if (resume && clock.paused) clock.togglePause();
}

/** Semilla del minijuego: la de la partida y el tick, para que cada rato salga distinto. */
export function minigameSeed(): number {
  const v = view.peek();
  return ((v?.tick ?? 0) * 2654435761 + (v?.day ?? 0)) >>> 0;
}

/** ¿Queda premio esta semana? (En modo docente, nunca.) */
export function rewardAvailable(): boolean {
  if (teaching.peek() || !hasSession()) return false;
  const v = view.peek();
  return v ? v.minigameReward : false;
}

/** Cobra el premio del minijuego, si toca. Devuelve si se ha cobrado. */
export function claimReward(id: MinigameId): boolean {
  if (!rewardAvailable()) return false;
  dispatch({ type: 'minigameReward', game: id });
  return true;
}

function blip(type: OscillatorType, from: number, to: number, dur: number, gain: number, delay = 0): void {
  if (!sound.peek()) return;
  const a = audioContext();
  if (!a) return;
  if (a.state === 'suspended') void a.resume();
  const o = a.createOscillator();
  const g = a.createGain();
  const t0 = a.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(from, t0);
  o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Cada cosa que pasa, con su sonido; de las que se repiten, una por paso. */
export function playBeats(beats: readonly Beat[]): void {
  const once = new Set<string>();
  for (const b of beats) {
    if (once.has(b.type)) continue;
    once.add(b.type);
    if (b.type === 'good') [660, 880].forEach((f, i) => blip('triangle', f, f, 0.1, 0.045, i * 0.07));
    else if (b.type === 'bad') blip('sawtooth', 220, 90, 0.22, 0.06);
    else if (b.type === 'miss') blip('square', 180, 140, 0.16, 0.04);
    else if (b.type === 'pick') blip('sine', 520, 760, 0.08, 0.035);
    else if (b.type === 'round')
      [523, 659, 784].forEach((f, i) => blip('triangle', f, f, 0.13, 0.05, i * 0.09));
    else if (b.type === 'over') [523, 392, 262].forEach((f, i) => blip('triangle', f, f, 0.3, 0.06, i * 0.2));
  }
}
