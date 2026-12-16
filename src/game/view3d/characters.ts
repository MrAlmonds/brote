// Personajes chibi originales: cabeza cúbica (≈48 % de la altura del cuerpo, un punto medio entre el chibi extremo
// y el cuerpo realista), ojos rectangulares, cuerpo y extremidades en bloques biselados. Alto total
// ≈ 0,73 sin cofia (una baldosa mide 1). La misma cabeza se usa en la planta, en los pacientes
// tumbados (models.ts) y en los retratos de la interfaz (portraits.ts).

import * as THREE from 'three';
import type { StaffRole } from '../../engine';
import { G, bake, block, type Grad } from './kit';

export type ChibiPose =
  | 'walk'
  | 'stand'
  | 'rub'
  | 'care'
  /** Ponerse o quitarse la bata de precauciones. */
  | 'dress'
  /** Fregar el suelo. */
  | 'mop'
  /** Repasar superficies con la bayeta. */
  | 'wipe'
  /** Escribir en el control de enfermería. */
  | 'write'
  /** Agotamiento: cabeza gacha, hombros caídos y algún bostezo. */
  | 'tired'
  /** Empujar una camilla. */
  | 'push'
  /** Hablar gesticulando (quien presenta un aviso). */
  | 'talk';
export type HairStyle = 'bun' | 'short' | 'bob' | 'long' | 'quiff' | 'bald' | 'curly' | 'ponytail' | 'buzz';
export type Headwear = 'nurseCap' | 'scrubCap' | 'visorCap' | 'band';

/** Los personajes se dibujan algo mayores que su baldosa para que se lean con la planta entera. */
export const STAFF_SCALE = 1.14;
/** Escala de la cabeza respecto a su modelo base (0,45 × 0,42 × 0,41): una cabeza de ≈46 % de la altura. */
export const HEAD_SCALE = 0.85;
/** Cabeza del paciente tumbado: la del personal ya con su escala de planta, algo más pequeña por la perspectiva. */
export const PATIENT_HEAD_SCALE = HEAD_SCALE * STAFF_SCALE * 0.9;

/** Aspecto completo de un personaje. */
export interface CharacterLook {
  skin: Grad;
  hair: Grad;
  style: HairStyle;
  top: Grad;
  pants?: Grad;
  shoes?: Grad;
  /** Color de lo que lleva en la cabeza (la cofia de enfermería siempre es blanca). */
  headwear?: Headwear;
  headColor?: Grad;
  glasses?: Grad;
  /** Bata blanca abierta sobre la ropa. */
  coat?: boolean;
  stethoscope?: boolean;
  tie?: Grad;
  lanyard?: Grad;
  mop?: boolean;
  microphone?: boolean;
  smile?: boolean;
  /** Barba corta del color del pelo. */
  beard?: boolean;
  /** Ojos cerrados (pacientes dormidos o sedados). */
  closedEyes?: boolean;
  /** Complexión: 1 = media; menos es más delgada, más es más corpulenta. */
  build?: number;
  /** Delantal sobre el uniforme (limpieza). */
  apron?: Grad;
  /** Guantes de goma permanentes (limpieza). */
  rubberGloves?: Grad;
}

const ROLE_LOOK: Record<StaffRole, Omit<CharacterLook, 'skin' | 'hair' | 'style'>> = {
  nurse: {
    top: G.grn,
    pants: G.grnD,
    shoes: G.wh,
    headwear: 'nurseCap',
    smile: true,
    stethoscope: true,
  },
  aux: { top: G.pur, pants: G.purD, shoes: G.wh, headwear: 'band', headColor: G.pink, smile: true },
  doctor: { top: G.sky, pants: G.blu, shoes: G.ink, coat: true, stethoscope: true, glasses: G.ink },
  cleaner: {
    top: G.yel,
    pants: G.slate,
    shoes: G.ink,
    headwear: 'visorCap',
    headColor: G.yel,
    mop: true,
    apron: G.blu,
    rubberGloves: G.ora,
  },
};

const SKINS: readonly Grad[] = [G.skin, G.skinD, G.skinL, G.skinM, G.skinDD];
const HAIRS: readonly Grad[] = [G.choc, G.ink, G.brn, G.ginger, G.yel, G.silver, G.slate];
/** Cada rol empieza en un punto distinto de cada lista: así un grupo del mismo turno no sale uniforme. */
const ROLE_OFFSET: Record<StaffRole, number> = { nurse: 0, aux: 3, doctor: 1, cleaner: 2 };
const STAFF_STYLES: readonly HairStyle[] = [
  'bun',
  'short',
  'bob',
  'ponytail',
  'curly',
  'buzz',
  'long',
  'quiff',
  'bald',
];
const BUILDS: readonly number[] = [1, 0.93, 1.1, 1, 1.06, 0.96];
const MOUTH: Grad = ['#a5483f', '#8c3a36'];
const CHEEK = '#f08f7c';

