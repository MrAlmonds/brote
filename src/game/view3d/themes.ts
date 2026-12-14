// Aspecto de cada planta según el escenario: suelos, paredes, señalética y decorado propios, para que una
// UCI, una planta de medicina, geriatría y cirugía no se lean como el mismo hospital. Solo vista: no toca
// el motor ni el mapa (el plano lo define cada escenario). Sin azar: mismo escenario, mismo aspecto.

import { G, type Grad } from './kit';

export type WardKind = 'icu' | 'medical' | 'geriatric' | 'surgical';

type FloorPair = readonly [string, string];

export interface Theme {
  kind: WardKind;
  /** Suelo en ajedrez por tipo de sala. */
  floors: Record<'single' | 'bay' | 'corridor' | 'support' | 'none', FloorPair> &
    Partial<Record<'operating', FloorPair>>;
  /** Cuerpo y remate de los tabiques. */
  wall: Grad;
  cap: Grad;
  /** Color de señalética y de la línea guía del suelo (sin naranja, rojo ni verde: son de los estados). */
  accent: Grad;
  /** Semilla y paleta del entorno exterior. */
  surroundings: { seed: number; leaf: readonly Grad[]; grass: Grad };
  /** Habitaciones de apoyo que se amueblan como quirófano (suposición de diseño: el plano no cambia). */
  theatres: readonly string[];
  /** Color de las cortinas entre camas. */
  curtain: Grad;
}

const LEAF_DEFAULT: readonly Grad[] = [G.grn, G.grnD, ['#7ed49a', '#3b9a78'], ['#ffb26b', '#e07a45']];

const THEMES: Record<WardKind, Theme> = {
  icu: {
    kind: 'icu',
    floors: {
      single: ['#c9cdea', '#bec3e2'],
      bay: ['#cbdfe6', '#c0d5de'],
      corridor: ['#e6e4f2', '#dbd9eb'],
      support: ['#e6dbd8', '#dccfcd'],
      none: ['#b8b5d0', '#b8b5d0'],
    },
    wall: G.lav,
    cap: ['#e4e2f4', '#cfcce6'],
    accent: G.blu,
    surroundings: { seed: 0, leaf: LEAF_DEFAULT, grass: ['#8fd0a0', '#5fae86'] },
    theatres: [],
    curtain: G.sky,
  },
  // Planta de medicina interna: tonos de menta y azul pálido, cortinas verdes, aire de «planta general».
  medical: {
    kind: 'medical',
    floors: {
      single: ['#cfe7e6', '#c2dcdb'],
      bay: ['#d6ece0', '#c8e0d3'],
      corridor: ['#eef3f1', '#e0e9e6'],
      support: ['#e4ded2', '#d8d1c3'],
      none: ['#a9c3c0', '#a9c3c0'],
    },
    wall: ['#cfe6e0', '#9fc4bb'],
    cap: ['#eaf6f2', '#cfe6df'],
    accent: G.pur,
    surroundings: { seed: 101, leaf: [G.grn, ['#7ed49a', '#3b9a78'], G.grnD], grass: ['#9bd6a8', '#68b48a'] },
    theatres: [],
    curtain: G.grn,
  },
  // Geriatría: maderas y crema cálidos, alfombras, sillones y ayudas a la marcha: ambiente de hogar.
  geriatric: {
    kind: 'geriatric',
    floors: {
      single: ['#efdcc3', '#e7d1b5'],
      bay: ['#f1e2c8', '#e8d6b8'],
      corridor: ['#f5e9d6', '#ecdec7'],
      support: ['#e5d8cf', '#d9cabf'],
      none: ['#c9b49c', '#c9b49c'],
    },
    wall: ['#f3dccb', '#d9b79f'],
    cap: ['#fbeee1', '#ecd5c0'],
    accent: ['#f08ac8', '#c4569b'],
    surroundings: {
      seed: 202,
      leaf: [['#ffb26b', '#e07a45'], G.grn, ['#f4c261', '#c98f2e'], G.grnD],
      grass: ['#a8d79a', '#78b87e'],
    },
    theatres: [],
    curtain: G.pink,
  },
  // Cirugía: verde quirúrgico, suelos frescos y quirófanos con mesa, lámpara y mesa de instrumental.
  surgical: {
    kind: 'surgical',
    floors: {
      single: ['#c3e3d8', '#b5d9cc'],
      bay: ['#c9e6dc', '#bbddd1'],
      corridor: ['#e3f1ed', '#d4e7e1'],
      support: ['#a9d9d0', '#9bcdc4'],
      operating: ['#c4e8de', '#b5ddd2'],
      none: ['#8fb9b0', '#8fb9b0'],
    },
    wall: ['#bfe4dc', '#84bfb2'],
    cap: ['#e0f3ee', '#bfe0d7'],
    accent: ['#6793d8', '#5755bc'],
    surroundings: {
      seed: 303,
      leaf: [G.grnD, ['#7ed49a', '#3b9a78'], G.grn],
      grass: ['#85c8a2', '#559e86'],
    },
    theatres: ['store', 'store2'],
    curtain: ['#8fd6c8', '#4fa99b'],
  },
};

const BY_SCENARIO: Record<string, WardKind> = {
  'uci-kpc': 'icu',
  'medicina-sarm': 'medical',
  'geriatria-cdiff': 'geriatric',
  'cirugia-isq': 'surgical',
};

export function themeFor(scenarioId: string): Theme {
  return THEMES[BY_SCENARIO[scenarioId] ?? 'icu'];
}
