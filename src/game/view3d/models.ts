// Modelos de la planta y de las camas, construidos con piezas del kit. Una baldosa mide 1 × 1;
// la baldosa (x, y) del plano ocupa [x, x+1] × [y, y+1] en el suelo (eje z = filas del plano).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ParsedMap, TileKind } from '../../engine';
import type { BedLayout, Layout } from '../logic/layout';
import { G, MAT, block, box, paint, tube, type Grad } from './kit';

export const WALL_H = 0.62;
/** Muros recortados (los que taparían la vista desde la cámara): altura de zócalo. */
export const LOW_H = 0.24;
const WALL_T = 0.3;

// ── Plano estático ──────────────────────────────────────────────────────────

type Piece = { geo: THREE.BufferGeometry; x: number; y: number; z: number };

function merged(pieces: Piece[], material: THREE.Material = MAT): THREE.Mesh {
  const geos = pieces.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    g.translate(p.x, p.y, p.z);
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos, false) ?? new THREE.BufferGeometry(), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const FLOOR: Record<string, readonly [string, string]> = {
  single: ['#c9c6e0', '#bfbcd7'],
  bay: ['#c9c6e0', '#bfbcd7'],
  corridor: ['#d8d6ea', '#cfcde3'],
  support: ['#c3cae6', '#b9c0de'],
  none: ['#b8b5d0', '#b8b5d0'],
};

/** Dirección hacia la pared vecina (para colgar lavabos y dispensadores). */
function wallSide(
  isWall: (x: number, y: number) => boolean,
  x: number,
  y: number,
): { dx: number; dz: number } | null {
  for (const [dx, dz] of [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ] as const)
    if (isWall(x + dx, y + dz)) return { dx, dz };
  return null;
}

export function buildStatic(map: ParsedMap, layout: Layout): THREE.Group {
  const g = new THREE.Group();
  const W = map.width;
  const H = map.height;
  const at = (x: number, y: number): TileKind | undefined => map.tiles[y]?.[x];
  const kindOf = new Map(map.rooms.map((r) => [r.id, r.kind as string]));

  // Zócalo del diorama.
  block(g, W + 0.5, 0.22, H + 0.5, G.lavD, W / 2, -0.12, H / 2, 0.08);

  // Suelo: una losa por baldosa, en ajedrez suave, fundidas en una sola malla.
  const floor: Piece[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const room = layout.roomAt[y]![x];
      const kind = at(x, y) === 'wall' ? 'none' : room ? (kindOf.get(room) ?? 'corridor') : 'corridor';
      const pair = FLOOR[kind] ?? FLOOR.corridor!;
      floor.push({
        geo: paint(new THREE.BoxGeometry(1, 0.04, 1), pair[(x + y) % 2]!),
        x: x + 0.5,
        y: -0.02,
        z: y + 0.5,
      });
    }
  const floorMesh = merged(floor);
  floorMesh.castShadow = false;
  g.add(floorMesh);

  // Tabiques finos: tramos horizontales y luego verticales (que se alargan medio tile hasta tocar).
  const isWall = (x: number, y: number) => at(x, y) === 'wall';
  const covered = map.tiles.map((row) => row.map(() => false));
  const walls: Piece[] = [];
  const caps: Piece[] = [];
  const CAP: Grad = ['#e4e2f4', '#cfcce6'];
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (!isWall(x, y)) {
        x++;
        continue;
      }
      let e = x;
      while (e + 1 < W && isWall(e + 1, y)) e++;
      if (e > x) {
        for (let k = x; k <= e; k++) covered[y]![k] = true;
        const len = e - x + 1 - (x === 0 ? 0 : 0.5 - WALL_T / 2) - (e === W - 1 ? 0 : 0.5 - WALL_T / 2);
        const x0 = x === 0 ? 0 : x + 0.5 - WALL_T / 2;
        const h = y === 0 ? WALL_H : LOW_H;
        walls.push({ geo: paint(box(len, h, WALL_T, 0.03), G.lav), x: x0 + len / 2, y: h / 2, z: y + 0.5 });
        caps.push({
          geo: paint(box(len + 0.04, 0.05, WALL_T + 0.05, 0.02), CAP),
          x: x0 + len / 2,
          y: h,
          z: y + 0.5,
        });
      }
      x = e + 1;
    }
  }
  for (let x = 0; x < W; x++) {
    let y = 0;
    while (y < H) {
      if (!isWall(x, y) || covered[y]![x]) {
        y++;
        continue;
      }
      let e = y;
      while (e + 1 < H && isWall(x, e + 1) && !covered[e + 1]![x]) e++;
      // Se alarga hasta el eje del muro vecino para que no queden rendijas en las esquinas.
      const top = isWall(x, y - 1) ? y - 0.5 + WALL_T / 2 : y + 0.5 - WALL_T / 2;
      const bottom = isWall(x, e + 1) ? e + 1.5 - WALL_T / 2 : e + 0.5 + WALL_T / 2;
      const len = bottom - top;
      const h = x === W - 1 ? LOW_H : WALL_H;
      walls.push({ geo: paint(box(WALL_T, h, len, 0.03), G.lav), x: x + 0.5, y: h / 2, z: top + len / 2 });
      caps.push({
        geo: paint(box(WALL_T + 0.05, 0.05, len + 0.04, 0.02), CAP),
        x: x + 0.5,
        y: h,
        z: top + len / 2,
      });
      y = e + 1;
    }
  }
  g.add(merged(walls));
  g.add(merged(caps));
  const tall = (xx: number, yy: number) => isWall(xx, yy) && (covered[yy]![xx] ? yy === 0 : xx !== W - 1);

  // Mobiliario fijo por baldosa.
  const nurseRuns: { x0: number; x1: number; y: number }[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = at(x, y);
      const cx = x + 0.5;
      const cz = y + 0.5;
      if (k === 'door') door(g, map, x, y);
      else if (k === 'sink') sink(g, cx, cz, wallSide(isWall, x, y));
      else if (k === 'rub') dispenser(g, cx, cz, wallSide(tall, x, y));
      else if (k === 'storage') shelf(g, cx, cz, x);
      else if (k === 'entrance') lift(g, map, x, y);
      else if (k === 'nurse') {
        const last = nurseRuns[nurseRuns.length - 1];
        if (last && last.y === y && last.x1 === x - 1) last.x1 = x;
        else nurseRuns.push({ x0: x, x1: x, y });
      }
    }
  for (const r of nurseRuns) nurseDesk(g, r.x0, r.x1, r.y);
  return g;
}

