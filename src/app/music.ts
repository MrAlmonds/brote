// Música de fondo procedural, sintetizada con Web Audio (sin archivos ni muestras de terceros): un bucle
// de cuatro compases en do mayor (C–Am–F–G) con cuerdas suaves, bajo, arpegio tipo arpa y una melodía
// tipo flauta. Es solo decorado: no transmite información, así que silenciarla no quita nada.

import { effect } from '@preact/signals';
import { music } from './settings';
import { audioContext } from './sound';

const BPM = 72;
const EIGHTH = 60 / BPM / 2;
const BAR = EIGHTH * 8;
const LOOP_STEPS = 32; // cuatro compases de corcheas
const LOOKAHEAD = 0.15; // s de audio programado por adelantado
const TICK_MS = 40;
const VOLUME = 0.8;

const N = {
  A2: 110.0,
  C3: 130.81,
  F2: 87.31,
  G2: 98.0,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
} as const;

interface Chord {
  root: number;
  third: number;
  fifth: number;
  bass: number;
}

const CHORDS: readonly Chord[] = [
  { root: N.C4, third: N.E4, fifth: N.G4, bass: N.C3 },
  { root: N.A3, third: N.C4, fifth: N.E4, bass: N.A2 },
  { root: N.F3, third: N.A3, fifth: N.C4, bass: N.F2 },
  { root: N.G3, third: N.B3, fifth: N.D4, bass: N.G2 },
];

/** Melodía por compases: [frecuencia, duración en corcheas]. Cada compás suma ocho corcheas. */
const MELODY: readonly (readonly [number, number])[][] = [
  [
    [N.E5, 2],
    [N.G5, 1],
    [N.A5, 1],
    [N.G5, 2],
    [N.D5, 1],
    [N.E5, 1],
  ],
  [
    [N.C5, 2],
    [N.E5, 1],
    [N.G5, 1],
    [N.A5, 2],
    [N.G5, 2],
  ],
  [
    [N.A5, 2],
    [N.F5, 1],
    [N.A5, 1],
    [N.G5, 2],
    [N.F5, 2],
  ],
  [
    [N.G4, 2],
    [N.B4, 2],
    [N.D5, 2],
    [N.C5, 2],
  ],
];

/** Mapa paso → nota de la melodía, construido una vez. */
const melodyAt = new Map<number, { freq: number; len: number }>();
MELODY.forEach((bar, b) => {
  let cursor = b * 8;
  for (const [freq, len] of bar) {
    melodyAt.set(cursor, { freq, len });
    cursor += len;
  }
});

/** Nota con ataque corto y caída exponencial. */
function note(
  a: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  freq: number,
  t0: number,
  dur: number,
  gain: number,
  attack: number,
): void {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function schedule(a: AudioContext, out: AudioNode, step: number, t: number): void {
  const chord = CHORDS[Math.floor(step / 8) % CHORDS.length] ?? CHORDS[0]!;
  const i = step % 8;
  if (i === 0) {
    // Cuerdas: tres notas del acorde que se solapan con el siguiente compás.
    for (const f of [chord.root, chord.third, chord.fifth]) note(a, out, 'sine', f, t, BAR + 0.6, 0.06, 0.6);
  }
  if (i === 0 || i === 4) note(a, out, 'triangle', chord.bass, t, EIGHTH * 4, 0.16, 0.02);
  if (i % 2 === 0) {
    // Arpegio en negras: raíz, tercera, quinta, tercera (una octava arriba, muy bajo).
    const tones = [chord.root, chord.third, chord.fifth, chord.third];
    note(a, out, 'triangle', (tones[(step >> 1) % 4] ?? chord.root) * 2, t, 0.6, 0.025, 0.005);
  }
  const m = melodyAt.get(step);
  if (m) note(a, out, 'triangle', m.freq, t, m.len * EIGHTH * 0.92, 0.11, 0.04);
}

let master: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextTime = 0;
/** La música solo puede empezar tras un gesto del jugador (política de autoplay del navegador). */
let unlocked = false;

function pump(): void {
  const a = audioContext();
  if (!a || !master || a.state !== 'running') return;
  if (nextTime < a.currentTime) nextTime = a.currentTime + 0.05;
  while (nextTime < a.currentTime + LOOKAHEAD) {
    schedule(a, master, step, nextTime);
    nextTime += EIGHTH;
    step = (step + 1) % LOOP_STEPS;
  }
}

function start(): void {
  if (timer !== null) return;
  const a = audioContext();
  if (!a) return;
  if (!master) {
    master = a.createGain();
    master.connect(a.destination);
  }
  if (a.state === 'suspended') void a.resume().catch(() => undefined);
  const g = master.gain;
  g.cancelScheduledValues(a.currentTime);
  g.setValueAtTime(0.0001, a.currentTime);
  g.exponentialRampToValueAtTime(VOLUME, a.currentTime + 2);
  nextTime = a.currentTime;
  timer = setInterval(pump, TICK_MS);
  pump();
}

function stop(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  const a = audioContext();
  if (!a || !master) return;
  const g = master.gain;
  g.cancelScheduledValues(a.currentTime);
  g.setValueAtTime(Math.max(g.value, 0.0001), a.currentTime);
  g.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.6);
}

/** Activa la música: la arranca y la para según el ajuste, y espera el primer gesto del jugador. */
export function initMusic(): void {
  effect(() => {
    if (!music.value) stop();
    else if (unlocked) start();
  });
  if (typeof window === 'undefined') return;
  // En captura: ningún elemento puede tragarse el gesto antes de que llegue aquí. Sigue escuchando para
  // reanudar el contexto si el navegador lo suspende (p. ej. al cambiar de pestaña).
  const onGesture = (): void => {
    unlocked = true;
    if (!music.value) return;
    const a = audioContext();
    if (a?.state === 'suspended') void a.resume().catch(() => undefined);
    start();
  };
  for (const ev of ['pointerdown', 'keydown'] as const)
    window.addEventListener(ev, onGesture, { capture: true, passive: true });
}
