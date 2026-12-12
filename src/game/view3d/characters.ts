// Personajes chibi originales: cabeza cúbica grande (≈60 % de la altura), ojos rectangulares,
// cuerpo y extremidades en bloques biselados. Alto total ≈ 0,78 con cofia (una baldosa mide 1).
// La misma cabeza se usa en la planta y en los retratos de la interfaz (portraits.ts).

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
export type HairStyle = 'bun' | 'short' | 'bob' | 'long' | 'quiff' | 'bald';
export type Headwear = 'nurseCap' | 'scrubCap' | 'visorCap' | 'band';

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
}

const ROLE_LOOK: Record<StaffRole, Omit<CharacterLook, 'skin' | 'hair' | 'style'>> = {
  nurse: { top: G.grn, pants: G.grn, shoes: G.wh, headwear: 'nurseCap', smile: true },
  aux: { top: G.pur, pants: G.pur, shoes: G.wh, headwear: 'band', headColor: G.pink, smile: true },
  doctor: { top: G.sky, pants: G.blu, shoes: G.ink, coat: true, stethoscope: true, glasses: G.ink },
  cleaner: { top: G.yel, pants: G.slate, shoes: G.ink, headwear: 'visorCap', headColor: G.yel, mop: true },
};

const SKINS: readonly Grad[] = [G.skin, G.skinD, G.skinL];
const HAIRS: readonly Grad[] = [G.choc, G.ink, G.brn, G.ink, G.yel];
/** Cada rol empieza en un tono distinto: así un grupo del mismo turno no sale uniforme. */
const ROLE_HAIR: Record<StaffRole, number> = { nurse: 0, aux: 3, doctor: 1, cleaner: 2 };
const STAFF_STYLES: readonly HairStyle[] = ['bun', 'short', 'bob'];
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
};

const NO_SHADOW = { shadow: false };

export interface Head {
  group: THREE.Group;
  eyes: THREE.Object3D[];
}

