import { GodotView } from './godot/GodotView';

/** Arranca la vista 3D dentro del contenedor dado. La UI (Preact) va en una capa HTML encima. */
export function startGame(parent: HTMLElement): GodotView {
  return new GodotView(parent);
}
