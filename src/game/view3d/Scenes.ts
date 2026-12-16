// Personajes que dan cuerpo a las decisiones: tú en tu despacho, el auditor que observa, el jefe que baja
// al informar a dirección y la prensa en la puerta. Solo adorno: leen lo conocido y no tocan el motor.

import * as THREE from 'three';
import type { ParsedMap, SimView } from '../../engine';
import { t } from '../../app/i18n';
import type { Layout } from '../logic/layout';
import type { PathCache, Point } from '../logic/pathfinding';
import type { SceneCues } from '../logic/scenes';
import { Chibi, STAFF_SCALE, type CharacterLook, type ChibiPose } from './characters';
import { G, block, disposeTree } from './kit';
import { blob } from './models';
import { PORTRAIT_LOOKS } from './portraits';
import * as P from './props';

/** Tú: enfermería de control de infecciones, de rosa para distinguirte del equipo. */
const YOU: CharacterLook = {
  skin: G.skin,
  hair: G.choc,
  style: 'ponytail',
  top: G.pink,
  pants: G.slate,
  lanyard: G.yel,
  smile: true,
};
const AUDITOR: CharacterLook = {
  skin: G.skinM,
  hair: G.silver,
  style: 'short',
  top: G.slate,
  pants: G.ink,
  glasses: G.ink,
  lanyard: G.yel,
};
/** Casillas por segundo. */
const PACE = 3.2;
const SHOUT_SECONDS = 5;
const STATEMENT_SECONDS = 5;

type Step =
  | { kind: 'walk'; to: Point }
  | { kind: 'stay'; seconds: number; pose: ChibiPose; yaw?: number; say?: string }
  | { kind: 'leave' };

/** Un personaje que encadena pasos: andar, quedarse haciendo algo e irse. */
class Actor {
  x: number;
  z: number;
  gone = false;
  private path: Point[] = [];
  private steps: Step[] = [];
  private timer = 0;
  private bubble: THREE.Sprite | null = null;
  private yaw = 0;

  constructor(
    readonly chibi: Chibi,
    private readonly scene: THREE.Scene,
    private readonly paths: PathCache,
    start: Point,
    private readonly instant: boolean,
  ) {
    this.x = start.x + 0.5;
    this.z = start.y + 0.5;
    chibi.root.scale.setScalar(STAFF_SCALE);
    chibi.root.add(blob(0.62, 0.56));
    scene.add(chibi.root);
  }

  get busy(): boolean {
    return this.steps.length > 0;
  }

  do(...steps: Step[]): void {
    this.steps.push(...steps);
  }

  update(dt: number, time: number): void {
    const step = this.steps[0];
    let pose: ChibiPose = 'stand';
    if (step?.kind === 'walk') {
      if (this.path.length === 0 && this.timer === 0) {
        const from = { x: Math.floor(this.x), y: Math.floor(this.z) };
        this.path = this.paths.get(from, step.to)?.slice(1) ?? [step.to];
        this.timer = 1;
      }
      let budget = this.instant ? Infinity : PACE * dt;
      while (budget > 0 && this.path.length > 0) {
        const p = this.path[0]!;
        const dx = p.x + 0.5 - this.x;
        const dz = p.y + 0.5 - this.z;
        const d = Math.hypot(dx, dz);
        if (d > 0) this.yaw = Math.atan2(dx, dz);
        if (d <= budget) {
          this.x = p.x + 0.5;
          this.z = p.y + 0.5;
          budget -= d;
          this.path.shift();
        } else {
          this.x += (dx / d) * budget;
          this.z += (dz / d) * budget;
          budget = 0;
        }
      }
      pose = 'walk';
      if (this.path.length === 0) this.next();
    } else if (step?.kind === 'stay') {
      pose = step.pose;
      if (step.yaw !== undefined) this.yaw = step.yaw;
      if (step.say && !this.bubble) this.say(step.say);
      this.timer += dt;
      if (this.timer >= step.seconds) this.next();
    } else if (step?.kind === 'leave') {
      this.dispose();
      return;
    }
    this.chibi.root.position.set(this.x, 0, this.z);
    this.chibi.update(pose, time, this.yaw, dt, this.instant);
    if (this.bubble) this.bubble.position.set(this.x, 1.55, this.z);
  }