/** Cabeza completa: cara (ojos con brillo, cejas, boca y mejillas), pelo y accesorios. */
export function buildHead(look: CharacterLook): Head {
  const head = new THREE.Group();
  const eyes: THREE.Object3D[] = [];
  block(head, 0.45, 0.42, 0.41, look.skin, 0, 0, 0, 0.09);
  for (const x of [-0.225, 0.225]) block(head, 0.05, 0.09, 0.09, look.skin, x, -0.04, 0, 0.025, NO_SHADOW);
  for (const [w, h, d, x, y, z] of STYLES[look.style]) block(head, w, h, d, look.hair, x, y, z, 0.045);
  // Flequillo: enmarca la cara y hace que se lea hacia dónde mira desde arriba.
  if (look.style !== 'bald') block(head, 0.42, 0.06, 0.05, look.hair, 0, 0.15, 0.19, 0.022, NO_SHADOW);

  const face = 0.206;
  for (const x of [-0.1, 0.1]) {
    const eye = new THREE.Group();
    eye.position.set(x, -0.025, face);
    head.add(eye);
    block(eye, 0.066, 0.11, 0.014, G.ink, 0, 0, 0, 0.006, NO_SHADOW);
    block(eye, 0.024, 0.032, 0.006, '#ffffff', 0.012, 0.026, 0.009, 0.002, NO_SHADOW);
    eyes.push(eye);
    block(head, 0.085, 0.02, 0.012, look.style === 'bald' ? G.steel : look.hair, x, 0.065, face, 0.005, {
      ...NO_SHADOW,
      rz: x < 0 ? 0.1 : -0.1,
    });
    block(head, 0.06, 0.032, 0.008, CHEEK, x * 1.62, -0.105, face, 0.003, NO_SHADOW);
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

/** Detalles del torso (centro del pecho en z = `front`), compartidos con los retratos. */
export function dressTorso(body: THREE.Object3D, look: CharacterLook, front: number): void {
  if (look.coat) {
    // Bata abierta: dos solapas blancas sobre la camisa.
    for (const s of [-1, 1]) {
      block(body, 0.115, 0.21, 0.03, G.wh, s * 0.1, 0.095, front, 0.014, NO_SHADOW);
      block(body, 0.05, 0.11, 0.02, G.peri, s * 0.062, 0.145, front + 0.014, 0.008, {
        shadow: false,
        rz: s * 0.35,
      });
    }
  }
  if (look.tie) block(body, 0.045, 0.13, 0.02, look.tie, 0, 0.1, front + 0.012, 0.01, NO_SHADOW);
  if (look.stethoscope) {
    for (const s of [-1, 1])
      block(body, 0.02, 0.12, 0.018, G.ink, s * 0.055, 0.14, front + 0.026, 0.008, {
        shadow: false,
        rz: s * -0.3,
      });
    block(body, 0.045, 0.045, 0.022, G.steel, 0.03, 0.07, front + 0.028, 0.01, NO_SHADOW);
  }
  if (look.lanyard) {
    for (const s of [-1, 1])
      block(body, 0.016, 0.12, 0.012, look.lanyard, s * 0.04, 0.14, front + 0.006, 0.005, {
        shadow: false,
        rz: s * -0.45,
      });
    block(body, 0.06, 0.065, 0.014, G.wh, 0, 0.06, front + 0.008, 0.007, NO_SHADOW);
  }
  if (!look.coat && !look.tie && !look.lanyard) {
    // Uniforme sanitario: cuello en pico y tarjeta identificativa.
    for (const s of [-1, 1])
      block(body, 0.07, 0.022, 0.014, G.wh, s * 0.026, 0.17, front + 0.002, 0.006, {
        shadow: false,
        rz: s * 0.7,
      });
    block(body, 0.05, 0.055, 0.014, G.wh, -0.085, 0.1, front + 0.004, 0.007, NO_SHADOW);
  }
}

/** Aspecto del personal de planta a partir de su rol y su variante. */
export function staffLook(role: StaffRole, variant: number): CharacterLook {
  return {
    ...ROLE_LOOK[role],
    skin: SKINS[variant % SKINS.length]!,
    hair: HAIRS[(variant + Math.floor(variant / 3) + ROLE_HAIR[role]) % HAIRS.length]!,
    style: STAFF_STYLES[variant % STAFF_STYLES.length]!,
  };
}

/** La cabeza mira un poco hacia arriba para que la cara se lea desde la cámara isométrica. */
const HEAD_TILT = -0.2;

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
  private mop: THREE.Group | null = null;
  private readonly bareHands: THREE.Object3D[] = [];
  private readonly blinkOffset: number;
  private yaw = 0;

  constructor(role: StaffRole, variant: number, look: CharacterLook = staffLook(role, variant)) {
    const pants = look.pants ?? look.top;
    const sleeves = look.coat ? G.wh : look.top;
    this.blinkOffset = variant * 1.37 + role.length * 0.71;

    for (const [leg, x] of [
      [this.legL, -0.08],
      [this.legR, 0.08],
    ] as const) {
      leg.position.set(x, 0.18, 0);
      this.root.add(leg);
      block(leg, 0.12, 0.15, 0.13, pants, 0, -0.075, 0, 0.035);
      block(leg, 0.13, 0.06, 0.17, look.shoes ?? G.ink, 0, -0.15, 0.015, 0.025);
      bake(leg);
    }
    this.body.position.y = 0.18;
    this.root.add(this.body);
    block(this.body, 0.3, 0.2, 0.21, look.coat ? G.wh : look.top, 0, 0.1, 0, 0.06);
    if (look.coat) block(this.body, 0.12, 0.17, 0.02, look.top, 0, 0.1, 0.1, 0.01, NO_SHADOW);
    dressTorso(this.body, look, 0.108);
    bake(this.body);
    // Bata amarilla de precauciones de contacto (se enseña solo al atender a un paciente con precauciones).
    this.body.add(this.gown);
    block(this.gown, 0.33, 0.25, 0.07, G.yel, 0, 0.075, 0.11, 0.025, NO_SHADOW);
    for (const x of [-0.145, 0.145])
      block(this.gown, 0.05, 0.24, 0.2, G.yel, x, 0.075, 0.02, 0.02, NO_SHADOW);
    block(this.gown, 0.34, 0.03, 0.25, G.wh, 0, 0.06, 0.003, 0.012, NO_SHADOW);
    bake(this.gown);

    for (const [arm, x] of [
      [this.armL, -0.185],
      [this.armR, 0.185],
    ] as const) {
      arm.position.set(x, 0.17, 0);
      this.body.add(arm);
      block(arm, 0.08, 0.13, 0.09, sleeves, 0, -0.05, 0, 0.03);
      bake(arm);
      this.bareHands.push(block(arm, 0.09, 0.075, 0.09, look.skin, 0, -0.14, 0, 0.03));
      const glove = new THREE.Group();
      arm.add(glove);
      block(glove, 0.095, 0.08, 0.095, G.blu, 0, -0.14, 0, 0.03);
      block(glove, 0.09, 0.11, 0.1, G.yel, 0, -0.05, 0, 0.03, NO_SHADOW);
      bake(glove);
      this.gloves.push(glove);
    }
    if (look.mop) {
      this.mop = new THREE.Group();
      this.mop.position.set(0.26, -0.18, 0.09);
      this.body.add(this.mop);
      block(this.mop, 0.028, 0.56, 0.028, G.brn, 0, 0.32, 0, 0.01);
      block(this.mop, 0.16, 0.07, 0.13, G.sky, 0, 0.04, 0.02, 0.03);
      bake(this.mop);
    }
    if (look.microphone) {
      const mic = new THREE.Group();
      this.armR.add(mic);
      block(mic, 0.04, 0.12, 0.04, G.ink, 0, -0.14, 0.09, 0.012, { rx: 1.2 });
      block(mic, 0.075, 0.075, 0.075, G.steel, 0, -0.17, 0.16, 0.03);
      bake(mic);
    }

    const head = buildHead(look);
    this.head = head.group;
    this.eyes = head.eyes;
    bake(this.head, new Set(head.eyes));
    for (const e of head.eyes) bake(e as THREE.Group);
    this.head.position.y = 0.5;
    this.root.add(this.head);
    this.setGown(0);
  }

  /** Cuánto lleva puesta la bata: 0 nada, 1 del todo (al ponérsela crece desde los hombros). */
  setGown(k: number): void {
    this.gown.visible = k > 0.02;
    this.gown.scale.y = Math.max(0.02, k);
    this.gown.position.y = 0.2 * (1 - k);
    for (const p of this.gloves) p.visible = k > 0.6;
    for (const p of this.bareHands) p.visible = k <= 0.6;
  }

  /** Coloca el personaje y lo anima. `targetYaw` en radianes (0 = mirando a +z). */
  update(pose: ChibiPose, t: number, targetYaw: number, dt: number, still: boolean): void {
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
    this.body.position.y = 0.18;
    this.head.rotation.set(HEAD_TILT, 0, 0);
    this.body.rotation.z = 0;
    this.mop?.position.set(0.26, -0.18, 0.09);
    this.mop?.rotation.set(0, 0, 0);
    let droop = 0;
    if (pose === 'walk' || pose === 'push') {
      this.legL.rotation.x = swing * 0.6;
      this.legR.rotation.x = -swing * 0.6;
      this.armL.rotation.x = -swing * 0.55;
      this.armR.rotation.x = swing * 0.55;
      this.body.position.y = 0.18 + (still ? 0 : Math.abs(Math.cos(t * 12)) * 0.02);
      this.head.rotation.z = still ? 0 : swing * 0.035;
      if (pose === 'push') {
        this.body.rotation.x = 0.14;
        this.armL.rotation.set(-1.15, 0, 0);
        this.armR.rotation.set(-1.15, 0, 0);
      }
    } else if (pose === 'rub') {
      const r = still ? 0 : Math.sin(t * 16) * 0.15;
      this.armL.rotation.set(-1.3, 0, -0.45 + r);
      this.armR.rotation.set(-1.3, 0, 0.45 - r);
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
      this.mop?.position.set(r * 0.16, -0.2, 0.2);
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
    this.head.position.y = this.body.position.y + 0.32 - droop + (still ? 0 : Math.sin(t * 2.2) * 0.006);
    const blink = !still && (t + this.blinkOffset) % 3.6 < 0.12 ? 0.15 : 1;
    const lids = pose === 'tired' ? 0.45 : 1;
    for (const e of this.eyes) e.scale.y = Math.min(blink, lids);
  }
}

/** Orientación a partir de hacia dónde mira el agente de la lógica 2D (abajo = +z). */
export function yawFor(facing: 'down' | 'up' | 'side', flip: boolean): number {
  if (facing === 'down') return 0;
  if (facing === 'up') return Math.PI;
  return flip ? -Math.PI / 2 : Math.PI / 2;
}
