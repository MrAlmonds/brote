// Personajes chibi originales: cabeza cúbica grande (≈60 % de la altura), ojos rectangulares,
// cuerpo y extremidades en bloques biselados. Alto total ≈ 0,72 (una baldosa mide 1).

import * as THREE from 'three';
import type { StaffRole } from '../../engine';
import { G, block, type Grad } from './kit';

export type ChibiPose = 'walk' | 'stand' | 'rub' | 'care';

interface Look {
  top: Grad;
  pants: Grad;
  shoes: Grad;
  coat?: boolean;
  cap?: Grad;
}

const ROLE_LOOK: Record<StaffRole, Look> = {
  nurse: { top: G.grn, pants: G.grn, shoes: G.wh, cap: G.grn },
  aux: { top: G.pur, pants: G.pur, shoes: G.wh },
  doctor: { top: G.wh, pants: G.blu, shoes: G.ink, coat: true },
  cleaner: { top: G.yel, pants: G.slate, shoes: G.ink, cap: G.yel },
};

const SKINS: readonly Grad[] = [G.skin, G.skinD, G.skinL];
const HAIRS: readonly Grad[] = [G.brn, G.ink, G.yel];

/** Peinados: bloques [w, h, d, x, y, z] relativos al centro de la cabeza. */
const STYLES: readonly (readonly [number, number, number, number, number, number])[][] = [
  // Moño
  [
    [0.47, 0.12, 0.43, 0, 0.2, -0.01],
    [0.47, 0.3, 0.1, 0, 0.03, -0.18],
    [0.17, 0.16, 0.15, 0, 0.17, -0.25],
  ],
  // Corto con patillas
  [
    [0.47, 0.13, 0.43, 0, 0.19, -0.01],
    [0.47, 0.26, 0.1, 0, 0.05, -0.18],
    [0.06, 0.18, 0.33, -0.215, 0.08, -0.04],
    [0.06, 0.18, 0.33, 0.215, 0.08, -0.04],
  ],
  // Media melena
  [
    [0.47, 0.12, 0.43, 0, 0.2, -0.01],
    [0.47, 0.36, 0.1, 0, -0.02, -0.18],
    [0.06, 0.3, 0.3, -0.215, 0.02, -0.04],
    [0.06, 0.3, 0.3, 0.215, 0.02, -0.04],
  ],
];

export class Chibi {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly eyes: THREE.Mesh[] = [];
  private readonly gownParts: THREE.Object3D[] = [];
  private readonly bareHands: THREE.Object3D[] = [];
  private readonly blinkOffset: number;
  private yaw = 0;

  constructor(role: StaffRole, variant: number) {
    const look = ROLE_LOOK[role];
    const skin = SKINS[variant % SKINS.length]!;
    const hair = HAIRS[(variant + (role === 'doctor' ? 1 : 0)) % HAIRS.length]!;
    this.blinkOffset = variant * 1.37 + role.length * 0.71;

    for (const [leg, x] of [
      [this.legL, -0.08],
      [this.legR, 0.08],
    ] as const) {
      leg.position.set(x, 0.18, 0);
      this.root.add(leg);
      block(leg, 0.12, 0.15, 0.13, look.pants, 0, -0.075, 0, 0.035);
      block(leg, 0.13, 0.06, 0.17, look.shoes, 0, -0.155, 0.015, 0.025);
    }
    this.body.position.y = 0.18;
    this.root.add(this.body);
    block(this.body, 0.3, 0.2, 0.21, look.top, 0, 0.1, 0, 0.06);
    if (look.coat) {
      block(this.body, 0.05, 0.16, 0.02, G.blu, 0, 0.11, 0.108, 0.01, { shadow: false });
      block(this.body, 0.31, 0.05, 0.22, G.wh, 0, 0.015, 0, 0.02, { shadow: false });
    } else block(this.body, 0.055, 0.065, 0.02, G.wh, -0.08, 0.13, 0.108, 0.01, { shadow: false });
    // Bata amarilla de precauciones de contacto (se enseña solo al atender a un paciente con precauciones).
    const gown = block(this.body, 0.32, 0.22, 0.04, G.yel, 0, 0.09, 0.1, 0.02, { shadow: false });
    this.gownParts.push(gown);

    for (const [arm, x] of [
      [this.armL, -0.185],
      [this.armR, 0.185],
    ] as const) {
      arm.position.set(x, 0.17, 0);
      this.body.add(arm);
      block(arm, 0.08, 0.13, 0.09, look.top, 0, -0.05, 0, 0.03);
      this.bareHands.push(block(arm, 0.09, 0.075, 0.09, skin, 0, -0.14, 0, 0.03));
      this.gownParts.push(block(arm, 0.095, 0.08, 0.095, G.blu, 0, -0.14, 0, 0.03));
    }

    this.head.position.y = 0.5;
    this.root.add(this.head);
    block(this.head, 0.45, 0.42, 0.41, skin, 0, 0, 0, 0.09);
    for (const [w, h, d, x, y, z] of STYLES[variant % STYLES.length]!)
      block(this.head, w, h, d, hair, x, y, z, 0.045);
    if (look.cap) block(this.head, 0.48, 0.1, 0.44, look.cap, 0, 0.23, -0.01, 0.04);
    for (const x of [-0.09, 0.09])
      this.eyes.push(block(this.head, 0.05, 0.085, 0.01, G.ink, x, -0.02, 0.207, 0.01, { shadow: false }));
    if (role === 'doctor')
      for (const x of [-0.09, 0.09]) {
        block(this.head, 0.13, 0.02, 0.015, G.ink, x, 0.035, 0.213, 0.005, { shadow: false });
        block(this.head, 0.13, 0.02, 0.015, G.ink, x, -0.075, 0.213, 0.005, { shadow: false });
      }
    this.setGown(false);
  }

  setGown(on: boolean): void {
    for (const p of this.gownParts) p.visible = on;
    for (const p of this.bareHands) p.visible = !on;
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
    if (pose === 'walk') {
      this.legL.rotation.x = swing * 0.6;
      this.legR.rotation.x = -swing * 0.6;
      this.armL.rotation.x = -swing * 0.55;
      this.armR.rotation.x = swing * 0.55;
      this.body.position.y = 0.18 + (still ? 0 : Math.abs(Math.cos(t * 12)) * 0.02);
    } else if (pose === 'rub') {
      const r = still ? 0 : Math.sin(t * 16) * 0.15;
      this.armL.rotation.set(-1.3, 0, -0.45 + r);
      this.armR.rotation.set(-1.3, 0, 0.45 - r);
    } else if (pose === 'care') {
      const r = still ? 0 : Math.sin(t * 5) * 0.12;
      this.body.rotation.x = 0.12;
      this.armL.rotation.set(-1.0 + r, 0, -0.15);
      this.armR.rotation.set(-1.0 - r, 0, 0.15);
    }
    this.head.position.y = this.body.position.y + 0.32 + (still ? 0 : Math.sin(t * 2.2) * 0.006);
    const blink = !still && (t + this.blinkOffset) % 3.6 < 0.12 ? 0.15 : 1;
    for (const e of this.eyes) e.scale.y = blink;
  }
}

/** Orientación a partir de hacia dónde mira el agente de la lógica 2D (abajo = +z). */
export function yawFor(facing: 'down' | 'up' | 'side', flip: boolean): number {
  if (facing === 'down') return 0;
  if (facing === 'up') return Math.PI;
  return flip ? -Math.PI / 2 : Math.PI / 2;
}