type HairBlock = readonly [number, number, number, number, number, number];

/** Peinados: bloques [w, h, d, x, y, z] relativos al centro de la cabeza. */
const STYLES: Record<HairStyle, readonly HairBlock[]> = {
  bun: [
    [0.47, 0.12, 0.43, 0, 0.185, -0.01],
    [0.47, 0.3, 0.1, 0, 0.03, -0.18],
    [0.2, 0.17, 0.17, 0, 0.2, -0.2],
    [0.06, 0.14, 0.3, -0.215, 0.1, -0.04],
    [0.06, 0.14, 0.3, 0.215, 0.1, -0.04],
  ],
  short: [
    [0.47, 0.12, 0.43, 0, 0.185, -0.01],
    [0.47, 0.26, 0.1, 0, 0.05, -0.18],
    [0.06, 0.18, 0.33, -0.215, 0.08, -0.04],
    [0.06, 0.18, 0.33, 0.215, 0.08, -0.04],
  ],
  bob: [
    [0.47, 0.12, 0.43, 0, 0.185, -0.01],
    [0.48, 0.38, 0.12, 0, -0.02, -0.17],
    [0.07, 0.32, 0.32, -0.215, 0.0, -0.05],
    [0.07, 0.32, 0.32, 0.215, 0.0, -0.05],
  ],
  long: [
    [0.47, 0.12, 0.43, 0, 0.185, -0.01],
    [0.5, 0.52, 0.12, 0, -0.1, -0.17],
    [0.08, 0.46, 0.26, -0.215, -0.07, -0.07],
    [0.08, 0.46, 0.26, 0.215, -0.07, -0.07],
  ],
  quiff: [
    [0.47, 0.1, 0.4, 0, 0.18, -0.02],
    [0.36, 0.12, 0.16, 0.03, 0.22, 0.13],
    [0.47, 0.24, 0.1, 0, 0.06, -0.18],
    [0.06, 0.14, 0.3, -0.215, 0.1, -0.05],
    [0.06, 0.14, 0.3, 0.215, 0.1, -0.05],
  ],
  bald: [
    [0.07, 0.14, 0.28, -0.21, 0.02, -0.08],
    [0.07, 0.14, 0.28, 0.21, 0.02, -0.08],
    [0.44, 0.14, 0.08, 0, 0.02, -0.18],
  ],
  // Pelo rizado y voluminoso: un casquete ancho y mechones a los lados.
  curly: [
    [0.56, 0.17, 0.52, 0, 0.2, -0.02],
    [0.52, 0.34, 0.14, 0, 0.04, -0.19],
    [0.09, 0.26, 0.36, -0.245, 0.08, -0.04],
    [0.09, 0.26, 0.36, 0.245, 0.08, -0.04],
    [0.14, 0.1, 0.14, -0.14, 0.3, -0.04],
    [0.14, 0.1, 0.14, 0.15, 0.29, -0.02],
  ],
  // Coleta recogida atrás: se lee de lado y de espaldas.
  ponytail: [
    [0.47, 0.12, 0.43, 0, 0.185, -0.01],
    [0.47, 0.26, 0.1, 0, 0.05, -0.18],
    [0.06, 0.18, 0.33, -0.215, 0.08, -0.04],
    [0.06, 0.18, 0.33, 0.215, 0.08, -0.04],
    [0.1, 0.1, 0.1, 0, 0.1, -0.26],
    [0.12, 0.34, 0.1, 0, -0.1, -0.29],
  ],
  buzz: [
    [0.46, 0.07, 0.42, 0, 0.2, -0.01],
    [0.46, 0.13, 0.06, 0, 0.1, -0.19],
    [0.05, 0.1, 0.26, -0.21, 0.12, -0.04],
    [0.05, 0.1, 0.26, 0.21, 0.12, -0.04],
  ],
};

const NO_SHADOW = { shadow: false };

export interface Head {
  group: THREE.Group;
  eyes: THREE.Object3D[];
}