function door(g: THREE.Group, map: ParsedMap, x: number, y: number): void {
  const alongX = map.tiles[y]?.[x - 1] === 'wall' || map.tiles[y]?.[x + 1] === 'wall';
  const cx = x + 0.5;
  const cz = y + 0.5;
  // Umbral de la puerta (corredera abierta): una franja en el suelo y dos jambas bajas.
  if (alongX) {
    block(g, 0.96, 0.02, WALL_T + 0.1, G.sky, cx, 0.01, cz, 0.01, { shadow: false });
    for (const s of [-1, 1])
      block(g, 0.06, LOW_H + 0.08, WALL_T + 0.04, G.blu, cx + s * 0.47, (LOW_H + 0.08) / 2, cz, 0.02);
  } else {
    block(g, WALL_T + 0.1, 0.02, 0.96, G.sky, cx, 0.01, cz, 0.01, { shadow: false });
    for (const s of [-1, 1])
      block(g, WALL_T + 0.04, LOW_H + 0.08, 0.06, G.blu, cx, (LOW_H + 0.08) / 2, cz + s * 0.47, 0.02);
  }
}

function sink(g: THREE.Group, cx: number, cz: number, wall: { dx: number; dz: number } | null): void {
  const w = wall ?? { dx: 0, dz: -1 };
  const px = cx + w.dx * 0.3;
  const pz = cz + w.dz * 0.3;
  const ry = Math.atan2(-w.dx, -w.dz);
  const s = new THREE.Group();
  s.position.set(px, 0, pz);
  s.rotation.y = ry;
  g.add(s);
  block(s, 0.08, 0.36, 0.08, G.lavD, 0, 0.18, -0.06, 0.02);
  block(s, 0.46, 0.13, 0.3, G.wh, 0, 0.42, 0, 0.05);
  block(s, 0.34, 0.03, 0.2, G.peri, 0, 0.48, 0.01, 0.01, { shadow: false });
  block(s, 0.04, 0.14, 0.04, G.steel, 0, 0.54, -0.11, 0.015);
  block(s, 0.04, 0.04, 0.1, G.steel, 0, 0.6, -0.07, 0.015);
}

