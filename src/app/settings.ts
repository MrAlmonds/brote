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
}

const KEY = 'view';
const saved = loadJSON<Partial<ViewSettings> | null>(KEY, null) ?? {};
// Quien pide menos movimiento al sistema empieza sin cámara de cine ni ciclo de luz (puede activarlos).
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const cinematic = signal(typeof saved.cinematic === 'boolean' ? saved.cinematic : !calm);
export const dayNight = signal(typeof saved.dayNight === 'boolean' ? saved.dayNight : !calm);
export const autoPause = signal(typeof saved.autoPause === 'boolean' ? saved.autoPause : true);
export const graphics = signal<Graphics>(
  GRAPHICS.includes(saved.graphics as Graphics) ? (saved.graphics as Graphics) : 'auto',
);

effect(() => {
  saveJSON(KEY, {
    cinematic: cinematic.value,
    dayNight: dayNight.value,
    graphics: graphics.value,
    autoPause: autoPause.value,
  } satisfies ViewSettings);
});
