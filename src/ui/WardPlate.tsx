import type { ComponentChildren } from 'preact';
import { floorKey } from '../game/logic/floors';
import { hospital } from '../scenarios/hospital';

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
  const level = hospital.floors.find((f) => f.unitId === id)?.level ?? 0;
  return (
    <span class={`ward-plate${large ? ' ward-plate-lg' : ''}`} data-ward={id} aria-hidden="true">
      {floorKey(level)}
      {children}
    </span>
  );
}