  private next(): void {
    this.steps.shift();
    this.path = [];
    this.timer = 0;
    this.hush();
  }

  private say(text: string): void {
    this.bubble = speechBubble(text);
    this.scene.add(this.bubble);
  }

  private hush(): void {
    if (!this.bubble) return;
    this.scene.remove(this.bubble);
    this.bubble.material.map?.dispose();
    this.bubble.material.dispose();
    this.bubble = null;
  }

  dispose(): void {
    this.hush();
    this.scene.remove(this.chibi.root);
    disposeTree(this.chibi.root);
    this.gone = true;
  }
}

/** Bocadillo de cómic: en la capa 1, como los símbolos de estado, para que nunca se desenfoque. */
function speechBubble(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const font = '800 40px system-ui, sans-serif';
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 56;
  c.height = 84;
  g.font = font;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(0, 0, c.width, 68, 26);
  g.moveTo(c.width / 2 - 14, 66);
  g.lineTo(c.width / 2, 84);
  g.lineTo(c.width / 2 + 14, 66);
  g.fill();
  g.fillStyle = '#2e2b45';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, 36);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
  s.scale.set((c.width / c.height) * 0.9, 0.9, 1);
  s.renderOrder = 12;
  s.layers.set(1);
  return s;
}

export class Scenes {
  private you: Actor | null = null;
  private auditor: Actor | null = null;
  private boss: Actor | null = null;
  private readonly press: Actor[] = [];
  private readonly desk: THREE.Group | null = null;
  private readonly seat: Point | null = null;
  private round = 0;
  /** Segundos que la prensa sigue en la puerta después de la declaración. */
  private pressLinger = 0;

  constructor(
    private readonly scene: THREE.Scene,
    map: ParsedMap,
    private readonly layout: Layout,
    private readonly paths: PathCache,
    private readonly instant: boolean,
    mission: boolean,
    /** Donde se planta quien viene a hablar: despejado de los paneles. */
    private readonly stage: Point,
  ) {
    const seat = mission ? officeTile(map, layout) : null;
    if (!seat) return;
    this.seat = seat;
    this.desk = new THREE.Group();
    block(this.desk, 0.86, 0.06, 0.4, G.brn, 0, 0.36, 0, 0.02);
    for (const x of [-0.37, 0.37]) block(this.desk, 0.06, 0.33, 0.32, G.choc, x, 0.17, 0, 0.02);
    block(this.desk, 0.26, 0.18, 0.03, G.slate, 0.16, 0.5, 0.05, 0.01);
    block(this.desk, 0.14, 0.015, 0.18, G.wh, -0.2, 0.4, -0.02, 0.004);
    this.desk.position.set(seat.x + 0.5, 0, seat.y + 0.92);
    const chair = P.officeChair(G.pink);
    chair.position.set(seat.x + 0.5, 0, seat.y + 0.32);
    chair.rotation.y = Math.PI;
    const sign = speechBubble(t('ui.scenes.office'));
    sign.position.set(seat.x + 0.5, 1.3, seat.y + 0.5);
    scene.add(this.desk, chair, sign);
    const chibi = new Chibi('nurse', 4, YOU);
    this.you = new Actor(chibi, scene, paths, seat, instant);
    this.sit();
  }

  /** Sentado a la mesa, mirando a la pantalla. */
  private sit(): void {
    this.you?.do({ kind: 'stay', seconds: Infinity, pose: 'write', yaw: 0 });
  }

