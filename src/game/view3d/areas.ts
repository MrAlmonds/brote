// Mobiliario y gente de las zonas comunes. Es puro ambiente: no depende del estado de la partida.

import * as THREE from 'three';
import { areaSplit } from '../../scenarios/common-areas';
import type { Layout } from '../logic/layout';
import { PathCache, type Point } from '../logic/pathfinding';
import { Chibi, STAFF_SCALE } from './characters';
import { G, bake, bakeGlow, block, cyl, type Grad } from './kit';
import { blob, plant } from './models';
import * as P from './props';

/** Baldosas ocupadas por muebles: la gente no las pisa. */
export interface AreaSet {
  group: THREE.Group;
  blocked: Point[];
}

export function dressArea(level: number, width: number): AreaSet {
  const group = new THREE.Group();
  const blocked: Point[] = [];
  const { a, b } = areaSplit(width);
  const take = (x: number, z: number, w = 0.5, d = 0.5) => {
    for (let tx = Math.floor(x - w / 2); tx <= Math.floor(x + w / 2); tx++)
      for (let ty = Math.floor(z - d / 2); ty <= Math.floor(z + d / 2); ty++) blocked.push({ x: tx, y: ty });
  };
  const put = (o: THREE.Object3D, x: number, z: number, ry = 0, w = 0.5, d = 0.5) => {
    o.position.set(x, 0, z);
    o.rotation.y = ry;
    group.add(o);
    take(x, z, w, d);
  };
  const table = (x: number, z: number, c: Grad) => {
    cyl(group, 0.36, 0.36, 0.05, G.wh, x, 0.36, z, { sides: 14 });
    cyl(group, 0.05, 0.08, 0.34, G.steel, x, 0.17, z);
    take(x, z);
    for (const s of [-1, 1]) {
      block(group, 0.3, 0.08, 0.3, c, x + s * 0.6, 0.21, z, 0.04);
      block(group, 0.07, 0.3, 0.3, c, x + s * 0.76, 0.36, z, 0.03);
    }
  };
  const seats = (x: number, z: number, n: number, ry: number) => {
    for (let i = 0; i < n; i++) put(P.officeChair(i % 2 ? G.ora : G.blu), x + i * 0.55, z, ry, 0.3, 0.3);
  };
  /** Mesa de trabajo con microscopio, muestras y pantalla. */
  const bench = (x: number, z: number, k: number) => {
    block(group, 2.2, 0.06, 0.7, G.wh, x, 0.42, z, 0.02);
    block(group, 2.1, 0.38, 0.6, G.lavD, x, 0.2, z, 0.03);
    block(group, 0.18, 0.04, 0.24, G.ink, x - 0.7, 0.47, z, 0.01);
    block(group, 0.06, 0.26, 0.06, G.slate, x - 0.7, 0.6, z - 0.08, 0.015);
    cyl(group, 0.04, 0.04, 0.2, G.ink, x - 0.7, 0.72, z, { rx: -0.6 });
    for (let i = 0; i < 6; i++)
      cyl(group, 0.03, 0.03, 0.14, [G.red, G.yel, G.grn][(i + k) % 3]!, x - 0.2 + i * 0.09, 0.52, z);
    block(group, 0.4, 0.28, 0.05, G.slate, x + 0.7, 0.65, z - 0.15, 0.015);
    block(group, 0.34, 0.22, 0.02, G.sky, x + 0.7, 0.65, z - 0.115, 0.005);
    take(x, z, 2.2, 0.7);
  };
  /** Camilla de box de Urgencias. */
  const stretcher = (x: number, z: number) => {
    block(group, 0.62, 0.12, 1.35, G.steel, x, 0.26, z, 0.03);
    block(group, 0.56, 0.08, 1.28, G.wh, x, 0.36, z, 0.04);
    block(group, 0.4, 0.09, 0.3, G.sky, x, 0.43, z - 0.45, 0.04);
    for (const dx of [-0.25, 0.25])
      for (const dz of [-0.55, 0.55]) block(group, 0.06, 0.2, 0.06, G.ink, x + dx, 0.1, z + dz, 0.015);
    take(x, z, 0.6, 1.3);
  };
  const counter = (x0: number, x1: number, y: number) => take((x0 + x1) / 2, y + 0.5, x1 - x0 - 0.2, 0.6);

  if (level === 0) {
    // Cafetería.
    counter(2, 7, 2);
    for (let x = 2.6; x < a - 1; x += 2.4) {
      table(x, 9.3, G.grn);
      table(x + 1.1, 10.9, G.ora);
    }
    for (let x = 8.6; x < a - 1; x += 2.4) table(x, 2.6, G.blu);
    // Vestíbulo: recepción, sala de espera y plantas.
    const mid = Math.round((a + b) / 2);
    counter(mid - 2, mid + 2, 3);
    for (const z of [8.9, 10.2]) {
      seats(a + 1.7, z, 4, Math.PI);
      seats(b - 3.4, z, 4, Math.PI);
    }
    for (const x of [a + 1.5, b - 0.5]) {
      plant(group, x, 1.6, 1);
      plant(group, x, 11.4, 0);
    }
    // Urgencias: boxes con camilla, gotero y cortina, y el carro de paradas.
    for (let x = b + 2; x < width - 2.5; x += 3) {
      stretcher(x, 2.3);
      put(P.ivStand(), x + 0.6, 1.7);
      block(group, 0.05, 0.8, 1.8, G.grn, x + 1.5, 0.5, 2.3, 0.02);
      take(x + 1.5, 2.3, 0.1, 1.8);
      stretcher(x, 10.4);
    }
    put(P.crashCart(), b + 1.4, 8.6);
    put(P.wasteBin(G.yel), width - 2.4, 4.4);
  } else {
    const half = Math.round(width / 2);
    // Laboratorio de microbiología.
    for (let x = 2.8, i = 0; x < half - 2; x += 3.3, i++) {
      bench(x, 2.2, i);
      bench(x, 10.4, i + 1);
      put(P.officeChair(G.slate), x, 3.1, Math.PI, 0.3, 0.3);
      put(P.officeChair(G.slate), x, 9.5, 0, 0.3, 0.3);
    }
    put(P.biohazardBin(), half - 1.4, 1.6);
    put(P.biohazardBin(), 1.6, 11.4);
    // Farmacia: estanterías y palés.
    counter(half + 3, half + 8, 3);
    for (let x = half + 2.5, i = 0; x < width - 3; x += 1.6, i++) put(P.shelfUnit(i), x, 9, 0, 0.9, 0.4);
    for (let x = half + 10.5, i = 1; x < width - 3; x += 1.6, i++) put(P.shelfUnit(i), x, 3, 0, 0.9, 0.4);
    put(P.pallet(), width - 2.6, 4.4);
    put(P.pallet(), half + 1.8, 2);
  }
  bake(group);
  bakeGlow(group);
  return { group, blocked };
}

