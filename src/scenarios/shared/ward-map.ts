import type { MapDef, RoomDef } from '../../engine/types';

// Generador de plantas de hospitalización: dos filas de módulos de 6 columnas a cada lado de un pasillo.
// Lo usan varios escenarios para no equivocar el ASCII a mano. Leyenda en src/engine/map.ts
// (las camas van de la a a la z y luego del 0 al 9).

/** Un módulo ocupa 6 columnas: la habitación (5 de ancho) y su pared. */
export type WardModule =
  /** Habitación doble. */
  | 'double'
  /** Sala abierta de 4 camas (la cohorte). */
  | 'bay4'
  /** Dos habitaciones individuales de aislamiento. */
  | 'singles'
  /** Dos habitaciones individuales con ambiente protegido (presión positiva y filtro HEPA). */
  | 'protected'
  /** Almacén o material (sin camas). */
  | 'support'
  /** Quirófano (sin camas): mesa quirúrgica, lavabo de lavado de manos y dispensador. */
  | 'or';

export interface WardLayout {
  /** Módulos de la fila superior (7 como máximo, ancho total 6 × n + 1). */
  top: readonly WardModule[];
  bottom: readonly WardModule[];
}

const BEDS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const H = 13;

export function buildWardMap(layout: WardLayout): MapDef {
  const n = layout.top.length;
  if (layout.bottom.length !== n) throw new Error('Las dos filas deben tener los mismos módulos');
  const W = 6 * n + 1;
  const g = Array.from({ length: H }, () => Array.from({ length: W }, () => '#'));
  const rooms: RoomDef[] = [];
  let bed = 0;
  const nextBed = () => {
    const ch = BEDS[bed++];
    if (!ch) throw new Error('Demasiadas camas para el plano (36 como máximo)');
    return ch;
  };
  const put = (x: number, y: number, ch: string) => (g[y]![x] = ch);
  const carve = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, '.');
  };

  // Pasillo central (filas 5–7), con el control de enfermería, dispensadores y la entrada.
  carve(1, 5, W - 2, 3);
  put(1, 5, 'H');
  put(W - 1, 6, 'E');
  for (const x of [8, 9, 10, 11]) put(x, 6, 'N');
  put(W - 9, 5, 'H');
  // En las plantas cortas los dos del centro no caben: caerían delante de los ascensores o dentro del muro.
  if (W > 30) {
    put(22, 6, 'H');
    put(24, 7, 'H');
  }

  const counts: Record<string, number> = {};
  const idFor = (prefix: string) => `${prefix}${(counts[prefix] = (counts[prefix] ?? 0) + 1)}`;

  const room = (m: WardModule, k: number, row: 'top' | 'bottom') => {
    const x0 = 6 * k + 1;
    const y0 = row === 'top' ? 1 : 9;
    const prefix = row === 'top' ? 'top' : 'bot';
    if (m === 'singles' || m === 'protected') {
      for (let s = 0; s < 2; s++) {
        const sx = x0 + 3 * s;
        carve(sx, y0, 2, 3);
        put(sx, row === 'top' ? 4 : 8, 'D');
        put(sx + 1, y0, 'S');
        // El cabecero siempre contra la pared de la ventana, lejos de la puerta: arriba es la primera fila de la
        // habitación y abajo, la última.
        put(sx, row === 'top' ? y0 : y0 + 2, nextBed());
        rooms.push({
          id: idFor(m === 'protected' ? 'prot' : 'iso'),
          kind: 'single',
          rect: { x: sx, y: y0, w: 2, h: 3 },
          ...(m === 'protected' ? { air: 'protected' as const } : {}),
        });
      }
      return;
    }
    carve(x0, y0, 5, 3);
    // La puerta de la fila de abajo se desplaza para no chocar con el lavabo, que está junto a la pared del pasillo.
    put(row === 'top' ? x0 + 2 : x0 + 1, row === 'top' ? 4 : 8, 'D');
    if (m === 'or') {
      put(x0 + 4, y0, 'S');
      put(x0, y0, 'H');
      rooms.push({ id: idFor('or'), kind: 'operating', rect: { x: x0, y: y0, w: 5, h: 3 } });
      return;
    }
    if (m === 'support') {
      for (const x of [x0, x0 + 1, x0 + 2]) put(x, y0, 'T');
      put(x0 + 4, y0, 'H');
      const n = idFor('store');
      rooms.push({ id: n === 'store1' ? 'store' : n, kind: 'support', rect: { x: x0, y: y0, w: 5, h: 3 } });
      return;
    }
    put(x0, y0, nextBed());
    put(x0 + 2, y0, 'S');
    put(x0 + 4, y0, nextBed());
    if (m === 'bay4') {
      put(x0, y0 + 2, nextBed());
      put(x0 + 4, y0 + 2, nextBed());
    }
    rooms.push({
      id: idFor(m === 'bay4' ? 'ward' : prefix),
      kind: 'bay',
      rect: { x: x0, y: y0, w: 5, h: 3 },
    });
  };
  layout.top.forEach((m, k) => room(m, k, 'top'));
  layout.bottom.forEach((m, k) => room(m, k, 'bottom'));
  rooms.push({ id: 'corridor', kind: 'corridor', rect: { x: 1, y: 5, w: W - 2, h: 3 } });
  return { rows: g.map((r) => r.join('')), rooms };
}