  update(v: SimView, cues: SceneCues | null, journalist: boolean, dt: number, time: number): void {
    const door = this.layout.entrance;
    if (cues?.boss) this.callBoss(cues.boss);
    this.updateAuditor(v.levers.audit.active);

    const statement = cues?.press === true && this.you !== null && this.seat !== null;
    if ((journalist || statement) && this.press.length === 0) this.openDoorToPress();
    if (statement) {
      this.pressLinger = STATEMENT_SECONDS * 3;
      const front = { x: door.x, y: door.y };
      // Se levanta, sale a la puerta, informa y vuelve a la mesa.
      this.you!.dispose();
      const chibi = new Chibi('nurse', 4, YOU);
      this.you = new Actor(chibi, this.scene, this.paths, this.seat!, this.instant);
      this.you.do(
        { kind: 'walk', to: front },
        { kind: 'stay', seconds: STATEMENT_SECONDS, pose: 'talk', yaw: 0, say: t('ui.scenes.statement') },
        { kind: 'walk', to: this.seat! },
      );
      this.sit();
    }
    this.pressLinger = Math.max(0, this.pressLinger - dt);
    if (!journalist && this.pressLinger === 0 && this.press.length > 0) {
      for (const p of this.press) p.dispose();
      this.press.length = 0;
    }

    for (const a of [this.you, this.auditor, this.boss, ...this.press]) if (a && !a.gone) a.update(dt, time);
    if (this.boss?.gone) this.boss = null;
  }

  private callBoss(mood: 'alarmed' | 'annoyed'): void {
    if (this.boss) return;
    const door = this.layout.entrance;
    const spot = this.layout.walkable[this.stage.y]?.[this.stage.x]
      ? this.stage
      : (this.layout.idleSpots.at(-1) ?? door);
    const chibi = new Chibi('doctor', 2, { ...PORTRAIT_LOOKS.director!, pants: G.slate, shoes: G.ink });
    this.boss = new Actor(chibi, this.scene, this.paths, door, this.instant);
    this.boss.do(
      { kind: 'walk', to: spot },
      { kind: 'stay', seconds: SHOUT_SECONDS, pose: 'talk', yaw: 0, say: t(`ui.scenes.boss.${mood}`) },
      { kind: 'walk', to: door },
      { kind: 'leave' },
    );
  }

  /** Mientras dura la auditoría, el auditor va de cama en cama tomando notas. */
  private updateAuditor(active: boolean): void {
    if (!active) {
      this.auditor?.dispose();
      this.auditor = null;
      return;
    }
    if (!this.auditor) {
      const chibi = new Chibi('doctor', 5, AUDITOR);
      block(chibi.root, 0.16, 0.22, 0.03, G.brn, 0.2, 0.32, 0.17, 0.01);
      block(chibi.root, 0.12, 0.17, 0.01, G.wh, 0.2, 0.31, 0.19, 0.003);
      this.auditor = new Actor(chibi, this.scene, this.paths, this.layout.entrance, this.instant);
    }
    const beds = this.layout.beds;
    if (this.auditor.busy || beds.length === 0) return;
    const bed = beds[(this.round++ * 5) % beds.length]!;
    this.auditor.do({ kind: 'walk', to: bed.side }, { kind: 'stay', seconds: 3, pose: 'write' });
  }

  private openDoorToPress(): void {
    const door = this.layout.entrance;
    const spots = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [-2, 0],
      [2, 0],
      [-1, -1],
      [1, -1],
    ]
      .map(([dx, dy]) => ({ x: door.x + dx!, y: door.y + dy! }))
      .filter((p) => this.layout.walkable[p.y]?.[p.x])
      .slice(0, 3);
    spots.forEach((spot, i) => {
      const chibi = new Chibi('doctor', i + 6, {
        ...PORTRAIT_LOOKS.journalist!,
        coat: false,
        microphone: true,
      });
      const a = new Actor(chibi, this.scene, this.paths, spot, this.instant);
      a.do({
        kind: 'stay',
        seconds: Infinity,
        pose: 'talk',
        yaw: Math.atan2(door.x - spot.x, door.y - spot.y),
      });
      this.press.push(a);
    });
  }

  dispose(): void {
    for (const a of [this.you, this.auditor, this.boss, ...this.press]) a?.dispose();
  }
}

/** Tu sitio: una baldosa libre de un almacén, con hueco para la mesa. */
function officeTile(map: ParsedMap, layout: Layout): Point | null {
  const rooms = map.rooms.filter((r) => r.kind === 'support').sort((a, b) => b.rect.w - a.rect.w);
  for (const r of rooms) {
    const { x, y, w, h } = r.rect;
    for (let ty = y + h - 2; ty >= y; ty--)
      for (let tx = x + w - 2; tx >= x; tx--)
        if (layout.walkable[ty]?.[tx] && layout.walkable[ty + 1]?.[tx]) return { x: tx, y: ty };
  }
  return null;
}
