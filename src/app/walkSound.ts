// Sonido del recorrido a pie, todo sintetizado: pasos, puertas, gel, el monitor y el respirador de la cama más cercana y
// el aire de la planta. Es ambiente: nada de lo que suena se deja de ver.

import { sound } from './settings';
import { audioContext } from './sound';

/** De qué lado llega (−1 a 1) y con qué fuerza (0 a 1). */
export interface Heard {
  pan: number;
  force: number;
}

type Ctx = BaseAudioContext;

const VOLUME = 0.9;
/** Latidos por minuto del monitor que se oye. */
const PULSE = 78;
/** Respiraciones por minuto del respirador. */
const BREATHS = 15;

let noise: AudioBuffer | null = null;
/** Dos segundos de ruido, el mismo para todo. */
function hiss(a: Ctx): AudioBuffer {
  if (noise && noise.sampleRate === a.sampleRate) return noise;
  noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** Una ráfaga de ruido filtrado: ataque corto y caída. */
function puff(
  a: Ctx,
  out: AudioNode,
  at: number,
  o: { type: BiquadFilterType; from: number; to: number; q: number; gain: number; rise: number; dur: number },
): void {
  const src = a.createBufferSource();
  src.buffer = hiss(a);
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = o.type;
  f.Q.value = o.q;
  f.frequency.setValueAtTime(o.from, at);
  f.frequency.exponentialRampToValueAtTime(o.to, at + o.dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(o.gain, at + o.rise);
  g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);
  src.connect(f).connect(g).connect(out);
  src.start(at, Math.random() * 1.5);
  src.stop(at + o.dur + 0.05);
}

function note(a: Ctx, out: AudioNode, at: number, freq: number, dur: number, gain: number): void {
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.setValueAtTime(gain, at + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function place(a: Ctx, out: AudioNode, pan: number): AudioNode {
  if (typeof a.createStereoPanner !== 'function') return out;
  const p = a.createStereoPanner();
  p.pan.value = pan;
  p.connect(out);
  return p;
}

export type WalkCue = 'step' | 'door' | 'gel' | 'water' | 'lift' | 'tap' | 'lamp' | 'found';

let foot = 1;
/** Un sonido suelto. Va aparte del ambiente para poder comprobarlo sin altavoces. */
export function renderCue(a: Ctx, out: AudioNode, cue: WalkCue, { pan, force }: Heard, at: number): void {
  switch (cue) {
    case 'step': {
      // Suela de goma sobre vinilo: un golpe sordo y un roce.
      foot = -foot;
      const to = place(a, out, foot * 0.14);
      const lift = 0.92 + Math.random() * 0.16;
      puff(a, to, at, {
        type: 'lowpass',
        from: 260 * lift,
        to: 90,
        q: 0.8,
        gain: 0.9 * force,
        rise: 0.006,
        dur: 0.11,
      });
      // Un altavoz de móvil no da graves: sin este roce no se oirían los pasos.
      puff(a, to, at + 0.012, {
        type: 'bandpass',
        from: 1300 * lift,
        to: 800,
        q: 0.8,
        gain: 0.17 * force,
        rise: 0.008,
        dur: 0.075,
      });
      break;
    }
    case 'door': {
      // Puerta corredera: el carril y el tope.
      const to = place(a, out, pan);
      puff(a, to, at, {
        type: 'bandpass',
        from: 340,
        to: 760,
        q: 1.2,
        gain: 0.3 * force,
        rise: 0.09,
        dur: 0.46,
      });
      puff(a, to, at + 0.4, {
        type: 'lowpass',
        from: 420,
        to: 110,
        q: 0.8,
        gain: 0.55 * force,
        rise: 0.006,
        dur: 0.12,
      });
      break;
    }
    case 'gel': {
      // Pulsación, chorrito y manos que se frotan.
      puff(a, out, at, {
        type: 'lowpass',
        from: 420,
        to: 160,
        q: 0.9,
        gain: 0.45,
        rise: 0.005,
        dur: 0.07,
      });
      puff(a, out, at + 0.07, {
        type: 'bandpass',
        from: 2600,
        to: 1200,
        q: 1.6,
        gain: 0.12,
        rise: 0.03,
        dur: 0.2,
      });
      for (let k = 0; k < 5; k++)
        puff(a, out, at + 0.42 + k * 0.17, {
          type: 'bandpass',
          from: k % 2 ? 1700 : 1250,
          to: k % 2 ? 1250 : 1700,
          q: 0.7,
          gain: 0.075,
          rise: 0.06,
          dur: 0.17,
        });
      break;
    }
    case 'water':
      puff(a, out, at, {
        type: 'bandpass',
        from: 1500,
        to: 1900,
        q: 0.5,
        gain: 0.085,
        rise: 0.12,
        dur: 1.5,
      });
      for (let k = 0; k < 9; k++) note(a, out, at + 0.12 + k * 0.14, 520 + ((k * 137) % 340), 0.05, 0.012);
      break;
    case 'lift':
      note(a, out, at, 784, 0.42, 0.05);
      note(a, out, at + 0.2, 988, 0.6, 0.05);
      break;
    case 'tap':
      puff(a, out, at, {
        type: 'bandpass',
        from: 900,
        to: 500,
        q: 1,
        gain: 0.26,
        rise: 0.004,
        dur: 0.05,
      });
      break;
    case 'lamp':
      // El pulsador de la linterna: baja y salta.
      for (const [when, from] of [
        [0, 2400],
        [0.055, 3400],
      ] as const)
        puff(a, out, at + when, {
          type: 'bandpass',
          from,
          to: from * 0.6,
          q: 2.2,
          gain: 0.3,
          rise: 0.002,
          dur: 0.024,
        });
      break;
    case 'found': {
      // Una campanilla que sube con cada marca (`force` es la parte ya encontrada); la última cierra el acorde.
      const scale = [659.3, 740, 880, 987.8, 1108.7, 1318.5];
      const base = scale[Math.min(scale.length - 1, Math.floor(force * (scale.length - 0.01)))]!;
      note(a, out, at, base, 0.22, 0.05);
      note(a, out, at + 0.07, base * 1.5, 0.3, 0.035);
      if (force >= 1)
        [659.3, 880, 1108.7, 1318.5].forEach((f, k) => note(a, out, at + 0.26 + k * 0.09, f, 0.5, 0.04));
    }
  }
}

/** Un latido en el monitor más cercano. */
export function renderBeat(a: Ctx, out: AudioNode, { pan, force }: Heard, at: number): void {
  note(a, place(a, out, pan), at, 920, 0.085, 0.06 * force ** 1.3);
}

/** Una respiración del ventilador: entra el aire y sale. */
export function renderBreath(a: Ctx, out: AudioNode, { pan, force }: Heard, at: number): void {
  const to = place(a, out, pan);
  const g = 0.16 * force;
  puff(a, to, at, { type: 'bandpass', from: 420, to: 880, q: 0.8, gain: g, rise: 0.7, dur: 1.15 });
  puff(a, to, at + 1.23, {
    type: 'bandpass',
    from: 700,
    to: 300,
    q: 0.7,
    gain: g * 0.7,
    rise: 0.12,
    dur: 1.3,
  });
}

/** Aire acondicionado y fluorescentes: apenas un fondo para que la planta no esté muda. */
export function roomTone(a: Ctx, out: AudioNode): AudioScheduledSourceNode[] {
  const parts: AudioScheduledSourceNode[] = [];
  for (const [freq, gain] of [
    [150, 0.05],
    [620, 0.006],
  ] as const) {
    const src = a.createBufferSource();
    src.buffer = hiss(a);
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = 2;
    const f = a.createBiquadFilter();
    f.type = freq < 300 ? 'lowpass' : 'bandpass';
    f.frequency.value = freq;
    const g = a.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(out);
    src.start();
    parts.push(src);
  }
  return parts;
}

let master: GainNode | null = null;
let tone: AudioScheduledSourceNode[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let monitor: Heard = { pan: 0, force: 0 };
let breather: Heard = { pan: 0, force: 0 };
let nextBeat = 0;
let nextBreath = 0;

/** Lo que se oye alrededor cambia al andar: el monitor y el respirador más cercanos. */
export function hear(beep: Heard, vent: Heard): void {
  monitor = beep;
  breather = vent;
}

export function walkCue(cue: WalkCue, heard: Heard = { pan: 0, force: 1 }): void {
  if (!master || document.hidden) return;
  renderCue(master.context, master, cue, heard, master.context.currentTime);
}

function tick(a: AudioContext, paused: () => boolean): void {
  if (document.hidden || a.state !== 'running' || !master) return;
  const now = a.currentTime;
  // Se programa un poco por delante: así el ritmo no depende de cuándo despierte el temporizador.
  const soon = now + 0.15;
  // Con el reloj parado, los aparatos también callan.
  const live = !paused();
  if (nextBeat < soon) {
    const at = Math.max(nextBeat, now + 0.01);
    if (live && monitor.force > 0.05) renderBeat(a, master, monitor, at);
    nextBeat = at + 60 / PULSE;
  }
  if (nextBreath < soon) {
    const at = Math.max(nextBreath, now + 0.01);
    if (live && breather.force > 0.05) renderBreath(a, master, breather, at);
    nextBreath = at + 60 / BREATHS;
  }
}

/** Empieza el ambiente. Solo tras un gesto del jugador, que es como se entra en el recorrido. */
export function startWalkSound(paused: () => boolean): void {
  stopWalkSound();
  if (!sound.value) return;
  const a = audioContext();
  if (!a) return;
  if (a.state !== 'running') void a.resume().catch(() => undefined);
  master = a.createGain();
  master.gain.setValueAtTime(0.0001, a.currentTime);
  master.gain.exponentialRampToValueAtTime(VOLUME, a.currentTime + 0.7);
  master.connect(a.destination);
  tone = roomTone(a, master);
  nextBeat = a.currentTime + 0.6;
  nextBreath = a.currentTime + 0.9;
  timer = setInterval(() => tick(a, paused), 60);
}

export function stopWalkSound(): void {
  if (timer !== null) clearInterval(timer);
  timer = null;
  monitor = breather = { pan: 0, force: 0 };
  if (!master) return;
  const g = master;
  const parts = tone;
  master = null;
  tone = [];
  const end = g.context.currentTime + 0.25;
  g.gain.cancelScheduledValues(g.context.currentTime);
  g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), g.context.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  for (const s of parts) s.stop(end + 0.02);
  setTimeout(() => g.disconnect(), 400);
}
