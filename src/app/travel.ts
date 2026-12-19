// Viaje en ascensor: las puertas se cierran, cambia lo que se mira y se abren. Lo usan el cambio de planta
// y la salida a la entrada, cuya primera vez tarda en construirse: las puertas tapan esa espera.

import { prefersReducedMotion } from '../game/keyboard';
import { lift, outside, setOutside } from './store';

/** Duración (ms) de cada mitad del viaje: puertas que se cierran y que se abren. */
export const LIFT_MS = 380;
/** Destino de las puertas cuando se sale a la calle. */
export const STREET = 'street';
/** Si la pestaña está oculta no hay fotogramas: las puertas se abren igualmente. */
const DRAW_LIMIT_MS = 4000;

/** Espera a que Godot haya atendido el cambio y dibujado con él. */
function drawn(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, DRAW_LIMIT_MS);
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}

export function travel(to: string, swap: () => void): void {
  if (lift.value) return;
  if (prefersReducedMotion()) {
    swap();
    return;
  }
  lift.value = { to, phase: 'closing' };
  setTimeout(() => {
    // Si entre tanto se ha salido al menú, no hay nada que cambiar.
    if (!lift.value) return;
    swap();
    void drawn().then(() => {
      if (!lift.value) return;
      lift.value = { to, phase: 'opening' };
      setTimeout(() => (lift.value = null), LIFT_MS);
    });
  }, LIFT_MS);
}

/** Sale a la entrada del hospital o vuelve a la planta. */
export function goOutside(on: boolean, inside = ''): void {
  if (on !== outside.value) travel(on ? STREET : inside, () => setOutside(on));
}
