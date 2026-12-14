// Detalles de pared del interior: relojes, tablones, extintores y señalética de color por planta.
// Todo se reparte a partir de los tramos de muro reales del plano, sin azar: el mismo mapa da siempre la
// misma colocación, y se ajusta solo al tamaño de cada planta.

import * as THREE from 'three';
import type { ParsedMap } from '../../engine';
import { G, type Grad } from './kit';
import * as P from './props';

/** Color de cada planta de la campaña (sin naranja, rojo ni verde: esos son de los estados). */
export const FLOOR_COLORS: readonly Grad[] = [G.blu, G.pur, ['#f08ac8', '#c4569b'], ['#4fc3c9', '#2a8a96']];

export function floorColor(floor: number): Grad {
  return FLOOR_COLORS[((floor % FLOOR_COLORS.length) + FLOOR_COLORS.length) % FLOOR_COLORS.length]!;
}

/** Tramo de muro visto desde el módulo (solo lo necesario, sin depender de models.ts). */
export interface WallPiece {
  side: string;
  box: { x0: number; x1: number; z0: number; z1: number };
}

/** Punto ya ocupado en la cara de un muro (otra señal): `u` es la coordenada a lo largo del muro. */
export interface Taken {
  face: number;
  u: number;
}

export interface InteriorCtx {
  walls: readonly WallPiece[];
  map: ParsedMap;
  /** Posición de la planta en la campaña (0, 1, 2…). */
  floor: number;
  /** Color de señalética de la planta (el del tema del escenario). */
  accent: Grad;
  /** Grosor del muro. */
  thick: number;
  taken: Taken[];
  /** Monta un grupo sobre la cara de un muro (normal nx, nz); `low` = visible aunque el muro se recorte. */
  mount: (x: number, z: number, nx: number, nz: number, low?: boolean) => THREE.Group | null;
}

const digitTextures = new Map<string, THREE.CanvasTexture>();

/** Número de planta pintado sobre la placa (textura compartida por número). */
function digit(text: string): THREE.CanvasTexture | null {
  // Los tests de geometría corren en Node, sin canvas: ahí la placa se queda en blanco.
  if (typeof document === 'undefined') return null;
  let tex = digitTextures.get(text);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    g.font = '900 104px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#3a3a4a';
    g.fillText(text, 64, 70);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    digitTextures.set(text, tex);
  }
  return tex;
}

type Kind = 'board' | 'extinguisher' | 'clock';
const CYCLE: readonly Kind[] = ['board', 'extinguisher', 'clock', 'clock', 'board', 'extinguisher'];

export function furnishWalls(ctx: InteriorCtx): void {
  const { walls, map, thick: T } = ctx;
  const accent = ctx.accent;
  let n = 0;
  const free = (face: number, u: number, r = 0.5): boolean =>
    !ctx.taken.some((t) => Math.abs(t.face - face) < 0.2 && Math.abs(t.u - u) < r);

  const place = (kind: Kind, u: number, face: number, nx: number, nz: number, alongX: boolean): void => {
    const x = alongX ? u : face;
    const z = alongX ? face : u;
    const m = ctx.mount(x, z, nx, nz, kind === 'extinguisher');
    if (!m) return;
    if (kind === 'extinguisher') {
      m.add(P.extinguisher());
    } else if (kind === 'clock') {
      const c = P.wallClock();
      c.position.y = 0.46;
      m.add(c);
    } else {
      const b = P.noticeBoard(accent, n);
      b.position.y = 0.38;
      m.add(b);
    }
    ctx.taken.push({ face, u });
    n++;
  };

  /** Reparte detalles por los tramos de una cara de muro (`alongX`: el muro corre a lo largo de x). */
  const along = (
    pieces: readonly WallPiece[],
    alongX: boolean,
    face: number,
    nx: number,
    nz: number,
  ): void => {
    for (const w of pieces) {
      const u0 = (alongX ? w.box.x0 : w.box.z0) + 0.35;
      const u1 = (alongX ? w.box.x1 : w.box.z1) - 0.35;
      const len = u1 - u0;
      if (len < 0.9) continue;
      // Franja de color de la planta, a la altura del zócalo (en la capa que no se recorta).
      const mid = (u0 + u1) / 2;
      const strip = ctx.mount(alongX ? mid : face, alongX ? face : mid, nx, nz, true);
      if (strip) P.colorStrip(strip, len, accent);
      const slots = len < 2.5 ? [0.5] : len < 5.2 ? [0.2, 0.8] : [0.14, 0.34, 0.66, 0.86];
      for (const f of slots) {
        const u = u0 + len * f;
        if (!free(face, u)) continue;
        place(CYCLE[n % CYCLE.length]!, u, face, nx, nz, alongX);
      }
    }
  };

  // Caras de los muros del pasillo (norte y sur).
  for (const r of map.rooms) {
    if (r.kind !== 'corridor') continue;
    const { x, y, w, h } = r.rect;
    const faces = [
      { row: y - 0.5, face: y - 0.5 + T / 2, nz: 1 },
      { row: y + h + 0.5, face: y + h + 0.5 - T / 2, nz: -1 },
    ];
    for (const f of faces) {
      const pieces = walls
        .filter(
          (p) =>
            p.side === 'along-x' &&
            Math.abs((p.box.z0 + p.box.z1) / 2 - f.row) < 0.01 &&
            p.box.x1 > x - 0.5 &&
            p.box.x0 < x + w + 0.5,
        )
        .sort((a, b) => a.box.x0 - b.box.x0);
      // Placa de planta: en el tramo más cercano a la entrada, en la cara norte.
      if (f.nz === 1) {
        const e = map.entrances[0];
        const target = e ? e.x + 0.5 : x + w;
        const best = [...pieces].sort(
          (a, b) =>
            Math.abs((a.box.x0 + a.box.x1) / 2 - target) - Math.abs((b.box.x0 + b.box.x1) / 2 - target),
        )[0];
        if (best) {
          const u = Math.min(best.box.x1 - 0.6, Math.max(best.box.x0 + 0.6, target - 2));
          const m = ctx.mount(u, f.face, 0, 1);
          if (m) {
            const plate = P.floorPlate(accent);
            plate.position.y = 0.4;
            m.add(plate);
            const map = digit(String(ctx.floor + 1));
            if (map) {
              const num = new THREE.Mesh(
                new THREE.PlaneGeometry(0.28, 0.28),
                new THREE.MeshBasicMaterial({ map }),
              );
              num.position.set(0, 0.4, 0.0235);
              m.add(num);
            }
            ctx.taken.push({ face: f.face, u });
          }
        }
      }
      along(pieces, true, f.face, 0, f.nz);
    }
  }

  // Dentro de las salas: reloj y tablón en el muro de poniente (su cara mira a +x y se ve en la vista general).
  for (const r of map.rooms) {
    if (r.kind === 'corridor') continue;
    const face = r.rect.x - 0.5 + T / 2;
    const piece = walls.find(
      (p) =>
        p.side === 'along-z' &&
        Math.abs((p.box.x0 + p.box.x1) / 2 - (r.rect.x - 0.5)) < 0.01 &&
        p.box.z0 <= r.rect.y + 0.4 &&
        p.box.z1 >= r.rect.y + r.rect.h - 0.4,
    );
    if (!piece) continue;
    const z0 = r.rect.y;
    const zEnd = r.rect.y + r.rect.h;
    place(r.kind === 'support' ? 'board' : 'clock', z0 + 0.55, face, 1, 0, false);
    if (r.rect.h >= 3 && r.kind !== 'single') place('board', zEnd - 0.7, face, 1, 0, false);
  }
}
