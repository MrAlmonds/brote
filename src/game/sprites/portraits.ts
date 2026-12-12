// Retratos de los personajes (16×16, generados por código). Personajes 100% originales.

import type { PaletteKey } from './palette';
import type { PixelSprite } from './raster';

export type HairStyle = 'short' | 'long' | 'bun' | 'cap' | 'bald';

export interface PortraitLook {
  skin: PaletteKey;
  hair: PaletteKey;
  clothes: PaletteKey;
  clothesDark: PaletteKey;
  style: HairStyle;
  glasses?: boolean;
  /** Color de un accesorio (gorro quirúrgico, micrófono, fonendo...). */
  accent?: PaletteKey;
  /** Micrófono en la mano (periodista). */
  microphone?: boolean;
}

// O contorno · S piel · H pelo · C ropa · D ropa oscura · W blanco · M boca · G gafas · A accesorio
const BASE = [
  '................',
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHSSSSSSHO...',
  '...OSSSSSSSSO...',
  '...OSOSSSSOSO...',
  '...OSSSSSSSSO...',
  '...OSSSMMSSSO...',
  '....OSSSSSSO....',
  '.....OOSSOO.....',
  '...OOCCSSCCOO...',
  '..OCCCDWWDCCCO..',
  '.OCCCCDWWDCCCCO.',
  '.OCCCCDWWDCCCCO.',
  '.OOOOOOOOOOOOOO.',
];

function put(rows: string[], y: number, x: number, s: string): void {
  const r = rows[y]!;
  rows[y] = r.slice(0, x) + s + r.slice(x + s.length);
}

export function portraitSprite(look: PortraitLook): PixelSprite {
  const rows = [...BASE];
  switch (look.style) {
    case 'long':
      for (let y = 4; y <= 10; y++) {
        put(rows, y, 2, 'OH');
        put(rows, y, 12, 'HO');
      }
      put(rows, 11, 2, 'OH');
      put(rows, 11, 12, 'HO');
      break;
    case 'bun':
      put(rows, 0, 6, 'OOOO');
      put(rows, 1, 5, 'OHHHHO');
      break;
    case 'cap':
      put(rows, 1, 5, 'OOOOOO');
      put(rows, 2, 4, 'OAAAAAAO');
      put(rows, 3, 3, 'OAAAAAAAAO');
      put(rows, 4, 3, 'OAAAAAAAAO');
      put(rows, 5, 3, 'OSSSSSSSSO');
      break;
    case 'bald':
      put(rows, 2, 4, 'OSSSSSSO');
      put(rows, 3, 3, 'OSSSSSSSSO');
      put(rows, 4, 3, 'OHSSSSSSHO');
      break;
    case 'short':
      break;
  }
  if (look.glasses) put(rows, 6, 4, 'GOGGGGOG');
  if (look.microphone) {
    put(rows, 11, 12, 'OAO');
    put(rows, 12, 12, 'OAO');
    put(rows, 13, 13, 'O');
  }
  return {
    w: 16,
    h: 16,
    rows,
    map: {
      O: 'outline',
      S: look.skin,
      H: look.hair,
      C: look.clothes,
      D: look.clothesDark,
      W: 'white',
      M: 'redDark',
      G: 'metal',
      A: look.accent ?? 'metal',
    },
  };
}

/** Aspecto de cada personaje del escenario UCI–KPC. */
export const PORTRAIT_LOOKS: Record<string, PortraitLook> = {
  director: {
    skin: 'skin1',
    hair: 'hair2',
    clothes: 'skyDark',
    clothesDark: 'wallTop',
    style: 'bun',
    glasses: true,
  },
  surgeon: {
    skin: 'skin2',
    hair: 'hair1',
    clothes: 'teal',
    clothesDark: 'tealDark',
    style: 'cap',
    accent: 'sky',
  },
  supervisor: { skin: 'skin1', hair: 'hair1', clothes: 'purple', clothesDark: 'purpleDark', style: 'long' },
  journalist: {
    skin: 'skin2',
    hair: 'hair1',
    clothes: 'yellowDark',
    clothesDark: 'wood',
    style: 'short',
    microphone: true,
    accent: 'metal',
  },
  microbiologist: {
    skin: 'skin1',
    hair: 'metal',
    clothes: 'white',
    clothesDark: 'sheet',
    style: 'bald',
    glasses: true,
  },
  mentor: { skin: 'skin2', hair: 'hair2', clothes: 'green', clothesDark: 'greenDark', style: 'long' },
};
