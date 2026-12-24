// Lectura del plano para la vista: qué baldosa dibujar, por dónde se camina y dónde se coloca
// cada cosa (al lado de la cama, puertas, puntos de espera). Puro: sin Three.js ni DOM.

import type { ParsedMap, TileKind } from '../../engine';
import type { Point } from './pathfinding';

const WALKABLE: ReadonlySet<TileKind> = new Set(['floor', 'door', 'entrance']);

export interface BedLayout {
  id: string;
  roomId: string;
  x: number;
  y: number;
  /** El cabecero mira hacia abajo (pared debajo de la cama). */
  headDown: boolean;
  /** Baldosa donde se pone el personal para atender. */
  side: Point;
  /** Puerta de la habitación (null en salas sin puerta propia). */
  door: Point | null;
}

export interface Layout {
  width: number;
  height: number;
  walkable: boolean[][];
  beds: BedLayout[];
  bedById: Map<string, BedLayout>;
  /** Puntos de espera junto al control de enfermería. */
  idleSpots: Point[];
  entrance: Point;
  /** Habitación de cada baldosa (para el suelo y el mapa de calor). */
  roomAt: (string | null)[][];
}

export function isWalkable(kind: TileKind): boolean {
  return WALKABLE.has(kind);
}

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function buildLayout(map: ParsedMap): Layout {
  const walkable = map.tiles.map((row) => row.map(isWalkable));
  const at = (x: number, y: number): TileKind | undefined => map.tiles[y]?.[x];
  const roomAt: (string | null)[][] = map.tiles.map((row, y) =>
    row.map((_, x) => {
      const r = map.rooms.find(
        (r) => x >= r.rect.x && x < r.rect.x + r.rect.w && y >= r.rect.y && y < r.rect.y + r.rect.h,
      );
      return r?.id ?? null;
    }),
  );

  const beds: BedLayout[] = map.beds.map((b) => {
    const room = map.rooms.find((r) => r.id === b.roomId)!;
    const inRoom = (p: Point) =>
      p.x >= room.rect.x &&
      p.x < room.rect.x + room.rect.w &&
      p.y >= room.rect.y &&
      p.y < room.rect.y + room.rect.h;
    // Al lado de la cama: primero a los lados, luego junto a los pies y, si no queda otra, a los pies.
    const headDown = at(b.x, b.y + 1) === 'wall' && at(b.x, b.y - 1) !== 'wall';
    const candidates: Point[] = [
      { x: b.x + 1, y: b.y },
      { x: b.x - 1, y: b.y },
      { x: b.x + 1, y: headDown ? b.y - 1 : b.y + 1 },
      { x: b.x, y: headDown ? b.y - 1 : b.y + 1 },
    ];
    const side = candidates.find((p) => inRoom(p) && walkable[p.y]?.[p.x]) ??
      candidates.find((p) => walkable[p.y]?.[p.x]) ?? { x: b.x, y: b.y + 1 };
    // Puerta: una baldosa 'door' en el borde del rectángulo de la habitación.
    let door: Point | null = null;
    if (room.kind === 'single') {
      for (let x = room.rect.x - 1; x <= room.rect.x + room.rect.w && !door; x++)
        for (const y of [room.rect.y - 1, room.rect.y + room.rect.h])
          if (at(x, y) === 'door') {
            door = { x, y };
            break;
          }
    }
    return { id: b.id, roomId: b.roomId, x: b.x, y: b.y, headDown, side, door };
  });

  const idle: Point[] = [];
  for (const n of map.nurseStation)
    for (const [dx, dy] of N4) {
      const p = { x: n.x + dx, y: n.y + dy };
      if (walkable[p.y]?.[p.x] && !idle.some((q) => q.x === p.x && q.y === p.y)) idle.push(p);
    }
  const entranceTile = map.entrances[0] ?? { x: 1, y: 1 };

  return {
    width: map.width,
    height: map.height,
    walkable,
    beds,
    bedById: new Map(beds.map((b) => [b.id, b])),
    idleSpots: idle.length > 0 ? idle : [entranceTile],
    entrance: entranceTile,
    roomAt,
  };
}

/** Qué textura de pared toca: frente (si debajo se ve suelo) o techo. */
export function wallVariant(map: ParsedMap, x: number, y: number): 'face' | 'top' {
  const below = map.tiles[y + 1]?.[x];
  return below !== undefined && below !== 'wall' ? 'face' : 'top';
}
