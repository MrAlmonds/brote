// Los juegos de los ordenadores del control: abrirlos y cerrarlos (el hospital espera, con el reloj parado), las mejores
// marcas y sus sonidos, sintetizados como los demás.

import { signal } from '@preact/signals';
import type { Cue } from '../game/cabinet';
import type { Beat } from '../game/logic/arcade';
import { sound } from './settings';
import { audioContext } from './sound';
import { loadJSON, saveJSON } from './storage';
import { getSession, hasSession, pauseMenu } from './store';

export const arcade = signal(false);

let resume = false;
export function openArcade(): void {
  if (arcade.peek() || !hasSession()) return;
  const clock = getSession().clock;
  resume = !clock.paused;
  if (resume) clock.togglePause();
  pauseMenu.value = false;
  arcade.value = true;
}
export function closeArcade(): void {
  arcade.value = false;
  if (!hasSession()) return;
  const clock = getSession().clock;
  if (resume && clock.paused) clock.togglePause();
}

/** Los juegos que hay, en el orden del escritorio. */
export const PC_GAMES = ['zone', 'gram', 'lysis'] as const;
export type PcGame = (typeof PC_GAMES)[number];
/** Dónde se guarda la marca de cada uno. La del primero es de cuando no había más. */
const SLOT: Record<PcGame, string> = { zone: 'arcade', gram: 'arcade-gram', lysis: 'arcade-lysis' };

export interface Best {
  score: number;
  wave: number;
}
export const bestArcade = (game: PcGame): Best | null => loadJSON<Best | null>(SLOT[game], null);
/** Guarda la marca si mejora la anterior y dice si lo ha hecho. */
export function recordArcade(game: PcGame, now: Best): boolean {
  if (now.score <= (bestArcade(game)?.score ?? 0)) return false;
  saveJSON(SLOT[game], now);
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
    if (b.type === 'shot') {
      if (b.kind === 'soap') blip('sine', 260, 520, 0.07, 0.03);
      else blip('triangle', b.kind === 'phage' ? 980 : 720, 240, 0.06, 0.03);
    } else if (b.type === 'pop') {
      if (b.kind === 'biofilm') blip('sawtooth', 200, 40, 0.8, 0.09);
      else blip('square', 190 + Math.min(500, b.points * 4), 70, 0.11, 0.035);
    } else if (b.type === 'nope') blip('square', 130, 110, 0.05, 0.03);
    else if (b.type === 'plasmid') blip('sine', 1200, 1700, 0.14, 0.035);
    else if (b.type === 'zone') blip('sine', 90, 640, 0.55, 0.12);
    else if (b.type === 'hurt' || b.type === 'block') blip('sawtooth', 240, 60, 0.3, 0.08);
    else if (b.type === 'pickup') [523, 784].forEach((f, i) => blip('triangle', f, f, 0.12, 0.06, i * 0.08));
    else if (b.type === 'wave')
      [330, 440, 554].forEach((f, i) => blip('triangle', f, f, 0.14, 0.05, i * 0.1));
    else if (b.type === 'over') [392, 294, 196].forEach((f, i) => blip('triangle', f, f, 0.3, 0.07, i * 0.2));
  }
}

const notes = (list: readonly number[], dur: number, gain: number, step: number) =>
  list.forEach((f, i) => blip('triangle', f, f, dur, gain, i * step));

/** Los sonidos de los demás juegos del ordenador; de los que se repiten, uno por paso. */
export function playCues(cues: readonly Cue[]): void {
  const once = new Set<string>();
  for (const cue of cues) {
    const id = typeof cue === 'string' ? cue : 'chain';
    if (once.has(id)) continue;
    once.add(id);
    // Cada eslabón de la cadena sube una nota de la escala.
    if (typeof cue === 'object') {
      const tone = [0, 2, 4, 7, 9][(cue.chain - 1) % 5]! + 12 * Math.min(2, Math.floor((cue.chain - 1) / 5));
      const f = 330 * 2 ** (tone / 12);
      blip('triangle', f, f, 0.16, 0.05);
      blip('square', 180, 60, 0.08, 0.02);
    } else if (cue === 'shot') blip('triangle', 760, 300, 0.05, 0.016);
    else if (cue === 'hit') blip('sine', 420, 300, 0.04, 0.02);
    else if (cue === 'pop') blip('square', 260, 80, 0.1, 0.03);
    else if (cue === 'swap') blip('square', 440, 660, 0.05, 0.02);
    else if (cue === 'strip') blip('triangle', 1300, 700, 0.09, 0.035);
    else if (cue === 'boom') blip('sawtooth', 200, 40, 0.8, 0.09);
    else if (cue === 'nope') blip('square', 130, 110, 0.05, 0.022);
    else if (cue === 'infect') blip('sine', 900, 300, 0.12, 0.05);
    else if (cue === 'surge') blip('sine', 90, 760, 0.6, 0.11);
    else if (cue === 'hurt') blip('sawtooth', 240, 60, 0.3, 0.07);
    else if (cue === 'gain') notes([523, 784], 0.12, 0.06, 0.08);
    else if (cue === 'stage') notes([330, 440, 554], 0.14, 0.05, 0.1);
    else notes([392, 294, 196], 0.3, 0.07, 0.2);
  }
}
