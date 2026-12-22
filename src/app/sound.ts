// Sonidos propios, sintetizados con Web Audio (sin archivos ni muestras de terceros). Cada sonido tiene
// su equivalente visual (aviso, globo o símbolo), así que silenciarlos no quita información.

import { sound } from './settings';

export type Cue = 'positive' | 'alert' | 'death' | 'notice' | 'spread';

let ctx: AudioContext | null = null;

/** Contexto de audio compartido por los sonidos y la música de fondo (se crea al primer uso). */
export function audioContext(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    return ctx;
  } catch {
    return null;
  }
}

function audio(): AudioContext | null {
  if (!sound.value) return null;
  const a = audioContext();
  if (a?.state === 'suspended') void a.resume();
  return a;
}

/** Una nota suave: seno con ataque corto y caída exponencial. */
function tone(a: AudioContext, freq: number, start: number, dur: number, gain: number): void {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  const t0 = a.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

/**
 * Positivo: dos notas ascendentes. Alerta: tres toques. Muerte: una nota grave y breve. Aviso: un toque.
 * Contagio (en la película del informe): dos notas graves que bajan.
 */
export function play(cue: Cue): void {
  const a = audio();
  if (!a) return;
  switch (cue) {
    case 'positive':
      tone(a, 660, 0, 0.25, 0.08);
      tone(a, 880, 0.12, 0.3, 0.08);
      break;
    case 'alert':
      for (const s of [0, 0.16, 0.32]) tone(a, 740, s, 0.14, 0.07);
      break;
    case 'death':
      tone(a, 220, 0, 0.9, 0.06);
      break;
    case 'notice':
      tone(a, 520, 0, 0.2, 0.06);
      break;
    case 'spread':
      tone(a, 330, 0, 0.22, 0.06);
      tone(a, 247, 0.1, 0.45, 0.06);
      break;
  }
}

/** El navegador solo deja sonar tras un gesto: se prepara el contexto al primer toque o tecla. */
if (typeof window !== 'undefined')
  for (const ev of ['pointerdown', 'keydown'] as const)
    window.addEventListener(ev, () => sound.value && audio(), { once: true, passive: true });
