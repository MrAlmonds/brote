// Paleta propia de BROTE: 32 colores. Todos los sprites de la Fase 1 salen de aquí.
// Cambiar un color aquí lo cambia en todo el juego.

export const PALETTE = {
  outline: '#1b1a24',
  shadow: '#2b2838',
  wallTop: '#3a3650',
  wallFace: '#6f7591',
  wallLight: '#9aa0b8',
  floorA: '#d8d3c4',
  floorB: '#cec8b7',
  roomA: '#c9d8dd',
  roomB: '#bfced4',
  glass: '#a8d8ea',
  metal: '#8e96a6',
  white: '#f4f4f0',
  sheet: '#e2e6ea',
  blanket: '#8fb1d6',
  blanketDark: '#6f92bd',
  skin1: '#e7b48f',
  skin2: '#a8704a',
  hair1: '#3b2416',
  hair2: '#d1a95c',
  teal: '#2a9d8f',
  tealDark: '#1d6f66',
  sky: '#7fb8e0',
  skyDark: '#4d8cc0',
  purple: '#8a6fd1',
  purpleDark: '#5d48a3',
  yellow: '#f2c14e',
  yellowDark: '#c08a1e',
  red: '#e0524d',
  redDark: '#9e2b2b',
  green: '#7cc35a',
  greenDark: '#3f7a2a',
  wood: '#8a5a33',
} as const;

export type PaletteKey = keyof typeof PALETTE;

/** '#rrggbb' → [r, g, b]. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Color de la paleta como número (para Phaser.Graphics). */
export function paletteNumber(key: PaletteKey): number {
  return parseInt(PALETTE[key].slice(1), 16);
}
