// Planos de las zonas comunes (planta baja y sótano). Solo se visitan para mirar: no tienen camas y el
// motor no las simula. Leyenda del ASCII en src/engine/map.ts.

import type { MapDef, RoomDef } from '../engine/types';

const H = 13;

/** Límites (en x) de las tres franjas en que se reparte el ancho. */
export function areaSplit(width: number): { a: number; b: number } {
  return { a: Math.round(width / 3), b: Math.round((width * 2) / 3) };
}

/**
 * Planta baja (nivel 0): cafetería, vestíbulo y Urgencias, de oeste a este. Sótano (nivel -1): laboratorio y
 * farmacia. Sótano (nivel -2): central de esterilización y mantenimiento, con la lencería y los residuos
 * como decorado. `width` es el ancho de la planta de la misión, para que el edificio tenga la misma huella.
 */
export function buildAreaMap(level: number, width: number): MapDef {
  const g: string[][] = Array.from({ length: H }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || y === 0 || x === width - 1 || y === H - 1 ? '#' : '.',
    ),
  );
  const put = (x: number, y: number, ch: string) => (g[y]![x] = ch);
  const { a, b } = areaSplit(width);
  const ground = level === 0;
  const central = level <= -2;
  // Tabiques entre zonas, abiertos a la altura del pasillo.
  for (const x of ground ? [a, b] : [Math.round(width / 2)])
    for (let y = 1; y < H - 1; y++) if (y < 5 || y > 7) put(x, y, '#');
  put(width - 1, 6, 'E');
  put(1, 5, 'H');
  if (ground) {
    for (let x = 2; x < 7; x++) put(x, 2, 'N'); // barra de la cafetería
    const mid = Math.round((a + b) / 2);
    for (let x = mid - 2; x <= mid + 1; x++) put(x, 3, 'N'); // recepción
    put(b + 2, 5, 'H');
  } else if (central) {
    // Sótano −2: la central (mitad oeste) y el taller (mitad este). Aquí el mobiliario lo pone la vista:
    // el plano solo marca el punto de higiene de cada mitad, porque el material sigue un camino propio.
    const half = Math.round(width / 2);
    put(2, 5, 'H');
    put(half + 1, 7, 'H');
  } else {
    const half = Math.round(width / 2);
    for (let x = half + 3; x < half + 8; x++) put(x, 3, 'N'); // ventanilla de farmacia
    for (let x = half + 2; x < width - 2; x += 3) put(x, H - 2, 'T');
    for (let x = half + 10; x < width - 2; x += 3) put(x, 1, 'T');
    put(half - 2, 7, 'H');
  }
  const rooms: RoomDef[] = [
    { id: 'north', kind: 'support', rect: { x: 1, y: 1, w: width - 2, h: 4 } },
    { id: 'corridor', kind: 'corridor', rect: { x: 1, y: 5, w: width - 2, h: 3 } },
    { id: 'south', kind: 'support', rect: { x: 1, y: 8, w: width - 2, h: 4 } },
  ];
  return { rows: g.map((r) => r.join('')), rooms };
}