/** Cabeza completa: cara (ojos con brillo, cejas, boca y mejillas), pelo y accesorios. */
export function buildHead(look: CharacterLook, scale = HEAD_SCALE): Head {
  const head = new THREE.Group();
  head.scale.setScalar(scale);
  const eyes: THREE.Object3D[] = [];
  block(head, 0.45, 0.42, 0.41, look.skin, 0, 0, 0, 0.09);
  for (const x of [-0.225, 0.225]) block(head, 0.05, 0.09, 0.09, look.skin, x, -0.04, 0, 0.025, NO_SHADOW);
  for (const [w, h, d, x, y, z] of STYLES[look.style]) block(head, w, h, d, look.hair, x, y, z, 0.045);
  // Flequillo: enmarca la cara y hace que se lea hacia dónde mira desde arriba.
  if (look.style !== 'bald' && look.style !== 'buzz')
    block(head, 0.42, 0.06, 0.05, look.hair, 0, 0.15, 0.19, 0.022, NO_SHADOW);

  const face = 0.206;
  for (const x of [-0.1, 0.1]) {
    if (look.closedEyes) {
      // Párpado cerrado con pestañas: una curva corta y oscura.
      block(head, 0.07, 0.014, 0.012, G.ink, x, -0.03, face, 0.005, NO_SHADOW);
      block(head, 0.02, 0.018, 0.012, G.ink, x + (x < 0 ? -0.034 : 0.034), -0.042, face, 0.003, NO_SHADOW);
    } else {
      const eye = new THREE.Group();
      eye.position.set(x, -0.025, face);
      head.add(eye);
      block(eye, 0.066, 0.11, 0.014, G.ink, 0, 0, 0, 0.006, NO_SHADOW);
      block(eye, 0.024, 0.032, 0.006, '#ffffff', 0.012, 0.026, 0.009, 0.002, NO_SHADOW);
      eyes.push(eye);
    }
    block(head, 0.085, 0.02, 0.012, look.style === 'bald' ? G.steel : look.hair, x, 0.065, face, 0.005, {
      ...NO_SHADOW,
      rz: x < 0 ? 0.1 : -0.1,
    });
    block(head, 0.06, 0.032, 0.008, CHEEK, x * 1.62, -0.105, face, 0.003, NO_SHADOW);
  }
  if (look.beard) {
    // Barba corta por detrás de la boca, con bigote.
    block(head, 0.4, 0.13, 0.13, look.hair, 0, -0.13, 0.14, 0.05);
    block(head, 0.14, 0.03, 0.02, look.hair, 0, -0.095, face - 0.004, 0.01, NO_SHADOW);
  }
  if (look.smile) {
    block(head, 0.075, 0.034, 0.01, MOUTH, 0, -0.125, face, 0.004, NO_SHADOW);
    block(head, 0.055, 0.012, 0.012, '#ffffff', 0, -0.115, face, 0.003, NO_SHADOW);
  } else block(head, 0.07, 0.018, 0.01, MOUTH, 0, -0.125, face, 0.004, NO_SHADOW);

  if (look.glasses) {
    const g = look.glasses;
    const z = face + 0.016;
    for (const x of [-0.1, 0.1]) {
      for (const y of [-0.095, 0.045]) block(head, 0.14, 0.017, 0.014, g, x, y, z, 0.005, NO_SHADOW);
      for (const s of [-0.07, 0.07]) block(head, 0.017, 0.14, 0.014, g, x + s, -0.025, z, 0.005, NO_SHADOW);
    }
    block(head, 0.06, 0.017, 0.014, g, 0, 0.0, z, 0.005, NO_SHADOW);
    // Patillas hacia las orejas.
    for (const x of [-0.225, 0.225]) block(head, 0.014, 0.014, 0.2, g, x, 0.0, 0.11, 0.004, NO_SHADOW);
  }

  const color = look.headColor ?? G.wh;
  if (look.headwear === 'nurseCap') {
    // Cofia blanca con cruz azul, inclinada hacia la cámara: se reconoce desde lejos.
    block(head, 0.48, 0.05, 0.42, G.wh, 0, 0.225, -0.01, 0.022);
    const front = new THREE.Group();
    front.position.set(0, 0.2, 0.17);
    front.rotation.x = -0.5;
    head.add(front);
    block(front, 0.34, 0.14, 0.06, G.wh, 0, 0.02, 0, 0.028);
    block(front, 0.09, 0.028, 0.02, G.blu, 0, 0.025, 0.028, 0.006, NO_SHADOW);
    block(front, 0.028, 0.09, 0.02, G.blu, 0, 0.025, 0.028, 0.006, NO_SHADOW);
  } else if (look.headwear === 'scrubCap') {
    block(head, 0.49, 0.15, 0.45, color, 0, 0.19, -0.01, 0.055);
    block(head, 0.5, 0.035, 0.46, G.wh, 0, 0.125, -0.01, 0.015);
  } else if (look.headwear === 'visorCap') {
    block(head, 0.48, 0.12, 0.44, color, 0, 0.2, -0.01, 0.05);
    block(head, 0.36, 0.035, 0.17, G.ora, 0, 0.16, 0.26, 0.016);
  } else if (look.headwear === 'band') {
    block(head, 0.49, 0.06, 0.12, color, 0, 0.215, 0.06, 0.025);
    for (const x of [-0.236, 0.236]) block(head, 0.03, 0.2, 0.1, color, x, 0.12, 0.06, 0.014, NO_SHADOW);
  }
  return { group: head, eyes };
}