function dispenser(g: THREE.Group, cx: number, cz: number, wall: { dx: number; dz: number } | null): void {
  const s = new THREE.Group();
  g.add(s);
  if (wall) {
    s.position.set(cx + wall.dx * 0.36, 0, cz + wall.dz * 0.36);
    s.rotation.y = Math.atan2(-wall.dx, -wall.dz);
    block(s, 0.14, 0.24, 0.1, G.grn, 0, 0.45, 0, 0.035);
    block(s, 0.08, 0.1, 0.02, G.wh, 0, 0.47, 0.055, 0.008, { shadow: false });
    block(s, 0.04, 0.04, 0.04, G.ink, 0, 0.31, 0.02, 0.012);
  } else {
    // Pie con dispensador: en salas abiertas, junto a las camas.
    s.position.set(cx, 0, cz);
    block(s, 0.24, 0.04, 0.24, G.steel, 0, 0.02, 0, 0.015);
    block(s, 0.04, 0.42, 0.04, G.steel, 0, 0.23, 0, 0.012);
    block(s, 0.14, 0.22, 0.1, G.grn, 0, 0.52, 0, 0.035);
    block(s, 0.08, 0.09, 0.02, G.wh, 0, 0.54, 0.055, 0.008, { shadow: false });
  }
}

function shelf(g: THREE.Group, cx: number, cz: number, x: number): void {
  block(g, 0.86, 0.6, 0.42, G.lavD, cx, 0.3, cz - 0.22, 0.03);
  const colors: readonly Grad[] = [G.ora, G.blu, G.grn, G.wh, G.yel];
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 3; i++) {
      const c = colors[(x * 3 + row * 2 + i) % colors.length]!;
      block(g, 0.22, 0.16, 0.3, c, cx - 0.27 + i * 0.27, 0.16 + row * 0.27, cz - 0.08, 0.03);
    }
}

function lift(g: THREE.Group, map: ParsedMap, x: number, y: number): void {
  const east = x === map.width - 1;
  const cx = x + 0.5;
  const cz = y + 0.5;
  if (east) {
    block(g, 0.12, 0.6, 0.96, G.steel, x + 0.94, 0.3, cz, 0.03);
    block(g, 0.02, 0.5, 0.02, G.ink, x + 0.87, 0.28, cz, 0.005, { shadow: false });
  } else block(g, 0.96, 0.6, 0.12, G.steel, cx, 0.3, y + 0.94, 0.03);
}

function nurseDesk(g: THREE.Group, x0: number, x1: number, y: number): void {
  const len = x1 - x0 + 1 - 0.1;
  const cx = (x0 + x1 + 1) / 2;
  const cz = y + 0.5;
  block(g, len, 0.36, 0.56, G.ora, cx, 0.18, cz, 0.05);
  block(g, len + 0.06, 0.05, 0.62, G.wh, cx, 0.385, cz, 0.025);
  for (let i = 0; i <= x1 - x0; i += 2) {
    const mx = x0 + i + 0.5;
    block(g, 0.08, 0.12, 0.08, G.ink, mx, 0.47, cz - 0.1, 0.02);
    block(g, 0.36, 0.24, 0.05, G.slate, mx, 0.62, cz - 0.1, 0.03);
    block(g, 0.3, 0.18, 0.01, G.sky, mx, 0.62, cz - 0.07, 0.005, { shadow: false });
  }
  for (let i = 1; i <= x1 - x0; i += 2) {
    const mx = x0 + i + 0.5;
    block(g, 0.18, 0.1, 0.24, G.grn, mx, 0.46, cz + 0.05, 0.03);
    block(g, 0.05, 0.02, 0.2, G.wh, mx - 0.04, 0.52, cz + 0.05, 0.008, { shadow: false });
  }
}

// ── Monitor compartido (ECG animado) ────────────────────────────────────────

const ECG = [0, 0, 0, 1, 1, 0, 0, 0, -1, 7, -3, 0, 0, 0, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0];

export class MonitorScreen {
  readonly texture: THREE.CanvasTexture;
  readonly material: THREE.MeshBasicMaterial;
  private readonly ctx: CanvasRenderingContext2D;

