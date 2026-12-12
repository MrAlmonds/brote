// Sprites como matrices de caracteres: cada carácter es un color de la paleta y '.' es transparente.
// Todo es puro (sin Phaser ni DOM) para poder probarlo en Node.

import { hexToRgb, PALETTE, type PaletteKey } from './palette';

export interface PixelSprite {
  w: number;
  h: number;
  rows: readonly string[];
  /** Carácter → color de la paleta. '.' (y cualquier carácter sin entrada) es transparente. */
  map: Readonly<Record<string, PaletteKey>>;
}

export interface RasterImage {
  key: string;
  w: number;
  h: number;
  /** RGBA, fila a fila. */
  data: Uint8ClampedArray;
}

export function validateSprite(key: string, s: PixelSprite): void {
  if (s.rows.length !== s.h) throw new Error(`Sprite ${key}: ${s.rows.length} filas, se esperaban ${s.h}`);
  s.rows.forEach((r, j) => {
    if (r.length !== s.w)
      throw new Error(`Sprite ${key}: fila ${j} de ancho ${r.length}, se esperaba ${s.w}`);
  });
}

export function rasterize(key: string, s: PixelSprite): RasterImage {
  validateSprite(key, s);
  const data = new Uint8ClampedArray(s.w * s.h * 4);
  s.rows.forEach((row, y) => {
    for (let x = 0; x < s.w; x++) {
      const pk = s.map[row[x]!];
      if (!pk) continue;
      const [r, g, b] = hexToRgb(PALETTE[pk]);
      const i = (y * s.w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  });
  return { key, w: s.w, h: s.h, data };
}

/** Lienzo de caracteres para construir sprites por código (baldosas con patrones). */
export class CharGrid {
  readonly cells: string[][];
  constructor(
    readonly w: number,
    readonly h: number,
    fill = '.',
  ) {
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
  }
  set(x: number, y: number, ch: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y]![x] = ch;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, ch: string): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, ch);
    return this;
  }
  /** Copia otra matriz encima (los '.' no tapan). */
  stamp(rows: readonly string[], x: number, y: number): this {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) if (r[i] !== '.') this.set(x + i, y + j, r[i]!);
    });
    return this;
  }
  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}

/** Refleja horizontalmente una matriz. */
export function flipRows(rows: readonly string[]): string[] {
  return rows.map((r) => [...r].reverse().join(''));
}

/** Refleja verticalmente una matriz. */
export function flipRowsV(rows: readonly string[]): string[] {
  return [...rows].reverse();
}
