// Música de fondo procedural, sintetizada con Web Audio (sin archivos ni muestras de terceros): flauta,
// caramillo, arpa, cuerdas y bajo con un poco de sala, sobre la partitura de musicScore.ts. Es solo
// decorado: no transmite información, así que silenciarla no quita nada.

import { effect } from '@preact/signals';
import { BEATS_PER_BAR, CHORDS, SCORE, frequency } from './musicScore';
import { music } from './settings';
import { audioContext } from './sound';

const BPM = 80;
const BEAT = 60 / BPM;
const LOOKAHEAD = 0.3; // s de audio programado por adelantado
const TICK_MS = 60;
const VOLUME = 0.8;
const REVERB_S = 2.6;

interface Band {
  bar(index: number, t: number): void;
}

/** Cuerda pulsada (Karplus-Strong): ruido que da vueltas por un filtro que lo va apagando. */
function pluckBuffer(a: BaseAudioContext, freq: number): AudioBuffer {
  const rate = a.sampleRate;
  const buffer = a.createBuffer(1, Math.floor(rate * 2.2), rate);
  const out = buffer.getChannelData(0);
  const period = Math.round(rate / freq);
  const line = new Float32Array(period);
  // Ruido ya suavizado: el ataque suena a yema de dedo y no a púa metálica.
  let prev = 0;
  for (let i = 0; i < period; i++) {
    prev = 0.5 * prev + 0.5 * (Math.random() * 2 - 1);
    line[i] = prev;
  }
  const decay = Math.pow(0.001, period / (rate * 2.4));
  for (let i = 0; i < out.length; i++) {
    const j = i % period;
    const v = line[j]!;
    out[i] = v;
    line[j] = decay * 0.5 * (v + line[(j + 1) % period]!);
  }
  // Fundido final para que el corte del búfer no chasque.
  const tail = Math.floor(rate * 0.2);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i]! *= i / tail;
  return buffer;
}

/** Respuesta de sala generada: ruido estéreo que decae. */
function roomImpulse(a: BaseAudioContext): AudioBuffer {
  const length = Math.floor(a.sampleRate * REVERB_S);
  const buffer = a.createBuffer(2, length, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let prev = 0;
    for (let i = 0; i < length; i++) {
      prev = 0.6 * prev + 0.4 * (Math.random() * 2 - 1); // cola oscura, sin siseo
      data[i] = prev * Math.pow(1 - i / length, 3);
    }
  }
  return buffer;
}

export function createBand(a: BaseAudioContext, out: AudioNode): Band {
  const mix = a.createGain();
  const room = a.createConvolver();
  const wet = a.createGain();
  room.buffer = roomImpulse(a);
  wet.gain.value = 0.55;
  mix.connect(out);
  mix.connect(room).connect(wet).connect(out);

  const plucks = new Map<string, AudioBuffer>();

  /** Envolvente sostenida (ataque, meseta, suelta) conectada a la mezcla. */
  function envelope(t: number, dur: number, gain: number, attack: number, release: number): GainNode {
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release / 2));
    g.gain.linearRampToValueAtTime(0, t + dur + release / 2);
    g.connect(mix);
    return g;
  }

  function osc(type: OscillatorType, freq: number, t: number, end: number, to: AudioNode): OscillatorNode {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  }

  function lowpass(cutoff: number, to: AudioNode): BiquadFilterNode {
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    f.Q.value = 0.4;
    f.connect(to);
    return f;
  }

  /** Vibrato que entra poco a poco, como al soplar una nota larga. */
  function vibrato(t: number, end: number, depth: number, voices: readonly OscillatorNode[]): void {
    const amount = a.createGain();
    amount.gain.setValueAtTime(0, t);
    amount.gain.setValueAtTime(0, t + 0.25);
    amount.gain.linearRampToValueAtTime(depth, t + 0.7);
    osc('sine', 5.2, t, end, amount);
    for (const v of voices) amount.connect(v.detune);
  }

  function flute(freq: number, t: number, dur: number): void {
    const end = t + dur + 0.2;
    const env = envelope(t, dur, 0.13, 0.09, 0.22);
    const overtone = a.createGain();
    overtone.gain.value = 0.16;
    overtone.connect(env);
    vibrato(t, end, 11, [osc('sine', freq, t, end, env), osc('triangle', freq * 2, t, end, overtone)]);
  }

  function reed(freq: number, t: number, dur: number): void {
    const end = t + dur + 0.2;
    const env = envelope(t, dur, 0.075, 0.07, 0.25);
    const tone = lowpass(Math.min(freq * 3, 2200), env);
    vibrato(t, end, 9, [osc('sawtooth', freq, t, end, tone)]);
  }

  function strings(freq: number, t: number, dur: number): void {
    const end = t + dur + 0.8;
    const env = envelope(t, dur, 0.018, 0.7, 1.2);
    const tone = lowpass(900, env);
    for (const cents of [-7, 7]) osc('sawtooth', freq, t, end, tone).detune.value = cents;
  }

  function bass(freq: number, t: number, dur: number): void {
    const env = envelope(t, dur, 0.11, 0.05, 0.5);
    osc('triangle', freq, t, t + dur + 0.3, lowpass(500, env));
  }

  function harp(name: string, t: number, gain: number): void {
    let buffer = plucks.get(name);
    if (!buffer) plucks.set(name, (buffer = pluckBuffer(a, frequency(name))));
    const source = a.createBufferSource();
    const g = a.createGain();
    source.buffer = buffer;
    g.gain.value = gain;
    source.connect(g).connect(mix);
    source.start(t);
  }

  return {
    bar(index, t) {
      const { chord, lead, melody } = SCORE[index % SCORE.length]!;
      const [root, low, mid, high] = CHORDS[chord];
      const length = BEAT * BEATS_PER_BAR;
      bass(frequency(root), t, length * 0.9);
      for (const n of [low, mid, high]) strings(frequency(n), t, length);
      // Arpa en corcheas, subiendo y bajando, con el primer pulso algo más marcado.
      [low, mid, high, mid, high, mid].forEach((n, i) =>
        harp(n, t + (i * BEAT) / 2 + Math.random() * 0.012, i === 0 ? 0.2 : 0.12),
      );
      let cursor = t;
      for (const [name, beats] of melody) {
        const dur = beats * BEAT;
        if (name !== '-') (lead === 'flute' ? flute : reed)(frequency(name), cursor, dur * 0.95);
        cursor += dur;
      }
    },
  };
}

let master: GainNode | null = null;
let band: Band | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let bar = 0;
let nextTime = 0;
/** La música solo puede empezar tras un gesto del jugador (política de autoplay del navegador). */
let unlocked = false;

function pump(): void {
  const a = audioContext();
  if (!a || !band || a.state !== 'running') return;
  if (nextTime < a.currentTime) nextTime = a.currentTime + 0.05;
  while (nextTime < a.currentTime + LOOKAHEAD) {
    band.bar(bar, nextTime);
    nextTime += BEAT * BEATS_PER_BAR;
    bar = (bar + 1) % SCORE.length;
  }
}

function start(): void {
  if (timer !== null) return;
  const a = audioContext();
  if (!a) return;
  // Mesa nueva en cada arranque: lo que quedara programado de antes se queda en la mesa desconectada.
  master?.disconnect();
  master = a.createGain();
  master.connect(a.destination);
  band = createBand(a, master);
  if (a.state === 'suspended') void a.resume().catch(() => undefined);
  master.gain.setValueAtTime(0.0001, a.currentTime);
  master.gain.exponentialRampToValueAtTime(VOLUME, a.currentTime + 2);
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
