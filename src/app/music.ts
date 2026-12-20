// Música de fondo: un tema en bucle (public/audio/theme.mp3, generado con la IA de Google; el archivo conserva
// su credencial de procedencia). Es solo decorado: no transmite información, así que silenciarla no quita nada.
//
// En el móvil, entrar en la partida descarga y arranca el hospital entero. Para que la música no se corte: el
// tema se descarga completo desde la portada, suena en un <audio> normal (sin depender del AudioContext) y, si
// el sistema lo pausa, se reanuda.

import { effect } from '@preact/signals';
import { music } from './settings';
import { audioContext } from './sound';

/** El tema viene masterizado alto: se deja por debajo de los avisos del juego. */
const VOLUME = 0.35;
const FADE_IN_S = 2;
const FADE_OUT_S = 0.6;
const FADE_STEP_MS = 50;
const RETRY_MS = 1000;

let player: HTMLAudioElement | null = null;
/** Solo donde no se puede cambiar el volumen del elemento (iOS): pasa por Web Audio. */
let master: GainNode | null = null;
let fade: ReturnType<typeof setInterval> | null = null;
/** La descarga completa del tema, como URL local. */
let local: string | null = null;
let downloading = false;
/** La música solo puede empezar tras un gesto del jugador (política de autoplay del navegador). */
let unlocked = false;

const source = (): string => `${import.meta.env.BASE_URL}audio/theme.mp3`;

/** ¿Debe estar sonando ahora mismo? */
const wanted = (): boolean => unlocked && music.value && !document.hidden;

function download(): void {
  if (downloading) return;
  downloading = true;
  fetch(source())
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    .then((blob) => {
      local = URL.createObjectURL(blob);
      // Si ya sonaba desde la red, sigue por el mismo punto desde la copia local.
      if (!player) return;
      const at = player.currentTime;
      player.src = local;
      player.currentTime = at;
      if (wanted()) play();
    })
    .catch(() => (downloading = false));
}

function setVolume(v: number): void {
  if (master) master.gain.value = v;
  else if (player) player.volume = v;
}

function rampTo(to: number, seconds: number, done?: () => void): void {
  if (fade !== null) clearInterval(fade);
  const from = master ? master.gain.value : (player?.volume ?? 0);
  const steps = Math.max(1, Math.round((seconds * 1000) / FADE_STEP_MS));
  let i = 0;
  fade = setInterval(() => {
    i++;
    setVolume(from + ((to - from) * i) / steps);
    if (i < steps) return;
    clearInterval(fade!);
    fade = null;
    done?.();
  }, FADE_STEP_MS);
}

function create(): HTMLAudioElement {
  const el = new Audio(local ?? source());
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  // iOS ignora el volumen del elemento.
  const a = el.volume === 0 ? null : audioContext();
  if (a) {
    master = a.createGain();
    master.gain.value = 0;
    a.createMediaElementSource(el).connect(master).connect(a.destination);
  }
  // Pausa que no ha pedido el juego (una llamada, el sistema): se reintenta.
  el.addEventListener('pause', () => {
    setTimeout(() => {
      if (wanted() && el.paused) play();
    }, RETRY_MS);
  });
  return el;
}

function play(): void {
  if (!player) return;
  if (master) {
    const a = audioContext();
    // No solo «suspended»: en iOS queda «interrupted» cuando otro audio toma la salida.
    if (a && a.state !== 'running') void a.resume().catch(() => undefined);
  }
  // Si el navegador no la deja sonar todavía, el siguiente gesto lo vuelve a intentar.
  if (player.paused) void player.play().catch(() => undefined);
}

function start(): void {
  download();
  player ??= create();
  const silent = player.paused;
  play();
  if (silent || fade !== null) rampTo(VOLUME, FADE_IN_S);
}

/** Baja el volumen y pausa: al reactivarla sigue por donde iba. */
function stop(): void {
  if (!player || player.paused) return;
  rampTo(0, FADE_OUT_S, () => player?.pause());
}

/** Activa la música: la arranca y la para según el ajuste, y espera el primer gesto del jugador. */
export function initMusic(): void {
  effect(() => {
    if (!music.value) stop();
    else if (unlocked) start();
  });
  if (typeof window === 'undefined') return;
  if (music.value) download();
  // En captura: ningún elemento puede tragarse el gesto antes de que llegue aquí. Con el dedo, el permiso
  // para sonar llega al levantarlo (pointerup), no al apoyarlo.
  const onGesture = (): void => {
    unlocked = true;
    // Mientras ya suena no se toca, para no rehacer el fundido en cada toque.
    if (music.value && (!player || player.paused || master)) start();
  };
  for (const ev of ['pointerdown', 'pointerup', 'keydown'] as const)
    window.addEventListener(ev, onGesture, { capture: true, passive: true });
  // Con la pestaña o la aplicación en segundo plano no suena.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) player?.pause();
    else if (wanted()) start();
  });
}