const ROLES = ['nurse', 'doctor', 'aux'] as const;
const SPEED = 1.1;

interface Walker {
  chibi: Chibi;
  at: Point;
  path: Point[];
  t: number;
  wait: number;
}

/** Gente que va y viene por la zona. Es decorado: el azar no toca el motor. */
export class AreaCrowd {
  readonly group = new THREE.Group();
  private readonly walkers: Walker[] = [];
  private readonly paths: PathCache;
  private readonly spots: Point[] = [];

  constructor(layout: Layout, blocked: readonly Point[], count: number) {
    const walkable = layout.walkable.map((row) => [...row]);
    for (const p of blocked) if (walkable[p.y]?.[p.x]) walkable[p.y]![p.x] = false;
    this.paths = new PathCache(walkable);
    walkable.forEach((row, y) => row.forEach((ok, x) => ok && this.spots.push({ x, y })));
    for (let i = 0; i < count && this.spots.length > 0; i++) {
      const chibi = new Chibi(ROLES[i % ROLES.length]!, i);
      chibi.root.scale.setScalar(STAFF_SCALE);
      chibi.root.add(blob(0.5, 0.4));
      const at = this.spot();
      chibi.root.position.set(at.x + 0.5, 0, at.y + 0.5);
      this.group.add(chibi.root);
      this.walkers.push({ chibi, at, path: [], t: 0, wait: Math.random() * 4 });
    }
  }

  update(dt: number, time: number, still: boolean): void {
    for (const w of this.walkers) {
      let yaw = w.chibi.root.rotation.y;
      let walking = false;
      if (!still && dt > 0) {
        if (w.path.length === 0 && (w.wait -= dt) <= 0) {
          w.path = this.paths.get(w.at, this.spot())?.slice(1) ?? [];
          w.wait = 2 + Math.random() * 6;
        }
        const next = w.path[0];
        if (next) {
          walking = true;
          w.t = Math.min(1, w.t + dt * SPEED);
          yaw = Math.atan2(next.x - w.at.x, next.y - w.at.y);
          w.chibi.root.position.set(
            w.at.x + (next.x - w.at.x) * w.t + 0.5,
            0,
            w.at.y + (next.y - w.at.y) * w.t + 0.5,
          );
          if (w.t >= 1) {
            w.at = next;
            w.path.shift();
            w.t = 0;
          }
        }
      }
      w.chibi.update(walking ? 'walk' : 'stand', time, yaw, dt, still || dt === 0);
    }
  }

  private spot(): Point {
    return this.spots[Math.floor(Math.random() * this.spots.length)]!;
  }
}
