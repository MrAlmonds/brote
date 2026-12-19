// Música de fondo: un tema en bucle (public/audio/theme.mp3, generado con la IA de Google; el archivo conserva
// su credencial de procedencia). Es solo decorado: no transmite información, así que silenciarla no quita nada.

import { effect } from '@preact/signals';
import { music } from './settings';
import { audioContext } from './sound';

/** El tema viene masterizado alto: se deja por debajo de los avisos del juego. */
const VOLUME = 0.35;
const FADE_IN_S = 2;
const FADE_OUT_S = 0.6;

let player: HTMLAudioElement | null = null;
/** El volumen pasa por Web Audio porque iOS no deja cambiarlo en el elemento. */
let master: GainNode | null = null;
let pausing: ReturnType<typeof setTimeout> | null = null;
/** La música solo puede empezar tras un gesto del jugador (política de autoplay del navegador). */
let unlocked = false;

function ramp(to: number, seconds: number): void {
  const a = audioContext();
  if (!a || !master) return;
  const g = master.gain;
  g.cancelScheduledValues(a.currentTime);
  g.setValueAtTime(Math.max(g.value, 0.0001), a.currentTime);
  g.exponentialRampToValueAtTime(to, a.currentTime + seconds);
}

function start(): void {
  const a = audioContext();
  if (!a) return;
  if (!player) {
    // Se descarga al sonar por primera vez: quien tenga la música quitada no la baja.
    player = new Audio(`${import.meta.env.BASE_URL}audio/theme.mp3`);
    player.loop = true;
    master = a.createGain();
    master.gain.value = 0.0001;
    a.createMediaElementSource(player).connect(master).connect(a.destination);
  }
  if (a.state === 'suspended') void a.resume().catch(() => undefined);
  if (pausing !== null) clearTimeout(pausing);
  else if (!player.paused) return;
  pausing = null;
  // Si el navegador no la deja sonar todavía, el siguiente gesto lo vuelve a intentar.
  void player.play().catch(() => undefined);
  ramp(VOLUME, FADE_IN_S);
}

/** Baja el volumen y pausa: al reactivarla sigue por donde iba. */
function stop(): void {
  if (!player || player.paused || pausing !== null) return;
  ramp(0.0001, FADE_OUT_S);
  pausing = setTimeout(() => {
    pausing = null;
    player?.pause();
  }, FADE_OUT_S * 1000);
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
    if (music.value) start();
  };
  for (const ev of ['pointerdown', 'keydown'] as const)
    window.addEventListener(ev, onGesture, { capture: true, passive: true });
}
