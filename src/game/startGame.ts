import { GodotView } from './godot/GodotView';

/** Arranca la vista 3D dentro del contenedor dado. La UI (Preact) va en una capa HTML encima. */
/** `onFoot`: se llega andando desde el ascensor. */
export function startGame(parent: HTMLElement, onFoot = false): GodotView {
  return new GodotView(parent, onFoot);
}