/** Mascarilla quirúrgica (coordenadas de la cabeza): cubre nariz y boca, con gomas a las orejas. */
function buildMask(): THREE.Group {
  const m = new THREE.Group();
  block(m, 0.31, 0.17, 0.05, G.mask, 0, -0.08, 0.205, 0.02, NO_SHADOW);
  for (const y of [-0.045, -0.085, -0.125]) block(m, 0.3, 0.008, 0.054, G.wh, 0, y, 0.205, 0.003, NO_SHADOW);
  block(m, 0.1, 0.02, 0.054, G.steel, 0, -0.005, 0.205, 0.006, NO_SHADOW);
  for (const x of [-0.225, 0.225]) block(m, 0.012, 0.02, 0.22, G.wh, x, -0.03, 0.1, 0.004, NO_SHADOW);
  bake(m, new Set(), false);
  return m;
}

/** Detalles del torso (centro del pecho en z = `front`), compartidos con los retratos. */
export function dressTorso(body: THREE.Object3D, look: CharacterLook, front: number, yOff = 0): void {
  const d = new THREE.Group();
  d.position.y = yOff;
  body.add(d);
  const pocket = look.pants ?? look.top;
  if (look.coat) {
    // Bata abierta: dos solapas blancas sobre la camisa.
    for (const s of [-1, 1]) {
      block(d, 0.115, 0.21, 0.03, G.wh, s * 0.1, 0.095, front, 0.014, NO_SHADOW);
      block(d, 0.05, 0.11, 0.02, G.peri, s * 0.062, 0.145, front + 0.014, 0.008, {
        shadow: false,
        rz: s * 0.35,
      });
    }
    // Bolsillo del pecho con bolígrafo y botones.
    block(d, 0.075, 0.055, 0.014, ['#e6e6f2', '#c8c8de'], 0.115, 0.1, front + 0.016, 0.006, NO_SHADOW);
    block(d, 0.012, 0.05, 0.012, G.red, 0.13, 0.13, front + 0.02, 0.003, NO_SHADOW);
    for (const y of [0.0, 0.05]) block(d, 0.018, 0.018, 0.012, G.peri, 0, y, front + 0.016, 0.006, NO_SHADOW);
  }
  if (look.tie) block(d, 0.045, 0.13, 0.02, look.tie, 0, 0.1, front + 0.012, 0.01, NO_SHADOW);
  if (look.stethoscope) {
    // Auricular al cuello y campana sobre el pecho.
    block(d, 0.17, 0.02, 0.016, G.ink, 0, 0.19, front + 0.008, 0.007, NO_SHADOW);
    for (const s of [-1, 1])
      block(d, 0.02, 0.12, 0.018, G.ink, s * 0.055, 0.14, front + 0.026, 0.008, {
        shadow: false,
        rz: s * -0.3,
      });
    block(d, 0.045, 0.045, 0.022, G.steel, 0.03, 0.07, front + 0.028, 0.01, NO_SHADOW);
  }
  if (look.lanyard) {
    for (const s of [-1, 1])
      block(d, 0.016, 0.12, 0.012, look.lanyard, s * 0.04, 0.14, front + 0.006, 0.005, {
        shadow: false,
        rz: s * -0.45,
      });
    block(d, 0.06, 0.065, 0.014, G.wh, 0, 0.06, front + 0.008, 0.007, NO_SHADOW);
  }
  if (!look.coat && !look.tie && !look.lanyard) {
    // Uniforme sanitario: cuello en pico, bolsillo del pecho y tarjeta identificativa con su cinta.
    for (const s of [-1, 1])
      block(d, 0.07, 0.022, 0.014, G.wh, s * 0.026, 0.17, front + 0.002, 0.006, {
        shadow: false,
        rz: s * 0.7,
      });
    block(d, 0.075, 0.06, 0.012, pocket, 0.095, 0.075, front + 0.004, 0.005, NO_SHADOW);
    block(d, 0.08, 0.012, 0.014, G.wh, 0.095, 0.105, front + 0.006, 0.004, NO_SHADOW);
  }
  if (!look.lanyard) {
    // Tarjeta identificativa con clip, en el lado contrario al bolsillo.
    block(d, 0.05, 0.062, 0.014, G.wh, -0.09, 0.09, front + 0.014, 0.006, NO_SHADOW);
    block(d, 0.05, 0.016, 0.016, G.blu, -0.09, 0.112, front + 0.016, 0.004, NO_SHADOW);
    block(d, 0.018, 0.018, 0.016, G.steel, -0.09, 0.126, front + 0.014, 0.004, NO_SHADOW);
  }
}

