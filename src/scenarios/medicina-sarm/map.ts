import type { MapDef, RoomDef } from '../../engine/types';

// Planta de medicina de 30 camas: 6 habitaciones dobles arriba, y abajo 2 salas de 4 camas, 4 habitaciones
// dobles y 2 habitaciones individuales de aislamiento. Las pone un generador para no equivocar el ASCII.
// Leyenda en src/engine/map.ts (las camas van de la a a la z y luego del 0 al 9).

const W = 43; // 7 módulos de 6 columnas + la pared final
const BEDS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function blank(): string[][] {
  const rows: string[][] = [];
  for (let y = 0; y < 13; y++) rows.push(Array.from({ length: W }, () => '#'));
  return rows;
}

function build(): { rows: string[]; rooms: RoomDef[] } {
  const g = blank();
  const rooms: RoomDef[] = [];
  let bed = 0;
  const nextBed = () => BEDS[bed++]!;
  const put = (x: number, y: number, ch: string) => (g[y]![x] = ch);
  const carve = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, '.');
  };

  // Pasillo central (filas 5–7).
  carve(1, 5, 41, 3);
  put(1, 5, 'H');
  put(42, 6, 'E');
  for (const x of [8, 9, 10, 11]) put(x, 6, 'N');
  put(22, 6, 'H');
  put(34, 5, 'H');
  put(24, 7, 'H');

  // Fila superior: 6 habitaciones dobles y una sala de material.
  for (let k = 0; k < 7; k++) {
    const x0 = 6 * k + 1;
    carve(x0, 1, 5, 3);
    put(x0 + 2, 4, 'D');
    if (k < 6) {
      put(x0, 1, nextBed());
      put(x0 + 2, 1, 'S');
      put(x0 + 4, 1, nextBed());
      rooms.push({ id: `top${k + 1}`, kind: 'bay', rect: { x: x0, y: 1, w: 5, h: 3 } });
    } else {
      for (const x of [x0, x0 + 1, x0 + 2]) put(x, 1, 'T');
      put(x0 + 4, 1, 'H');
      rooms.push({ id: 'store', kind: 'support', rect: { x: x0, y: 1, w: 5, h: 3 } });
    }
  }

  // Fila inferior: 2 salas de 4 camas, 4 habitaciones dobles y 2 individuales.
  for (let k = 0; k < 6; k++) {
    const x0 = 6 * k + 1;
    carve(x0, 9, 5, 3);
    put(x0 + 1, 8, 'D');
    if (k < 2) {
      put(x0, 9, nextBed());
      put(x0 + 2, 9, 'S');
      put(x0 + 4, 9, nextBed());
      put(x0, 11, nextBed());
      put(x0 + 4, 11, nextBed());
      rooms.push({ id: `ward${k + 1}`, kind: 'bay', rect: { x: x0, y: 9, w: 5, h: 3 } });
    } else {
      put(x0, 9, nextBed());
      put(x0 + 2, 9, 'S');
      put(x0 + 4, 9, nextBed());
      rooms.push({ id: `bot${k - 1}`, kind: 'bay', rect: { x: x0, y: 9, w: 5, h: 3 } });
    }
  }
  // Dos individuales de 2 columnas de ancho en el último módulo.
  for (let k = 0; k < 2; k++) {
    const x0 = 37 + 3 * k;
    carve(x0, 9, 2, 3);
    put(x0, 8, 'D');
    put(x0 + 1, 9, 'S');
    put(x0, 11, nextBed());
    rooms.push({ id: `iso${k + 1}`, kind: 'single', rect: { x: x0, y: 9, w: 2, h: 3 } });
  }
  rooms.push({ id: 'corridor', kind: 'corridor', rect: { x: 1, y: 5, w: 41, h: 3 } });
  return { rows: g.map((r) => r.join('')), rooms };
}

const built = build();
export const medicinaMap: MapDef = { rows: built.rows, rooms: built.rooms };
