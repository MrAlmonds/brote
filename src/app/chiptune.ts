// La música de los minijuegos: toca las canciones de `game/logic/tunes.ts` con osciladores, como una consola antigua
// (melodía y arpegio de onda cuadrada, bajo triangular y batería de ruido). Sustituye al tema del hospital mientras se
// juega y obedece al mismo ajuste de música. Es decorado: silenciarla no quita información.

import { effect } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { chordOf, hertz, leadOf, STEPS, TUNES, type Tune, type TuneId } from '../game/logic/tunes';
import { music } from './settings';
import { audioContext } from './sound';
import { tune } from './tune';

const VOLUME = 0.5;
/** En la pausa y en las tarjetas suena más baja. */
const HUSH = 0.4;
const AHEAD_S = 0.25;
const TICK_MS = 60;

interface Band {
  a: BaseAudioContext;
  out: AudioNode;
  noise: AudioBuffer;
  pulse: PeriodicWave;
}

/** Los instrumentos, listos para tocar en `to`. */
export function band(a: BaseAudioContext, to: AudioNode): Band {
  const noise = a.createBuffer(1, a.sampleRate / 2, a.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // Pulso del 25 %, el timbre de los primeros chips.
  const n = 24;
  const real = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
  return { a, out: to, noise, pulse: a.createPeriodicWave(real, new Float32Array(n)) };
}

function voice(
  b: Band,
  wave: 'pulse' | 'square' | 'triangle',
  f: number,
  at: number,
  len: number,
  vol: number,
) {
  const o = b.a.createOscillator();
  const g = b.a.createGain();
  if (wave === 'pulse') o.setPeriodicWave(b.pulse);
  else o.type = wave;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.006);
  g.gain.linearRampToValueAtTime(vol * 0.6, at + len * 0.7);
  g.gain.linearRampToValueAtTime(0, at + len);
  o.connect(g).connect(b.out);
  o.start(at);
  o.stop(at + len + 0.01);
  return o;
}
function hiss(b: Band, at: number, len: number, vol: number, cut: number): void {
  const n = b.a.createBufferSource();
  const f = b.a.createBiquadFilter();
  const g = b.a.createGain();
  n.buffer = b.noise;
  f.type = 'highpass';
  f.frequency.value = cut;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  n.connect(f).connect(g).connect(b.out);
  n.start(at, Math.random() * 0.3);
  n.stop(at + len);
}

type Score = { tune: Tune; lead: Map<number, { len: number; midi: number }>; length: number };
export function scoreOf(id: TuneId): Score {
  const t = TUNES[id];
  return { tune: t, lead: new Map(leadOf(t).map((n) => [n.at, n])), length: t.chords.length * STEPS };
}

/** Toca una semicorchea de la canción en el instante `at`; `step` es lo que dura cada una. */
export function playStep(b: Band, score: Score, i: number, at: number, step: number): void {
  const { tune: t, lead } = score;
  const bar = Math.floor(i / STEPS);
  const s = i % STEPS;
  if (s % 2) at += step * t.swing;
  const chord = chordOf(t.chords[bar]!);
  const groove = t.grooves[t.plan[bar]!]!;

  const n = lead.get(i);
  if (n) {
    const len = n.len * step * 0.92;
    const o = voice(b, 'pulse', hertz(n.midi), at, len, 0.17);
    // Las notas largas vibran un poco.
    if (n.len >= 4)
      for (let k = 0; at + 0.18 + k * 0.045 < at + len; k++)
        o.detune.setValueAtTime(k % 2 ? 14 : -14, at + 0.18 + k * 0.045);
  }
  voice(b, 'square', hertz(chord.notes[s % 4]!), at, step * 0.8, s % 4 === 0 ? 0.034 : 0.024);
  const low = groove.bass[s]!;
  if (low !== '.')
    voice(b, 'triangle', hertz(chord.root + (low === '8' ? 12 : low === '5' ? 7 : 0)), at, step * 1.5, 0.3);
  if (groove.kick[s] === 'x') {
    const o = voice(b, 'triangle', 150, at, 0.13, 0.42);
    o.frequency.setValueAtTime(150, at);
    o.frequency.exponentialRampToValueAtTime(42, at + 0.1);
  }
  if (groove.snare[s] === 'x') hiss(b, at, 0.13, 0.16, 1400);
  if (groove.hat[s] === 'x') hiss(b, at, 0.035, 0.06, 7000);
}

let playing: { id: TuneId; stop: () => void } | null = null;
let master: GainNode | null = null;
let players: Band | null = null;
let hushed = false;
let pace = 1;

function start(id: TuneId): void {
  const a = audioContext();
  if (!a) return;
  if (!master || !players) {
    master = a.createGain();
    master.connect(a.destination);
    players = band(a, master);
  }
  const b = players;
  // Cada canción lleva su propio volumen: al cambiar, las notas ya pedidas de la anterior se apagan.
  const own = a.createGain();
  own.connect(master);
  const mine: Band = { ...b, out: own };
  const score = scoreOf(id);
  let i = 0;
  let next = a.currentTime + 0.12;
  const timer = setInterval(() => {
    // No solo «suspended»: en iOS queda «interrupted» cuando otro audio toma la salida.
    if (a.state !== 'running') {
      void a.resume().catch(() => undefined);
      return;
    }
    // Tras un parón se sigue desde ahora, sin tocar de golpe lo atrasado.
    if (next < a.currentTime) next = a.currentTime + 0.05;
    while (next < a.currentTime + AHEAD_S) {
      const step = 60 / (score.tune.bpm * pace) / 4;
      playStep(mine, score, i, next, step);
      next += step;
      i = (i + 1) % score.length;
    }
  }, TICK_MS);
  playing = {
    id,
    stop: () => {
      clearInterval(timer);
      own.gain.setValueAtTime(1, a.currentTime);
      own.gain.linearRampToValueAtTime(0, a.currentTime + 0.12);
      setTimeout(() => own.disconnect(), 600);
    },
  };
  level(0);
}
function level(seconds = 0.25): void {
  const a = audioContext();
  if (!a || !master) return;
  master.gain.cancelScheduledValues(a.currentTime);
  master.gain.setTargetAtTime(VOLUME * (hushed ? HUSH : 1), a.currentTime, Math.max(0.01, seconds / 3));
}

function sync(): void {
  const want = music.value && !document.hidden ? tune.value : null;
  if (playing?.id === want) return;
  playing?.stop();
  playing = null;
  if (want) start(want);
}
let ready = false;

/**
 * Pone una canción mientras el componente está en pantalla. `loud`: se está jugando (si no, suena más baja).
 * `stage`: a cada nivel, un poco más deprisa.
 */
export function useTune(id: TuneId, loud: boolean, stage = 1): void {
  useEffect(() => {
    if (!ready) {
      ready = true;
      effect(sync);
      document.addEventListener('visibilitychange', sync);
    }
    tune.value = id;
    return () => {
      // Si ya la ha cambiado otra pantalla, no se toca.
      if (tune.peek() === id) tune.value = null;
    };
  }, [id]);
  useEffect(() => {
    hushed = !loud;
    level();
  }, [loud]);
  useEffect(() => {
    pace = Math.min(1.25, 1 + (stage - 1) * 0.02);
  }, [stage]);
}
