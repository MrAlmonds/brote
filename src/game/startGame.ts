import { HospitalView } from './view3d/HospitalView';

/** Arranca la vista 3D dentro del contenedor dado. La UI (Preact) va en una capa HTML encima. */
export function startGame(parent: HTMLElement): HospitalView {
  return new HospitalView(parent);
}
