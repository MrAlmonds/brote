// Biblioteca de sprites generados por código (Fase 1). Todo original: matrices de píxeles + paleta propia.
// Para sustituirlos por un tileset CC0 o arte encargado basta con otra implementación de SpriteSource
// que entregue las mismas claves (ver source.ts).

import type { StaffRole } from '../../engine';
import type { PaletteKey } from './palette';
import { CharGrid, flipRowsV, type PixelSprite } from './raster';

export const TILE = 16;

// ── Baldosas ──────────────────────────────────────────────────────────────────

const tileMap: Record<string, PaletteKey> = {
  a: 'floorA',
  b: 'floorB',
  r: 'roomA',
  q: 'roomB',
  t: 'wallTop',
  f: 'wallFace',
  l: 'wallLight',
  o: 'outline',
  s: 'shadow',
  m: 'metal',
  g: 'glass',
  w: 'white',
  e: 'sheet',
  k: 'sky',
  K: 'skyDark',
  d: 'wood',
  y: 'yellowDark',
  Y: 'yellow',
  G: 'green',
  n: 'greenDark',
  p: 'purple',
  T: 'teal',
};

function floorTile(base: string, grout: string, variant: number): PixelSprite {
  const g = new CharGrid(TILE, TILE, base);
  // Junta de baldosas en el borde inferior y derecho; motas sutiles distintas según la variante.
  g.rect(0, 15, 16, 1, grout).rect(15, 0, 1, 16, grout);
  const specks =
    variant === 0
      ? [
          [4, 5],
          [11, 9],
        ]
      : [
          [7, 3],
          [3, 11],
          [12, 12],
        ];
  for (const [x, y] of specks) g.set(x!, y!, grout);
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

function wallTop(): PixelSprite {
  const g = new CharGrid(TILE, TILE, 't');
  g.rect(0, 0, 16, 1, 's').rect(0, 15, 16, 1, 's');
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

/** Pared vista de frente (cuando debajo hay suelo): da la sensación de vista cenital con algo de volumen. */
function wallFace(): PixelSprite {
  const g = new CharGrid(TILE, TILE, 'f');
  g.rect(0, 0, 16, 4, 't').rect(0, 4, 16, 1, 'l').rect(0, 14, 16, 2, 's');
  g.rect(0, 9, 16, 1, 'l');
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

/** Puerta corredera de cristal en el hueco de la pared. */
function door(): PixelSprite {
  const g = new CharGrid(TILE, TILE, '.');
  g.rect(0, 0, 2, 16, 'm').rect(14, 0, 2, 16, 'm');
  g.rect(2, 0, 4, 2, 'g').rect(10, 0, 4, 2, 'g');
  g.rect(0, 0, 16, 1, 'o');
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

/** Lavabo de la habitación (reservorio de desagüe): pila blanca con grifo. */
function sink(): PixelSprite {
  return {
    w: TILE,
    h: TILE,
    map: tileMap,
    rows: [
      '................',
      '.......mm.......',
      '.......m........',
      '..oooooooooooo..',
      '..owwwwwwwwwwo..',
      '..oweeeeeeeewo..',
      '..oweeeeeeeewo..',
      '..oweeeoeeeewo..',
      '..oweeeeeeeewo..',
      '..owwwwwwwwwwo..',
      '...oooooooooo...',
      '.....oommoo.....',
      '......mmmm......',
      '................',
      '................',
      '................',
    ],
  };
}

/** Dispensador de solución hidroalcohólica en un poste. */
function rub(): PixelSprite {
  return {
    w: TILE,
    h: TILE,
    map: tileMap,
    rows: [
      '................',
      '.....oooooo.....',
      '.....owwwwo.....',
      '.....okkkko.....',
      '.....okwwko.....',
      '.....okKwko.....',
      '.....okkkko.....',
      '.....oooooo.....',
      '.......mm.......',
      '.......mm.......',
      '.......mm.......',
      '.......mm.......',
      '.......mm.......',
      '......mmmm......',
      '.....ssssss.....',
      '................',
    ],
  };
}

/** Mostrador del control de enfermería con un monitor (variante 0) o papeles (variante 1). */
function nurseDesk(variant: number): PixelSprite {
  const g = new CharGrid(TILE, TILE, '.');
  g.rect(0, 4, 16, 10, 'd').rect(0, 4, 16, 2, 'y').rect(0, 13, 16, 2, 's');
  if (variant === 0)
    g.rect(4, 0, 8, 6, 'o').rect(5, 1, 6, 4, 'n').set(7, 2, 'G').set(8, 3, 'G').rect(7, 6, 2, 1, 'o');
  else g.rect(3, 6, 6, 4, 'w').rect(4, 7, 4, 1, 'm').rect(10, 6, 3, 3, 'e');
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

/** Estantería del almacén con cajas de material. */
function storage(): PixelSprite {
  const g = new CharGrid(TILE, TILE, '.');
  g.rect(1, 1, 14, 13, 'm').rect(2, 2, 12, 3, 'o').rect(2, 6, 12, 3, 'o').rect(2, 10, 12, 3, 'o');
  g.rect(3, 2, 4, 3, 'e')
    .rect(8, 3, 4, 2, 'k')
    .rect(3, 7, 3, 2, 'Y')
    .rect(7, 6, 5, 3, 'w')
    .rect(3, 10, 6, 3, 'G');
  g.rect(1, 14, 14, 1, 's');
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

/** Entrada / ascensor: puertas metálicas con su indicador. */
function entrance(): PixelSprite {
  const g = new CharGrid(TILE, TILE, '.');
  g.rect(10, 0, 6, 16, 'm').rect(10, 0, 1, 16, 'o').rect(13, 1, 1, 14, 'o').rect(11, 0, 5, 1, 'o');
  g.rect(14, 6, 1, 2, 'G');
  g.rect(0, 15, 10, 1, 'T');
  return { w: TILE, h: TILE, rows: g.rows(), map: tileMap };
}

// ── Camas y pacientes ─────────────────────────────────────────────────────────

const bedMap: Record<string, PaletteKey> = {
  o: 'outline',
  m: 'metal',
  w: 'white',
  e: 'sheet',
  s: 'shadow',
  G: 'green',
  n: 'greenDark',
  k: 'sky',
  K: 'skyDark',
  b: 'blanket',
  B: 'blanketDark',
  h: 'hair1',
  H: 'hair2',
  c: 'skin1',
  C: 'skin2',
  y: 'yellow',
  Y: 'yellowDark',
  p: 'purple',
  P: 'purpleDark',
  r: 'red',
  R: 'redDark',
  x: 'metal',
};

/** Cama vista desde arriba con el cabecero hacia la pared (arriba). */
const BED_ROWS = [
  '..oooooooooooo..',
  '..ommmmmmmmmmo..',
  '..owwwwwwwwwwo..',
  '..oweeeeeeeewo..',
  '..oweeeeeeeewo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..owwwwwwwwwwo..',
  '..ommmmmmmmmmo..',
  '..oo........oo..',
  '...ss......ss...',
];

/** Paciente acostado: cabeza sobre la almohada y manta. Variantes de pelo y piel. */
function patientRows(hair: string, skin: string): string[] {
  return [
    '................',
    '................',
    '................',
    `......${hair}${hair}${hair}${hair}......`,
    `.....${hair}${skin}${skin}${skin}${skin}${hair}.....`,
    `.....${skin}o${skin}${skin}o${skin}.....`,
    `......${skin}${skin}${skin}${skin}......`,
    '...bbbbbbbbbb...',
    `...b${skin}bbbbbb${skin}b...`,
    '...bbbbbbbbbb...',
    '...BBBBBBBBBB...',
    '...bbbbbbbbbb...',
    '...bbbbbbbbbb...',
    '...bbbbbbbbbb...',
    '................',
    '................',
  ];
}

const PATIENT_VARIANTS: [string, string][] = [
  ['h', 'c'],
  ['H', 'c'],
  ['h', 'C'],
  ['o', 'C'],
];

/** Respirador junto a la cama (ventilación mecánica: dispositivo visible en planta). */
const VENT_ROWS = [
  'oooooo',
  'ommmmo',
  'onnnno',
  'onGnno',
  'onnGno',
  'onnnno',
  'ommmmo',
  'omkkmo',
  'ommmmo',
  'oooooo',
  '.s..s.',
];

/** Carro de precauciones de contacto (batas y guantes). */
const CART_ROWS = [
  'ooooooooo',
  'oyyyyyyyo',
  'oywwywwyo',
  'oyyyyyyyo',
  'oYYYYYYYo',
  'okkkkkkko',
  'oYYYYYYYo',
  'ooooooooo',
  '.o.....o.',
  '.s.....s.',
];

/** Cartel de aislamiento en la puerta. */
const SIGN_ROWS = ['oooooooo', 'oppwwppo', 'opwppwpo', 'oppwwppo', 'oooooooo'];

// ── Iconos del estado conocido (forma + color: nunca solo color) ──────────────

const iconMap: Record<string, PaletteKey> = {
  o: 'outline',
  w: 'white',
  g: 'green',
  G: 'greenDark',
  r: 'red',
  R: 'redDark',
  m: 'metal',
  y: 'yellow',
  Y: 'yellowDark',
  k: 'sky',
  K: 'skyDark',
};

export const BADGES = {
  negative: ['ooooooo', 'oggggwo', 'ogggwgo', 'owgwggo', 'oggwggo', 'ogggggo', 'ooooooo'],
  colonized: ['ooooooo', 'orrrrro', 'orwwwro', 'orwrrro', 'orwwwro', 'orrrrro', 'ooooooo'],
  infected: ['ooooooo', 'oRRwRRo', 'oRRwRRo', 'owwwwwo', 'oRRwRRo', 'oRRwRRo', 'ooooooo'],
  unknown: ['ooooooo', 'omwwwmo', 'ommmwmo', 'ommwwmo', 'ommmmmo', 'ommwmmo', 'ooooooo'],
} as const;

const PENDING_ROWS = ['ooooo', 'oyyyo', '.oyo.', '..o..', '.oYo.', 'oYYYo', 'ooooo'];
/** Higiene omitida: solo se muestra con una auditoría activa (observación directa). */
const MISSED_ROWS = ['.ooooo.', 'owwrwwo', 'owwrwwo', 'owwrwwo', 'owwwwwo', 'owwrwwo', '.ooooo.', '...o...'];
const SPARKLE_ROWS = ['..k..', '.kwk.', 'kwwwk', '.kwk.', '..k..'];
const DROP_ROWS = ['.k.', 'kKk', '.k.'];

// ── Personal: 4 direcciones (abajo, arriba, lado; izquierda = lado reflejado) × 3 frames ──

export const STAFF_ROLES: readonly StaffRole[] = ['nurse', 'aux', 'doctor', 'cleaner'];
export const STAFF_DIRS = ['down', 'up', 'side'] as const;
export type StaffDir = (typeof STAFF_DIRS)[number];
export const STAFF_VARIANTS = 3;

const HEADS: Record<StaffDir, string[]> = {
  down: ['...hhhh...', '..hhhhhh..', '..hssssh..', '..sesses..', '..ssssss..', '...ssss...'],
  up: ['...hhhh...', '..hhhhhh..', '..hhhhhh..', '..hhhhhh..', '..shhhhs..', '...ssss...'],
  side: ['...hhhh...', '..hhhhhh..', '..hhhsss..', '..hhsses..', '..hsssss..', '...ssss...'],
};

const TORSOS: Record<StaffDir, string[]> = {
  down: ['..uuuuuu..', '.uuuaauuu.', '.suuuuuus.', '.suuuuuus.', '..uuuuuu..', '..uuuuuu..'],
  up: ['..uuuuuu..', '.uuuuuuuu.', '.suuuuuus.', '.suuuuuus.', '..uuuuuu..', '..uuuuuu..'],
  side: ['...uuuu...', '..uuuuaa..', '..uusuuu..', '..uusuuu..', '...uuuu...', '...uuuu...'],
};

const LEGS: Record<StaffDir, string[][]> = {
  down: [
    ['..pp..pp..', '..pp..pp..', '..kk..kk..', '..........'],
    ['..pp..pp..', '..pp..pp..', '..kk..pp..', '......kk..'],
    ['..pp..pp..', '..pp..pp..', '..pp..kk..', '..kk......'],
  ],
  up: [
    ['..pp..pp..', '..pp..pp..', '..kk..kk..', '..........'],
    ['..pp..pp..', '..pp..pp..', '..kk..pp..', '......kk..'],
    ['..pp..pp..', '..pp..pp..', '..pp..kk..', '..kk......'],
  ],
  side: [
    ['...pppp...', '...pp.pp..', '...kk.kk..', '..........'],
    ['...pppp...', '..pp...pp.', '.kk.....kk', '..........'],
    ['...pppp...', '....ppp...', '....kkk...', '..........'],
  ],
};

/** Frotándose las manos (higiene de manos) o atendiendo: las manos se juntan delante. */
const RUB_TORSOS = [
  ['..uuuuuu..', '.uuuaauuu.', '.uuussuuu.', '..ussssu..', '..uuuuuu..', '..uuuuuu..'],
  ['..uuuuuu..', '.uuuaauuu.', '.uussssuu.', '..uussuu..', '..uuuuuu..', '..uuuuuu..'],
];

interface RoleLook {
  uniform: PaletteKey;
  trousers: PaletteKey;
  accent: PaletteKey;
}

/** Color de uniforme por rol (SPEC §4: distinguible por el color). */
export const ROLE_LOOK: Record<StaffRole, RoleLook> = {
  nurse: { uniform: 'teal', trousers: 'tealDark', accent: 'white' },
  aux: { uniform: 'sky', trousers: 'skyDark', accent: 'white' },
  doctor: { uniform: 'white', trousers: 'skyDark', accent: 'teal' },
  cleaner: { uniform: 'purple', trousers: 'purpleDark', accent: 'yellow' },
};

const HAIR_SKIN: [PaletteKey, PaletteKey][] = [
  ['hair1', 'skin1'],
  ['hair2', 'skin1'],
  ['hair1', 'skin2'],
];

function staffMap(role: StaffRole, variant: number, gown: boolean): Record<string, PaletteKey> {
  const look = ROLE_LOOK[role];
  const [hair, skin] = HAIR_SKIN[variant % HAIR_SKIN.length]!;
  return {
    h: hair,
    s: skin,
    e: 'outline',
    u: gown ? 'yellow' : look.uniform,
    a: gown ? 'yellowDark' : look.accent,
    p: look.trousers,
    k: 'outline',
  };
}

export const staffKey = (
  role: StaffRole,
  variant: number,
  gown: boolean,
  pose: StaffDir | 'rub',
  frame: number,
): string => `staff-${role}-${variant}-${gown ? 'g' : 'n'}-${pose}-${frame}`;

// ── Catálogo completo ─────────────────────────────────────────────────────────

export function buildCatalog(): Record<string, PixelSprite> {
  const c: Record<string, PixelSprite> = {};
  c['tile-floor-0'] = floorTile('a', 'b', 0);
  c['tile-floor-1'] = floorTile('a', 'b', 1);
  c['tile-room-0'] = floorTile('r', 'q', 0);
  c['tile-room-1'] = floorTile('r', 'q', 1);
  c['tile-wall-top'] = wallTop();
  c['tile-wall-face'] = wallFace();
  c['obj-door'] = door();
  c['obj-sink'] = sink();
  c['obj-rub'] = rub();
  c['obj-nurse-0'] = nurseDesk(0);
  c['obj-nurse-1'] = nurseDesk(1);
  c['obj-storage'] = storage();
  c['obj-entrance'] = entrance();

  c['bed'] = { w: 16, h: 16, rows: BED_ROWS, map: bedMap };
  c['bed-down'] = { w: 16, h: 16, rows: flipRowsV(BED_ROWS), map: bedMap };
  PATIENT_VARIANTS.forEach(([hair, skin], i) => {
    const rows = patientRows(hair, skin);
    c[`patient-${i}`] = { w: 16, h: 16, rows, map: bedMap };
    c[`patient-${i}-down`] = { w: 16, h: 16, rows: flipRowsV(rows), map: bedMap };
  });
  c['vent'] = { w: 6, h: 11, rows: VENT_ROWS, map: bedMap };
  c['cart'] = { w: 9, h: 10, rows: CART_ROWS, map: bedMap };
  c['sign-isolation'] = { w: 8, h: 5, rows: SIGN_ROWS, map: bedMap };

  for (const [k, rows] of Object.entries(BADGES)) c[`badge-${k}`] = { w: 7, h: 7, rows, map: iconMap };
  c['badge-pending'] = { w: 5, h: 7, rows: PENDING_ROWS, map: iconMap };
  c['icon-missed'] = { w: 7, h: 8, rows: MISSED_ROWS, map: iconMap };
  c['fx-sparkle'] = { w: 5, h: 5, rows: SPARKLE_ROWS, map: iconMap };
  c['fx-drop'] = { w: 3, h: 3, rows: DROP_ROWS, map: iconMap };

  for (const role of STAFF_ROLES)
    for (let v = 0; v < STAFF_VARIANTS; v++)
      for (const gown of [false, true]) {
        const map = staffMap(role, v, gown);
        for (const dir of STAFF_DIRS)
          LEGS[dir].forEach((legs, f) => {
            c[staffKey(role, v, gown, dir, f)] = {
              w: 10,
              h: 16,
              rows: [...HEADS[dir], ...TORSOS[dir], ...legs],
              map,
            };
          });
        RUB_TORSOS.forEach((torso, f) => {
          c[staffKey(role, v, gown, 'rub', f)] = {
            w: 10,
            h: 16,
            rows: [...HEADS.down, ...torso, ...LEGS.down[0]!],
            map,
          };
        });
      }
  return c;
}