/** Aspecto del personal de planta a partir de su rol y su variante. */
export function staffLook(role: StaffRole, variant: number): CharacterLook {
  const o = ROLE_OFFSET[role];
  const style = STAFF_STYLES[(variant * 4 + o * 2 + Math.floor(variant / 3)) % STAFF_STYLES.length]!;
  return {
    ...ROLE_LOOK[role],
    skin: SKINS[(variant + o) % SKINS.length]!,
    hair: HAIRS[(variant * 2 + Math.floor(variant / 3) + o) % HAIRS.length]!,
    style,
    build: BUILDS[(variant + o) % BUILDS.length]!,
    beard: (role === 'doctor' || role === 'cleaner') && variant % 4 === 1 && style !== 'bald',
  };
}

/** La cabeza mira un poco hacia arriba para que la cara se lea desde la cámara isométrica. */
const HEAD_TILT = -0.2;
/** Altura de las piernas y del arranque del torso. */
const BODY_Y = 0.2;
/** Del arranque del torso al centro de la cabeza. */
const HEAD_OFF = 0.24 - 0.05 + 0.21 * HEAD_SCALE;
/** Dónde acaba la bata: sube y baja desde los hombros. */
const GOWN_TOP = 0.25;

export class Chibi {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head: THREE.Group;
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly eyes: THREE.Object3D[];
  private readonly gown = new THREE.Group();
  private readonly gloves: THREE.Object3D[] = [];
  private readonly mask: THREE.Group;
  private mop: THREE.Group | null = null;
  private readonly blinkOffset: number;
  private yaw = 0;

