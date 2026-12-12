// Traslado de un paciente en camilla por el camino real de la planta (logic/transfers.ts decide cuál).

import type * as THREE from 'three';
import type { BedId } from '../../engine';
import type { Point } from '../logic/pathfinding';
import type { Chibi } from './characters';

/** Baldosas por segundo: deprisa, para que la camilla no llegue muchas horas de juego tarde. */
const SPEED = 8;
/** Separación entre la camilla y quien la empuja. */
const GAP = 0.8;

export class Transport {
  done = false;
  private walked = 0;
  private yaw: number;

  constructor(
    private readonly path: readonly Point[],
    readonly porter: Chibi,
    readonly gurney: THREE.Group,
    /** Cama a la que va (null = sale de la unidad). */
    readonly bedId: BedId | null,
  ) {
    this.yaw = this.heading(0);
    this.place(0, 0, 1);
  }

  update(dt: number, realDt: number, time: number): void {
    this.walked += SPEED * dt;
    if (this.walked >= this.path.length - 1) this.done = true;
    this.place(time, dt > 0 ? realDt : 0, 1 - Math.exp(-realDt * 12));
  }

  private at(d: number): Point {
    const k = Math.min(Math.max(0, d), this.path.length - 1);
    const i = Math.min(Math.floor(k), this.path.length - 2);
    const [a, b] = [this.path[i]!, this.path[i + 1]!];
    return { x: a.x + (b.x - a.x) * (k - i), y: a.y + (b.y - a.y) * (k - i) };
  }

  private heading(d: number): number {
    const i = Math.min(Math.floor(Math.max(0, d)), this.path.length - 2);
    const [a, b] = [this.path[i]!, this.path[i + 1]!];
    return Math.atan2(b.x - a.x, b.y - a.y);
  }

  private place(time: number, dt: number, k: number): void {
    const p = this.at(this.walked);
    const turn = this.heading(this.walked) - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
    const [x, z] = [p.x + 0.5, p.y + 0.5];
    this.gurney.position.set(x, 0, z);
    this.gurney.rotation.y = this.yaw;
    this.porter.root.position.set(x - Math.sin(this.yaw) * GAP, 0, z - Math.cos(this.yaw) * GAP);
    this.porter.update('push', time, this.yaw, dt, dt === 0);
  }
}
