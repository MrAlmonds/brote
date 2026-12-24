import { finish as F } from './palette';
// Aspecto de cada planta según el escenario: suelos, paredes, señalética y decorado propios, para que una
// UCI, una planta de medicina, geriatría, cirugía y oncohematología no se lean como el mismo hospital. Solo vista: no toca
// el motor ni el mapa (el plano lo define cada escenario). Sin azar: mismo escenario, mismo aspecto.

import { G, type Grad } from './kit';

export type WardKind = 'icu' | 'medical' | 'geriatric' | 'surgical' | 'haematology';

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
      single: [F.icu, F.icu],
      bay: [F.icuBay, F.icuBay],
      corridor: [F.hall, F.hall],
      support: [F.supply, F.supply],
      none: [F.supply, F.supply],
      operating: [F.theatre, F.theatre],
    },
    wall: [F.enamel, F.stripe],
    cap: [F.cap, F.night],
    accent: [F.petrol, F.cap],
    surroundings: { seed: 0, leaf: LEAF_DEFAULT, grass: ['#8fd0a0', '#5fae86'] },
    theatres: [],
    curtain: G.sky,
  },
  // Planta de medicina interna: tonos de menta y azul pálido, cortinas verdes, aire de «planta general».
  medical: {
    kind: 'medical',
    floors: {
      single: [F.medical, F.medical],
      bay: [F.medicalBay, F.medicalBay],
      corridor: [F.hall, F.hall],
      support: [F.supply, F.supply],
      none: [F.supply, F.supply],
      operating: [F.theatre, F.theatre],
    },
    wall: [F.enamel, F.stripe],
    cap: [F.cap, F.night],
    accent: [F.petrol, F.cap],
    surroundings: { seed: 101, leaf: [G.grn, ['#7ed49a', '#3b9a78'], G.grnD], grass: ['#9bd6a8', '#68b48a'] },
    theatres: [],
    curtain: G.grn,
  },
  // Geriatría: maderas y crema cálidos, alfombras, sillones y ayudas a la marcha: ambiente de hogar.
  geriatric: {
    kind: 'geriatric',
    floors: {
      single: [F.geriatric, F.geriatric],
      bay: [F.geriatricBay, F.geriatricBay],
      corridor: [F.hall, F.hall],
      support: [F.supply, F.supply],
      none: [F.supply, F.supply],
      operating: [F.theatre, F.theatre],
    },
    wall: [F.enamel, F.stripe],
    cap: [F.cap, F.night],
    accent: [F.petrol, F.cap],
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
      single: [F.surgical, F.surgical],
      bay: [F.surgicalBay, F.surgicalBay],
      corridor: [F.hall, F.hall],
      support: [F.supply, F.supply],
      none: [F.supply, F.supply],
      operating: [F.theatre, F.theatre],
    },
    wall: [F.enamel, F.stripe],
    cap: [F.cap, F.night],
    accent: [F.petrol, F.cap],
    surroundings: {
      seed: 303,
      leaf: [G.grnD, ['#7ed49a', '#3b9a78'], G.grn],
      grass: ['#85c8a2', '#559e86'],
    },
    theatres: ['store', 'store2'],
    curtain: ['#8fd6c8', '#4fa99b'],
  },
  // Oncohematología: lilas y lavanda fríos, el aire limpio de las habitaciones con ambiente protegido.
  haematology: {
    kind: 'haematology',
    floors: {
      single: [F.haem, F.haem],
      bay: [F.haemBay, F.haemBay],
      corridor: [F.hall, F.hall],
      support: [F.supply, F.supply],
      none: [F.supply, F.supply],
      operating: [F.theatre, F.theatre],
    },
    wall: [F.enamel, F.stripe],
    cap: [F.cap, F.night],
    accent: [F.petrol, F.cap],
    surroundings: {
      seed: 404,
      leaf: [['#b4a6d8', '#6a4f93'], G.grnD, ['#7ed49a', '#3b9a78']],
      grass: ['#93c9a6', '#5aa184'],
    },
    theatres: [],
    curtain: ['#b9aede', '#7d68ad'],
  },
};

const BY_SCENARIO: Record<string, WardKind> = {
  'uci-kpc': 'icu',
  'medicina-sarm': 'medical',
  'geriatria-cdiff': 'geriatric',
  'cirugia-isq': 'surgical',
  'onco-aspergillus': 'haematology',
};

export function themeFor(scenarioId: string): Theme {
  return THEMES[BY_SCENARIO[scenarioId] ?? 'icu'];
}