  constructor(role: StaffRole, variant: number, look: CharacterLook = staffLook(role, variant)) {
    const pants = look.pants ?? look.top;
    const sleeves = look.coat ? G.wh : look.top;
    const build = look.build ?? 1;
    this.blinkOffset = variant * 1.37 + role.length * 0.71;

    for (const [leg, x, s] of [
      [this.legL, -0.088, -1],
      [this.legR, 0.088, 1],
    ] as const) {
      leg.position.set(x * build, BODY_Y, 0);
      leg.scale.set(1 + (build - 1) * 0.8, 1, 1 + (build - 1) * 0.8);
      this.root.add(leg);
      block(leg, 0.13, 0.15, 0.14, pants, 0, -0.075, 0, 0.035);
      // Bolsillo lateral y dobladillo del pantalón.
      block(leg, 0.014, 0.06, 0.07, G.wh, s * 0.066, -0.05, 0.02, 0.005, NO_SHADOW);
      block(leg, 0.135, 0.02, 0.145, pants, 0, -0.14, 0, 0.008, NO_SHADOW);
      // Zapato: suela clara, empeine y puntera.
      block(leg, 0.14, 0.024, 0.2, G.wh, 0, -0.188, 0.025, 0.01, NO_SHADOW);
      block(leg, 0.13, 0.06, 0.17, look.shoes ?? G.ink, 0, -0.16, 0.015, 0.03);
      block(leg, 0.12, 0.04, 0.05, G.wh, 0, -0.17, 0.095, 0.02, NO_SHADOW);
      bake(leg, new Set(), false);
    }
    this.body.position.y = BODY_Y;
    this.body.scale.set(build, 1, build);
    this.root.add(this.body);
    block(this.body, 0.34, 0.24, 0.23, look.coat ? G.wh : look.top, 0, 0.12, 0, 0.065);
    if (look.coat) {
      // La bata cae sobre las caderas; la camisa se asoma por delante.
      block(this.body, 0.36, 0.1, 0.25, G.wh, 0, -0.01, 0, 0.04);
      block(this.body, 0.12, 0.2, 0.02, look.top, 0, 0.12, 0.11, 0.01, NO_SHADOW);
    } else {
      // Cinturilla o cordón del uniforme.
      block(this.body, 0.345, 0.028, 0.235, pants, 0, 0.014, 0, 0.012, NO_SHADOW);
    }
    if (look.apron) {
      block(this.body, 0.27, 0.22, 0.02, look.apron, 0, 0.1, 0.118, 0.01, NO_SHADOW);
      block(this.body, 0.14, 0.07, 0.022, look.apron, 0, 0.23, 0.116, 0.01, NO_SHADOW);
      block(this.body, 0.1, 0.05, 0.024, G.wh, 0, 0.07, 0.123, 0.01, NO_SHADOW);
    }
    dressTorso(this.body, look, 0.12, 0.03);
    bake(this.body, new Set(), true);
    // Bata amarilla de precauciones de contacto (se enseña solo al atender a un paciente con precauciones):
    // peto largo hasta la rodilla, mangas con puño elástico, cuello blanco y lazada a la cintura.
    this.body.add(this.gown);
    block(this.gown, 0.37, 0.33, 0.07, G.yel, 0, 0.085, 0.12, 0.025, NO_SHADOW);
    for (const x of [-0.17, 0.17]) block(this.gown, 0.05, 0.3, 0.22, G.yel, x, 0.09, 0.02, 0.02, NO_SHADOW);
    block(this.gown, 0.38, 0.04, 0.27, G.yelD, 0, 0.09, 0.0, 0.015, NO_SHADOW);
    block(this.gown, 0.36, 0.04, 0.25, G.wh, 0, 0.24, 0.0, 0.015, NO_SHADOW);
    block(this.gown, 0.08, 0.03, 0.02, G.yelD, -0.05, 0.09, 0.158, 0.01, NO_SHADOW);
    block(this.gown, 0.08, 0.03, 0.02, G.yelD, 0.05, 0.09, 0.158, 0.01, NO_SHADOW);
    block(this.gown, 0.03, 0.12, 0.016, G.yelD, 0, 0.15, 0.158, 0.008, NO_SHADOW);
    bake(this.gown, new Set(), false);

    for (const [arm, x, s] of [
      [this.armL, -0.22, -1],
      [this.armR, 0.22, 1],
    ] as const) {
      arm.position.set(x, 0.215, 0);
      this.body.add(arm);
      block(arm, 0.085, 0.145, 0.095, sleeves, 0, -0.06, 0, 0.032);
      if (!look.coat) block(arm, 0.09, 0.02, 0.1, G.wh, 0, -0.115, 0, 0.008, NO_SHADOW);
      // La mano desnuda va en la malla del brazo; los guantes de nitrilo (algo más grandes) la tapan.
      const handColor = look.rubberGloves ?? look.skin;
      block(arm, 0.088, 0.075, 0.09, handColor, 0, -0.16, 0, 0.03);
      block(arm, 0.034, 0.045, 0.04, handColor, -s * 0.05, -0.15, 0.03, 0.014, NO_SHADOW);
      if (look.rubberGloves) block(arm, 0.095, 0.03, 0.098, look.rubberGloves, 0, -0.125, 0, 0.01, NO_SHADOW);
      bake(arm, new Set(), false);
      const glove = new THREE.Group();
      arm.add(glove);
      // Guante de nitrilo con el puño de la bata encima.
      block(glove, 0.096, 0.082, 0.098, G.blu, 0, -0.16, 0, 0.03);
      block(glove, 0.036, 0.048, 0.042, G.blu, -s * 0.052, -0.15, 0.03, 0.014, NO_SHADOW);
      block(glove, 0.092, 0.13, 0.102, G.yel, 0, -0.06, 0, 0.03, NO_SHADOW);
      block(glove, 0.098, 0.022, 0.108, G.yelD, 0, -0.118, 0, 0.008, NO_SHADOW);
      bake(glove, new Set(), false);
      this.gloves.push(glove);
    }
    if (look.mop) {
      this.mop = new THREE.Group();
      this.mop.position.set(0.3, -0.2, 0.1);
      this.body.add(this.mop);
      block(this.mop, 0.028, 0.6, 0.028, G.brn, 0, 0.34, 0, 0.01);
      block(this.mop, 0.16, 0.07, 0.13, G.sky, 0, 0.04, 0.02, 0.03);
      bake(this.mop, new Set(), false);
    }
    if (look.microphone) {
      const mic = new THREE.Group();
      this.armR.add(mic);
      block(mic, 0.04, 0.12, 0.04, G.ink, 0, -0.16, 0.09, 0.012, { rx: 1.2 });
      block(mic, 0.075, 0.075, 0.075, G.steel, 0, -0.19, 0.16, 0.03);
      bake(mic);
    }

    const head = buildHead(look);
    this.head = head.group;
    this.eyes = head.eyes;
    bake(this.head, new Set(head.eyes));
    for (const e of head.eyes) bake(e as THREE.Group);
    this.mask = buildMask();
    this.head.add(this.mask);
    this.head.position.y = BODY_Y + HEAD_OFF;
    this.root.add(this.head);
    this.setGown(0);
  }

