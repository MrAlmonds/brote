// Parser del plano ASCII de un escenario.
//
// Leyenda:
//   #  pared            .  suelo           D  puerta
//   a–z, 0–9  cama (a–z y después 0–9 dan B01, B02...; hasta 36)
//   S  lavabo (reservorio de desagüe)      H  dispensador de solución hidroalcohólica
//   N  control de enfermería               T  almacén            E  entrada / ascensor
//
// Las habitaciones se definen aparte con rectángulos (RoomDef); cada cama debe caer en exactamente una.

import type { MapDef, Rect, RoomDef, RoomId } from './types';

export type TileKind = 'wall' | 'floor' | 'door' | 'bed' | 'sink' | 'rub' | 'nurse' | 'storage' | 'entrance';

const TILE_BY_CHAR: Record<string, TileKind> = {
  '#': 'wall',
  '.': 'floor',
  D: 'door',
  S: 'sink',
  H: 'rub',
  N: 'nurse',
  T: 'storage',
  E: 'entrance',
};

export interface Point {
  x: number;
  y: number;
}

export interface ParsedBed extends Point {
  id: string;
  roomId: RoomId;
}

export interface ParsedRoom extends RoomDef {
  bedIds: string[];
  sinks: Point[];
  rubs: Point[];
}

export interface ParsedMap {
  width: number;
  height: number;
  tiles: TileKind[][];
  beds: ParsedBed[];
  rooms: ParsedRoom[];
  rubs: Point[];
  sinks: Point[];
  nurseStation: Point[];
  entrances: Point[];
}

const inRect = (p: Point, r: Rect): boolean => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** Orden de las camas: primero a–z y luego 0–9 (36 camas como máximo). */
const bedRank = (ch: string): number => (ch >= '0' && ch <= '9' ? 100 : 0) + ch.charCodeAt(0);

export function parseMap(def: MapDef): ParsedMap {
  const height = def.rows.length;
  const width = def.rows[0]?.length ?? 0;
  if (height === 0 || width === 0) throw new Error('Mapa vacío');

  const tiles: TileKind[][] = [];
  const bedChars: { ch: string; x: number; y: number }[] = [];
  const byKind: Partial<Record<TileKind, Point[]>> = {};

  def.rows.forEach((row, y) => {
    if (row.length !== width)
      throw new Error(`Fila ${y} del mapa con ancho ${row.length}, se esperaba ${width}`);
    const line: TileKind[] = [];
    for (let x = 0; x < width; x++) {
      const ch = row[x]!;
      let kind: TileKind | undefined;
      if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) {
        kind = 'bed';
        bedChars.push({ ch, x, y });
      } else {
        kind = TILE_BY_CHAR[ch];
      }
      if (!kind) throw new Error(`Carácter desconocido '${ch}' en (${x}, ${y})`);
      line.push(kind);
      (byKind[kind] ??= []).push({ x, y });
    }
    tiles.push(line);
  });

  const roomFor = (p: Point, what: string): ParsedRoom | undefined => {
    const hits = rooms.filter((r) => inRect(p, r.rect));
    if (hits.length > 1) throw new Error(`${what} en (${p.x}, ${p.y}) pertenece a varias habitaciones`);
    return hits[0];
  };

  const rooms: ParsedRoom[] = def.rooms.map((r) => ({ ...r, bedIds: [], sinks: [], rubs: [] }));
  const ids = new Set<string>();
  for (const r of rooms) {
    if (ids.has(r.id)) throw new Error(`Habitación duplicada: ${r.id}`);
    ids.add(r.id);
  }

  const seen = new Set<string>();
  const beds: ParsedBed[] = bedChars
    .sort((a, b) => bedRank(a.ch) - bedRank(b.ch))
    .map(({ ch, x, y }, i) => {
      if (seen.has(ch)) throw new Error(`Cama '${ch}' repetida en el mapa`);
      seen.add(ch);
      const room = roomFor({ x, y }, `Cama '${ch}'`);
      if (!room) throw new Error(`Cama '${ch}' en (${x}, ${y}) fuera de cualquier habitación`);
      const id = `B${String(i + 1).padStart(2, '0')}`;
      room.bedIds.push(id);
      return { id, roomId: room.id, x, y };
    });

  for (const p of byKind.sink ?? []) roomFor(p, 'Lavabo')?.sinks.push(p);
  for (const p of byKind.rub ?? []) roomFor(p, 'Dispensador')?.rubs.push(p);

  return {
    width,
    height,
    tiles,
    beds,
    rooms,
    rubs: byKind.rub ?? [],
    sinks: byKind.sink ?? [],
    nurseStation: byKind.nurse ?? [],
    entrances: byKind.entrance ?? [],
  };
}
