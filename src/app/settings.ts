// Preferencias de la vista, guardadas en el navegador (storage.ts).

import { effect, signal } from '@preact/signals';
import { loadJSON, saveJSON } from './storage';

export const GRAPHICS = ['auto', 'high', 'medium', 'low'] as const;
export type Graphics = (typeof GRAPHICS)[number];

interface ViewSettings {
  /** La cámara se acerca sola a los pacientes y a quien habla en un aviso. */
  cinematic: boolean;
  /** Ciclo de día y noche. */
  dayNight: boolean;
  graphics: Graphics;
  /** El reloj se para solo con el primer positivo de un paciente, una alerta o una muerte. */
  autoPause: boolean;
  /** Sonidos sintetizados (positivos, alertas, muertes y avisos). */
  sound: boolean;
  /** Música de fondo tranquila, sintetizada (music.ts). */
  music: boolean;
  /** Calidad a la que bajó la vista automática en este aparato (se recuerda para la próxima partida). */
  autoLevel?: 0 | 1 | 2;
  /** Escalón de resolución al que bajó la planta de Godot en este aparato (`godot/engine.ts`). */
  pixelStep?: number;
}

const KEY = 'view';
const saved = loadJSON<Partial<ViewSettings> | null>(KEY, null) ?? {};
// Quien pide menos movimiento al sistema empieza sin cámara de cine ni ciclo de luz (puede activarlos).
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const cinematic = signal(typeof saved.cinematic === 'boolean' ? saved.cinematic : !calm);
export const dayNight = signal(typeof saved.dayNight === 'boolean' ? saved.dayNight : !calm);
export const autoPause = signal(typeof saved.autoPause === 'boolean' ? saved.autoPause : true);
export const sound = signal(typeof saved.sound === 'boolean' ? saved.sound : true);
export const music = signal(typeof saved.music === 'boolean' ? saved.music : true);
export const autoLevel = signal<0 | 1 | 2 | null>(
  saved.autoLevel === 0 || saved.autoLevel === 1 || saved.autoLevel === 2 ? saved.autoLevel : null,
);
export const pixelStep = signal<number | null>(
  [0, 1, 2, 3].includes(saved.pixelStep as number) ? (saved.pixelStep as number) : null,
);
export const graphics = signal<Graphics>(
  GRAPHICS.includes(saved.graphics as Graphics) ? (saved.graphics as Graphics) : 'auto',
);

effect(() => {
  saveJSON(KEY, {
    cinematic: cinematic.value,
    dayNight: dayNight.value,
    graphics: graphics.value,
    autoPause: autoPause.value,
    sound: sound.value,
    music: music.value,
    ...(autoLevel.value === null ? {} : { autoLevel: autoLevel.value }),
    ...(pixelStep.value === null ? {} : { pixelStep: pixelStep.value }),
  } satisfies ViewSettings);
});