  constructor() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 90;
    this.ctx = c.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(c);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture });
  }

  draw(t: number): void {
    const g = this.ctx;
    g.fillStyle = '#22293a';
    g.fillRect(0, 0, 128, 90);
    g.strokeStyle = '#61cb8b';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    const off = t * 25;
    for (let x = 4; x <= 86; x += 2) {
      const p = (x / 3.6 + off) % 24;
      const i = Math.floor(p);
      const f = p - i;
      const v = ECG[i]! * (1 - f) + ECG[(i + 1) % 24]! * f;
      const y = 56 - v * 5;
      if (x === 4) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#61cb8b';
    g.fillRect(94, 18, 26, 16);
    g.fillStyle = '#6794d9';
    g.fillRect(94, 44, 26, 12);
    g.fillStyle = '#ffc044';
    g.fillRect(94, 64, 18, 8);
    this.texture.needsUpdate = true;
  }
}

// ── Cama ────────────────────────────────────────────────────────────────────

const PATIENT_SKIN: readonly Grad[] = [G.skin, G.skinL, G.skinD, G.skin];
const PATIENT_HAIR: readonly Grad[] = [G.brn, G.ink, G.wh, G.yel];

export interface BedModel {
  layout: BedLayout;
  root: THREE.Group;
  frame: THREE.Group;
  patient: THREE.Group;
  monitor: THREE.Group;
  vent: THREE.Group;
  cart: THREE.Group;
  sign: THREE.Group | null;
}

