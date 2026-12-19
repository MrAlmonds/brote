import { face as buildHead, form, oval, limb, torso } from './anatomy';
export { buildHead };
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

export const STAFF_SCALE = 1.37;
export const HEAD_SCALE = 0.84;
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
const HAIRS: readonly Grad[] = [G.choc, G.ink, G.brn, G.ginger, ['#ab8c58', '#735233'], G.silver, G.slate];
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
export interface Head {
  group: THREE.Group;
  eyes: THREE.Object3D[];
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
const HEAD_TILT = -0.165;
/** Altura de las piernas y del arranque del torso. */
const BODY_Y = 0.226;
/** Del arranque del torso al centro de la cabeza. */
const HEAD_OFF = 0.356;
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

  private knees = [new THREE.Group(), new THREE.Group()];
  private elbows = [new THREE.Group(), new THREE.Group()];
  constructor(role: StaffRole, variant: number, look: CharacterLook = staffLook(role, variant)) {
    const build = look.build ?? 1;
    this.blinkOffset = variant * 1.37 + role.length * 0.71;
    this.body.position.y = BODY_Y;
    this.body.scale.set(build * 1.22, 0.86, build * 1.21);
    this.root.add(this.body);
    torso(this.body, look);
    bake(this.body, new Set(), true);
    this.body.add(this.gown);
    form(
      this.gown,
      G.yel,
      [
        [-0.124, 0.12, 0.085],
        [0.06, 0.094, 0.084],
        [0.204, 0.104, 0.082],
        [0.246, 0.061, 0.059],
      ],
      16,
      0.023,
    );
    form(this.gown, G.yelD, [
      [0.068, 0.097, 0.088],
      [0.082, 0.098, 0.087],
    ]);
    bake(this.gown);
    for (const [i, s] of [-1, 1].entries()) {
      const leg = i ? this.legR : this.legL,
        arm = i ? this.armR : this.armL;
      leg.scale.set(1.18, BODY_Y / 0.398, 1.19);
      leg.position.set(s * 0.052 * build, BODY_Y, 0);
      this.root.add(leg);
      arm.position.set(s * 0.092, 0.202, 0);
      this.body.add(arm);
      limb(leg, this.knees[i]!, true, look, s);
      limb(arm, this.elbows[i]!, false, look, s);
      const glove = new THREE.Group();
      oval(glove, G.mask, 0, -0.143, 0, 0.019, 0.037, 0.026);
      form(glove, G.yel, [
        [-0.117, 0.02, 0.021],
        [-0.045, 0.028, 0.03],
        [0.004, 0.028, 0.03],
      ]);
      bake(glove);
      this.elbows[i]!.add(glove);
      this.gloves.push(glove);
      const sleeve = new THREE.Group();
      form(sleeve, G.yel, [
        [-0.146, 0.028, 0.03],
        [-0.08, 0.038, 0.041],
        [0.005, 0.041, 0.046],
        [0.025, 0.032, 0.039],
      ]);
      arm.add(sleeve);
      this.gloves.push(sleeve);
    }
    if (look.mop) {
      this.mop = new THREE.Group();
      this.mop.position.set(0.142, -0.4, 0.19);
      this.root.add(this.mop);
      block(this.mop, 0.012, 0.68, 0.012, G.brn, 0, 0.34, 0, 0.01);
      block(this.mop, 0.19, 0.032, 0.1, G.sky, 0, 0.018, 0.02, 0.03);
      bake(this.mop, new Set(), false);
    }
    if (look.microphone) {
      const mic = new THREE.Group();
      this.elbows[1]!.add(mic);
      block(mic, 0.04, 0.12, 0.04, G.ink, 0, -0.14, 0.03, 0.012, { rx: 1.2 });
      block(mic, 0.075, 0.075, 0.075, G.steel, 0, -0.16, 0.098, 0.03);
      bake(mic);
    }

    const head = buildHead(look, HEAD_SCALE);
    this.head = head.group;
    this.eyes = head.eyes;
    bake(this.head, new Set(head.eyes));
    for (const e of head.eyes) bake(e as THREE.Group);
    this.mask = new THREE.Group();
    oval(this.mask, G.mask, 0, -0.024, 0.033, 0.039, 0.025, 0.025);
    for (const y of [-0.015, -0.023, -0.031]) block(this.mask, 0.046, 0.0015, 0.002, G.wh, 0, y, 0.057, 0);
    bake(this.mask);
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

    const swing = still ? 0 : Math.sin(t * 8.6);
    this.legL.rotation.x = 0;
    this.legR.rotation.x = 0;
    this.armL.rotation.set(0, 0, 0);
    this.armR.rotation.set(0, 0, 0);
    this.body.rotation.x = 0;
    this.body.position.y = BODY_Y;
    this.head.rotation.set(HEAD_TILT, 0, 0);
    this.body.rotation.z = 0;
    this.mop?.position.set(0.143, 0, 0.063);
    this.mop?.rotation.set(0, 0, 0);
    let droop = 0;
    if (pose === 'walk' || pose === 'push') {
      this.legL.rotation.x = swing * 0.39;
      this.legR.rotation.x = -swing * 0.39;
      this.armL.rotation.x = -swing * 0.29;
      this.armR.rotation.x = swing * 0.29;
      this.body.position.y = BODY_Y + (still ? 0 : Math.abs(Math.cos(t * 8.6)) * 0.009);
      this.head.rotation.z = still ? 0 : swing * 0.035;
      if (pose === 'push') {
        this.body.rotation.x = 0.18;
        this.armL.rotation.set(-1.48, 0, 0);
        this.armR.rotation.set(-1.48, 0, 0);
      }
    } else if (pose === 'rub') {
      this.rub(t, still, progress);
    } else if (pose === 'care') {
      const r = still ? 0 : Math.sin(t * 5) * 0.12;
      this.body.rotation.x = 0.24 + r * 0.36;
      this.head.rotation.x = 0.16 + r;
      this.armL.rotation.set(-1.0 + r, 0, -0.15);
      this.armR.rotation.set(-1.0 - r, 0, 0.15);
    } else if (pose === 'dress') {
      const r = still ? 0 : Math.sin(t * 11) * 0.35;
      const lift = Math.sin(Math.PI * (progress ?? 0.5));
      this.armL.rotation.set(-0.75 - lift + r, 0, 0.32);
      this.armR.rotation.set(-0.75 - lift - r, 0, -0.32);
      this.head.rotation.x = 0.1;
    } else if (pose === 'mop') {
      const r = still ? 0 : Math.sin(t * 5.5);
      this.body.rotation.x = 0.16;
      this.body.rotation.z = r * 0.05;
      this.head.rotation.x = 0.05;
      this.armL.rotation.set(-0.95, 0, 0.35 + r * 0.2);
      this.armR.rotation.set(-0.95, 0, -0.35 + r * 0.2);
      this.mop?.position.set(-r * 0.13, 0, 0.422);
      this.mop?.rotation.set(-0.31, 0, -r * 0.34);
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
      this.body.rotation.x = 0.18;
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
    const walking = pose === 'walk' || pose === 'push';
    const breath = still ? 0 : Math.sin(t * 2.35 + this.blinkOffset);
    for (const [i, arm] of [this.armL, this.armR].entries()) {
      const side = i ? 1 : -1;
      this.knees[i]!.rotation.x =
        walking && !still ? 0.045 + 0.57 * Math.max(0, side * Math.cos(t * 8.6)) : 0.028;
      const elbow = this.elbows[i]!;
      elbow.rotation.x =
        pose === 'rub'
          ? -1.28
          : pose === 'write'
            ? -0.99
            : pose === 'care'
              ? -0.68
              : pose === 'talk'
                ? -0.94
                : pose === 'push'
                  ? -0.36
                  : walking
                    ? -0.29 + side * swing * 0.14
                    : -0.19 + breath * 0.033;
      arm.rotation.z += side * 0.087;
      if (pose === 'rub') {
        arm.rotation.x += 0.7;
        arm.rotation.z = arm.rotation.z * 0.52 - side * 0.045;
        elbow.rotation.y = -side * 0.42;
      } else elbow.rotation.y = 0;
      if (pose === 'stand') arm.rotation.x += breath * 0.026;
    }
    this.body.rotation.y = walking ? 0.066 * swing : 0;
    this.head.position.z = Math.sin(this.body.rotation.x) * HEAD_OFF + 0.004;
    this.head.position.x = -Math.sin(this.body.rotation.z) * HEAD_OFF;
    if (pose === 'stand' && !still) this.head.rotation.y = 0.17 * Math.sin(0.82 * t + this.blinkOffset);
    this.head.position.y =
      this.body.position.y + HEAD_OFF * Math.cos(this.body.rotation.x) - droop + (still ? 0 : breath * 0.002);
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
