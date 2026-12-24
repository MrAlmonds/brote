import type { ComponentChildren } from 'preact';
import { floorKey } from '../game/logic/floors';
import { hospital } from '../scenarios/hospital';

/** Número de la planta de una unidad, como en el ascensor. */
export const wardKey = (id: string): string =>
  floorKey(hospital.floors.find((f) => f.unitId === id)?.level ?? 0);

/** Placa de una planta: su número sobre su color, igual en el inicio, el ascensor, el encargo y el informe. */
export function WardPlate({
  id,
  large = false,
  children,
}: {
  id: string;
  large?: boolean;
  /** Marca pequeña en la esquina (elegida, bloqueada). */
  children?: ComponentChildren;
}) {
  return (
    <span class={`ward-plate${large ? ' ward-plate-lg' : ''}`} data-ward={id} aria-hidden="true">
      {wardKey(id)}
      {children}
    </span>
  );
}