  private rub(t: number, still: boolean, progress?: number): void {
    const n = RUB_STEPS.length;
    const i = Math.min(n - 1, Math.floor((progress ?? (t * 0.8) % 1) * n));
    const st = RUB_STEPS[i]!;
    const w = still ? 0 : t * 16;
    const r = Math.sin(w) * 0.15;
    const [cx, cz] = [Math.sin(w) * 0.1, Math.cos(w) * 0.12];
    const [lx, lz] = st.circle === -1 ? [cx, cz] : st.circle === 0 ? [0, r] : [0, 0];
    const [rx, rz] = st.circle === 1 ? [cx, -cz] : st.circle === 0 ? [0, -r] : [0, 0];
    this.armL.rotation.set(st.l[0] + (still ? 0 : lx), 0, st.l[1] + (still ? 0 : lz));
    this.armR.rotation.set(st.r[0] + (still ? 0 : rx), 0, st.r[1] + (still ? 0 : rz));
    this.head.rotation.x = HEAD_TILT + 0.12;
  }

  /** Cuánto lleva puesta la bata: 0 nada, 1 del todo (al ponérsela crece desde los hombros). */
  setGown(k: number): void {
    this.gown.visible = k > 0.02;
    this.gown.scale.y = Math.max(0.02, k);
    this.gown.position.y = GOWN_TOP * (1 - k);
    for (const p of this.gloves) p.visible = k > 0.6;
    this.mask.visible = k > 0.6;
  }