export function buildBed(b: BedLayout, map: ParsedMap, screen: MonitorScreen): BedModel {
  const root = new THREE.Group();
  root.position.set(b.x + 0.5, 0, b.y + 0.5);
  root.userData.bedId = b.id;
  // El modelo base tiene la cabecera hacia -z; si la pared está debajo, se gira.
  const frame = new THREE.Group();
  frame.rotation.y = b.headDown ? Math.PI : 0;
  root.add(frame);
  const L = 0.92;
  block(frame, 0.6, 0.1, L, G.lavD, 0, 0.24, 0, 0.04);
  for (const [x, z] of [
    [-0.24, -0.4],
    [0.24, -0.4],
    [-0.24, 0.4],
    [0.24, 0.4],
  ] as const) {
    block(frame, 0.05, 0.18, 0.05, G.steel, x, 0.12, z, 0.015);
    block(frame, 0.07, 0.05, 0.07, G.ink, x, 0.025, z, 0.02);
  }
  block(frame, 0.56, 0.09, L - 0.04, G.wh, 0, 0.33, 0, 0.04);
  block(frame, 0.64, 0.36, 0.07, G.lav, 0, 0.34, -L / 2, 0.03);
  block(frame, 0.64, 0.05, 0.08, G.ora, 0, 0.53, -L / 2, 0.02);
  block(frame, 0.64, 0.24, 0.07, G.lav, 0, 0.28, L / 2, 0.03);
  block(frame, 0.64, 0.05, 0.08, G.ora, 0, 0.41, L / 2, 0.02);
  for (const x of [-0.3, 0.3]) block(frame, 0.035, 0.035, 0.42, G.blu, x, 0.44, -0.08, 0.012);
  block(frame, 0.36, 0.07, 0.2, G.wh, 0, 0.41, -0.32, 0.035);

  // Paciente: cabeza sobre la almohada y manta naranja.
  const patient = new THREE.Group();
  frame.add(patient);
  const v = b.x % 4;
  const head = new THREE.Group();
  head.position.set(0, 0.5, -0.29);
  head.rotation.x = -1.3;
  patient.add(head);
  block(head, 0.2, 0.18, 0.18, PATIENT_SKIN[v]!, 0, 0, 0, 0.045);
  block(head, 0.21, 0.05, 0.19, PATIENT_HAIR[v]!, 0, 0.08, -0.005, 0.022);
  block(head, 0.21, 0.17, 0.05, PATIENT_HAIR[v]!, 0, 0.005, -0.08, 0.02);
  for (const x of [-0.045, 0.045])
    block(head, 0.028, 0.008, 0.006, G.ink, x, -0.005, 0.091, 0.002, { shadow: false });
  block(patient, 0.57, 0.08, 0.6, G.ora, 0, 0.4, 0.13, 0.035);
  block(patient, 0.58, 0.035, 0.12, G.wh, 0, 0.44, -0.18, 0.015);
  for (const x of [-0.18, 0.18]) {
    block(patient, 0.07, 0.06, 0.2, G.sky, x, 0.465, -0.06, 0.025);
    block(patient, 0.065, 0.05, 0.06, PATIENT_SKIN[v]!, x, 0.465, 0.07, 0.02);
  }

  // Lado libre (contrario a donde se pone el personal): monitor y respirador.
  const opposite = b.side.x > b.x ? -1 : 1;
  const free = map.tiles[b.y]?.[b.x + opposite] !== 'wall';
  const sideX = free ? opposite * 0.42 : 0;
  const sideZ = free ? -0.25 : 0.62;
  const monitor = new THREE.Group();
  monitor.position.set(sideX, 0, (b.headDown ? -1 : 1) * sideZ);
  root.add(monitor);
  block(monitor, 0.16, 0.03, 0.16, G.steel, 0, 0.015, 0, 0.01);
  block(monitor, 0.03, 0.55, 0.03, G.steel, 0, 0.29, 0, 0.01);
  block(monitor, 0.26, 0.2, 0.08, G.slate, 0, 0.62, 0, 0.03);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.155), screen.material);
  scr.position.set(0, 0.62, 0.042);
  monitor.add(scr);
  monitor.lookAt(root.position.x + 2.5, 0, root.position.z + 4);
  monitor.rotation.x = 0;
  monitor.rotation.z = 0;

  const vent = new THREE.Group();
  vent.position.set(sideX * 0.95, 0, (b.headDown ? -1 : 1) * (sideZ + (free ? 0.3 : 0)) + (free ? 0 : 0.28));
  root.add(vent);
  block(vent, 0.22, 0.3, 0.2, G.wh, 0, 0.17, 0, 0.04);
  block(vent, 0.16, 0.08, 0.01, G.sky, 0, 0.24, 0.1, 0.005, { shadow: false });
  for (const w of [-0.08, 0.08]) block(vent, 0.05, 0.04, 0.05, G.ink, w, 0.02, 0, 0.015);
  tube(
    vent,
    [
      [0, 0.3, 0],
      [-opposite * 0.15, 0.42, -0.08],
      [-opposite * 0.36, 0.5, -0.12],
    ],
    0.014,
    G.sky,
  );

  // Carro de precauciones: junto a la puerta del box (por fuera) o a los pies en la sala.
  const cart = new THREE.Group();
  if (b.door) {
    const out = b.door.y > b.y ? 1 : -1;
    cart.position.set(
      b.door.x + 0.5 + 0.3 - root.position.x,
      0,
      b.door.y + 0.5 + out * 0.7 - root.position.z,
    );
  } else cart.position.set(0.3, 0, (b.headDown ? -1 : 1) * 0.66);
  root.add(cart);
  block(cart, 0.3, 0.34, 0.22, G.yel, 0, 0.21, 0, 0.04);
  block(cart, 0.32, 0.04, 0.24, G.wh, 0, 0.4, 0, 0.015);
  block(cart, 0.12, 0.06, 0.14, G.blu, -0.06, 0.45, 0, 0.02);
  for (const [x, z] of [
    [-0.11, -0.07],
    [0.11, 0.07],
    [-0.11, 0.07],
    [0.11, -0.07],
  ] as const)
    block(cart, 0.05, 0.04, 0.05, G.ink, x, 0.02, z, 0.015);

  // Cartel de aislamiento sobre la puerta.
  let sign: THREE.Group | null = null;
  if (b.door) {
    sign = new THREE.Group();
    sign.position.set(b.door.x + 0.5 - root.position.x + 0.62, LOW_H + 0.3, b.door.y + 0.5 - root.position.z);
    root.add(sign);
    block(sign, 0.32, 0.2, 0.05, G.red, 0, 0, 0, 0.03);
    block(sign, 0.2, 0.05, 0.06, G.wh, 0, 0, 0, 0.01, { shadow: false });
    block(sign, 0.05, 0.14, 0.06, G.wh, 0, 0, 0, 0.01, { shadow: false });
    block(sign, 0.04, 0.22, 0.04, G.lavD, 0, -0.18, 0, 0.01);
  }
  return { layout: b, root, frame, patient, monitor, vent, cart, sign };
}

// ── Iconos (billboards) ─────────────────────────────────────────────────────

