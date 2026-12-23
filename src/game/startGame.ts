import { GodotView } from './godot/GodotView';

/** Arranca la vista 3D dentro del contenedor dado. La UI (Preact) va en una capa HTML encima. */
/**
 * `from`: por dónde se llega a pie (`lift`, o la puerta `main` o `er`; vacío si no se va a pie).
 * `enter`: se ha cruzado andando una puerta desde la calle.
 */
export function startGame(parent: HTMLElement, from: string, enter: (door: string) => void): GodotView {
  return new GodotView(parent, from, enter);
}