  /**
   * Coloca el personaje y lo anima. `targetYaw` en radianes (0 = mirando a +z). `progress` (0–1) es el
   * avance del gesto en curso: en la fricción de manos marca cuál de los seis pasos se ve.
   */
  update(pose: ChibiPose, t: number, targetYaw: number, dt: number, still: boolean, progress?: number): void {
    const k = 1 - Math.exp(-dt * 14);
    let d = targetYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * k;
    this.root.rotation.y = this.yaw;

    const swing = still ? 0 : Math.sin(t * 12);
    this.legL.rotation.x = 0;
    this.legR.rotation.x = 0;
    this.armL.rotation.set(0, 0, 0);
    this.armR.rotation.set(0, 0, 0);
    this.body.rotation.x = 0;
    this.body.position.y = BODY_Y;
    this.head.rotation.set(HEAD_TILT, 0, 0);
    this.body.rotation.z = 0;
    this.mop?.position.set(0.3, -0.2, 0.1);
    this.mop?.rotation.set(0, 0, 0);
    let droop = 0;
    if (pose === 'walk' || pose === 'push') {
      this.legL.rotation.x = swing * 0.6;
      this.legR.rotation.x = -swing * 0.6;
      this.armL.rotation.x = -swing * 0.55;
      this.armR.rotation.x = swing * 0.55;
      this.body.position.y = BODY_Y + (still ? 0 : Math.abs(Math.cos(t * 12)) * 0.02);
      this.head.rotation.z = still ? 0 : swing * 0.035;
      if (pose === 'push') {
        this.body.rotation.x = 0.14;
        this.armL.rotation.set(-1.15, 0, 0);
        this.armR.rotation.set(-1.15, 0, 0);
      }
    } else if (pose === 'rub') {
      this.rub(t, still, progress);
    } else if (pose === 'care') {
      const r = still ? 0 : Math.sin(t * 5) * 0.12;
      this.body.rotation.x = 0.12;
      this.head.rotation.x = 0.02;
      this.armL.rotation.set(-1.0 + r, 0, -0.15);
      this.armR.rotation.set(-1.0 - r, 0, 0.15);
    } else if (pose === 'dress') {
      const r = still ? 0 : Math.sin(t * 11) * 0.35;
      this.armL.rotation.set(-0.5 + r, 0, -0.7);
      this.armR.rotation.set(-0.5 - r, 0, 0.7);
      this.head.rotation.x = 0.1;
    } else if (pose === 'mop') {
      const r = still ? 0 : Math.sin(t * 5.5);
      this.body.rotation.x = 0.16;
      this.body.rotation.z = r * 0.05;
      this.head.rotation.x = 0.05;
      this.armL.rotation.set(-0.95, 0, 0.35 + r * 0.2);
      this.armR.rotation.set(-0.95, 0, -0.35 + r * 0.2);
      this.mop?.position.set(r * 0.16, -0.22, 0.22);
      this.mop?.rotation.set(-0.25, 0, -r * 0.3);
    } else if (pose === 'wipe') {
      const r = still ? 0 : t * 8;
      this.body.rotation.x = 0.2;
      this.head.rotation.x = 0.05;
      this.armL.rotation.set(-0.4, 0, -0.1);
      this.armR.rotation.set(-1.15 + Math.sin(r) * 0.22, 0, Math.cos(r) * 0.35);
    } else if (pose === 'write') {
      const r = still ? 0 : Math.sin(t * 9 + this.blinkOffset) * 0.07;
      this.head.rotation.x = 0.04;
      this.head.rotation.y = still ? 0 : Math.sin(t * 0.7 + this.blinkOffset) * 0.22;
      this.armL.rotation.set(-0.95, 0, 0.2);
      this.armR.rotation.set(-1.0 + r, 0, -0.2 + r);
    } else if (pose === 'tired') {
      const c = (t * 0.5 + this.blinkOffset) % 4;
      const yawn = !still && c < 0.9 ? Math.sin((c / 0.9) * Math.PI) : 0;
      droop = 0.025;
      this.body.rotation.x = 0.14;
      this.head.rotation.x = 0.16 - yawn * 0.5;
      this.head.rotation.z = still ? 0.06 : 0.06 + Math.sin(t * 0.9 + this.blinkOffset) * 0.05;
      this.armL.rotation.x = -0.12;
      this.armR.rotation.x = -0.12 - yawn * 2.1;
      this.armR.rotation.z = -yawn * 0.5;
    } else if (pose === 'talk') {
      const r = still ? 0 : Math.sin(t * 3.1);
      const q = still ? 0 : Math.sin(t * 4.7 + 1);
      this.head.rotation.x = -0.06 + q * 0.05;
      this.head.rotation.y = r * 0.12;
      this.armL.rotation.set(-0.35 - r * 0.25, 0, -0.3);
      this.armR.rotation.set(-0.9 + q * 0.3, 0, 0.25);
    }
    this.head.position.y = this.body.position.y + HEAD_OFF - droop + (still ? 0 : Math.sin(t * 2.2) * 0.006);
    const blink = !still && (t + this.blinkOffset) % 3.6 < 0.12 ? 0.15 : 1;
    const lids = pose === 'tired' ? 0.45 : 1;
    for (const e of this.eyes) e.scale.y = Math.min(blink, lids);
  }
}

/**
 * Los seis pasos de la fricción con solución hidroalcohólica (OMS, 2009): palma con palma, palma sobre dorso
 * con los dedos entrelazados, palma con palma entrelazados, dorso de los dedos contra la palma opuesta,
 * rotación del pulgar y yemas en la palma. Brazos [x, z] de cada mano y qué mano frota en círculo.
 */
const RUB_STEPS: readonly { l: [number, number]; r: [number, number]; circle: -1 | 0 | 1 }[] = [
  { l: [-1.3, -0.45], r: [-1.3, 0.45], circle: 0 },
  { l: [-1.45, -0.38], r: [-1.18, 0.52], circle: 0 },
  { l: [-1.3, -0.55], r: [-1.3, 0.55], circle: 0 },
  { l: [-1.08, -0.32], r: [-1.12, 0.36], circle: 0 },
  { l: [-1.25, -0.42], r: [-1.38, 0.5], circle: 1 },
  { l: [-1.4, -0.48], r: [-1.25, 0.42], circle: -1 },
];

/** Orientación a partir de hacia dónde mira el agente de la lógica 2D (abajo = +z). */
export function yawFor(facing: 'down' | 'up' | 'side', flip: boolean): number {
  if (facing === 'down') return 0;
  if (facing === 'up') return Math.PI;
  return flip ? -Math.PI / 2 : Math.PI / 2;
}