export type IconKind = 'unknown' | 'negative' | 'colonized' | 'infected' | 'pending' | 'missed' | 'closed';

const ICON_BG: Record<IconKind, string> = {
  unknown: '#868ba1',
  negative: '#3da679',
  colonized: '#ff7e44',
  infected: '#cf534f',
  pending: '#6794d9',
  missed: '#cf534f',
  closed: '#cf534f',
};

/** Dibuja un icono redondo con símbolo blanco. El símbolo, no solo el color, distingue el estado. */
function drawIcon(kind: IconKind): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(30,28,44,0.35)';
  g.beginPath();
  g.arc(64, 70, 54, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = ICON_BG[kind];
  g.beginPath();
  g.arc(64, 62, 54, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.arc(64, 62, 54, Math.PI * 1.05, Math.PI * 1.95);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 13;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (kind === 'unknown') {
    g.arc(64, 48, 18, Math.PI * 1.1, Math.PI * 2.35);
    g.lineTo(64, 76);
    g.stroke();
    g.beginPath();
    g.arc(64, 96, 7, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'negative') {
    g.moveTo(38, 64);
    g.lineTo(56, 82);
    g.lineTo(90, 44);
    g.stroke();
  } else if (kind === 'colonized') {
    for (const [x, y] of [
      [48, 50],
      [80, 54],
      [60, 80],
    ] as const) {
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'infected') {
    g.moveTo(64, 34);
    g.lineTo(64, 70);
    g.stroke();
    g.beginPath();
    g.arc(64, 92, 8, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'pending') {
    // Tubo de muestra.
    g.lineWidth = 10;
    g.moveTo(52, 34);
    g.lineTo(52, 84);
    g.arc(64, 84, 12, Math.PI, 0, true);
    g.lineTo(76, 34);
    g.stroke();
    g.beginPath();
    g.moveTo(46, 34);
    g.lineTo(82, 34);
    g.stroke();
    g.fillRect(56, 66, 16, 20);
  } else {
    g.moveTo(42, 40);
    g.lineTo(86, 84);
    g.moveTo(86, 40);
    g.lineTo(42, 84);
    g.stroke();
  }
  return c;
}

const iconMats = new Map<IconKind, THREE.SpriteMaterial>();

export function iconMaterial(kind: IconKind): THREE.SpriteMaterial {
  let m = iconMats.get(kind);
  if (!m) {
    const tex = new THREE.CanvasTexture(drawIcon(kind));
    tex.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    iconMats.set(kind, m);
  }
  return m;
}

export function iconSprite(kind: IconKind, size = 0.36): THREE.Sprite {
  const s = new THREE.Sprite(iconMaterial(kind));
  s.scale.setScalar(size);
  s.renderOrder = 10;
  return s;
}

// ── Capas en el suelo: halo de estado, mapa de calor y selección ────────────

/** Rayado diagonal: «sin cribar» se distingue por el patrón, no solo por el color. */
function hatchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.3)';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 12;
  for (let k = -64; k < 128; k += 24) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + 64, 64);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

let hatch: THREE.CanvasTexture | null = null;
const plateMats = new Map<string, THREE.MeshBasicMaterial>();

export function plateMaterial(color: string, hatched: boolean, opacity: number): THREE.MeshBasicMaterial {
  const k = `${color}|${hatched}|${opacity}`;
  let m = plateMats.get(k);
  if (!m) {
    if (hatched && !hatch) hatch = hatchTexture();
    m = new THREE.MeshBasicMaterial({
      color,
      map: hatched ? hatch : null,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    plateMats.set(k, m);
  }
  return m;
}

/** Marco rectangular a ras de suelo (cuatro barras). */
export function frameRing(
  w: number,
  d: number,
  thick: number,
  g: Grad,
  material?: THREE.Material,
): THREE.Group {
  const r = new THREE.Group();
  const o = { shadow: false, material };
  block(r, w, 0.03, thick, g, 0, 0, -d / 2, 0.012, o);
  block(r, w, 0.03, thick, g, 0, 0, d / 2, 0.012, o);
  block(r, thick, 0.03, d - thick, g, -w / 2, 0, 0, 0.012, o);
  block(r, thick, 0.03, d - thick, g, w / 2, 0, 0, 0.012, o);
  return r;
}
