// Modelos de la planta y de las camas, construidos con piezas del kit. Una baldosa mide 1 × 1;
// la baldosa (x, y) del plano ocupa [x, x+1] × [y, y+1] en el suelo (eje z = filas del plano).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ParsedMap, TileKind } from '../../engine';
import type { BedLayout, Layout } from '../logic/layout';
import { STATUS_GLYPHS, type StatusKind } from '../logic/statusGlyphs';
import type { WallSide } from '../logic/orbit';
import { G, LAMP_MAT, MAT, WINDOW_MAT, bake, block, box, paint, tube, type Grad } from './kit';

export const WALL_H = 0.62;
/** Muros exteriores: más altos, para que la planta se lea como un edificio y no como un tablero. */
export const OUTER_H = 1.05;
/** Muros recortados (los que taparían la vista desde la cámara): altura de zócalo. */
export const LOW_H = 0.24;
const WALL_T = 0.3;

// ── Plano estático ──────────────────────────────────────────────────────────

/** Tramo de muro que sube o baja según desde dónde se mire. */
export interface Wall {
  side: WallSide;
  body: THREE.Mesh;
  cap: THREE.Mesh;
  /** Lo que cuelga del muro (ventanas, cabeceros): se esconde cuando el muro se recorta. */
  decor: THREE.Group;
  tall: number;
  /** Altura actual. */
  h: number;
}

export function setWallHeight(w: Wall, h: number): void {
  w.h = h;
  w.body.scale.y = h / w.tall;
  w.cap.position.y = h;
  w.decor.visible = h > w.tall * 0.85;
}

export interface Ward {
  group: THREE.Group;
  walls: Wall[];
}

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
  single: ['#c9cdea', '#bec3e2'],
  bay: ['#cbdfe6', '#c0d5de'],
  corridor: ['#e6e4f2', '#dbd9eb'],
  support: ['#e6dbd8', '#dccfcd'],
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

export function buildStatic(map: ParsedMap, layout: Layout): Ward {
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
  const walls: Wall[] = [];
  const CAP: Grad = ['#e4e2f4', '#cfcce6'];
  const addWall = (side: WallSide, w: number, d: number, x: number, z: number): void => {
    const tall = side === 'along-x' || side === 'along-z' ? WALL_H : OUTER_H;
    const geo = paint(box(w, tall, d, 0.03), G.lav);
    geo.translate(0, tall / 2, 0);
    const body = new THREE.Mesh(geo, MAT);
    body.position.set(x, 0, z);
    body.castShadow = body.receiveShadow = true;
    const cap = block(g, w + 0.04, 0.05, d + 0.04, CAP, x, tall, z, 0.02);
    const decor = new THREE.Group();
    g.add(body, decor);
    walls.push({ side, body, cap, decor, tall, h: tall });
  };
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
        addWall(y === 0 ? 'n' : y === H - 1 ? 's' : 'along-x', len, WALL_T, x0 + len / 2, y + 0.5);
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
      addWall(
        x === 0 ? 'w' : x === W - 1 ? 'e' : 'along-z',
        WALL_T,
        bottom - top,
        x + 0.5,
        (top + bottom) / 2,
      );
      y = e + 1;
    }
  }

  // Mobiliario fijo por baldosa.
  const nurseRuns: { x0: number; x1: number; y: number }[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = at(x, y);
      const cx = x + 0.5;
      const cz = y + 0.5;
      if (k === 'door') door(g, map, x, y);
      else if (k === 'sink') sink(g, cx, cz, wallSide(isWall, x, y));
      else if (k === 'rub') dispenser(g, cx, cz);
      else if (k === 'storage') shelf(g, cx, cz, x);
      else if (k === 'entrance') lift(g, map, x, y);
      else if (k === 'nurse') {
        const last = nurseRuns[nurseRuns.length - 1];
        if (last && last.y === y && last.x1 === x - 1) last.x1 = x;
        else nurseRuns.push({ x0: x, x1: x, y });
      }
    }
  for (const r of nurseRuns) nurseDesk(g, r.x0, r.x1, r.y);
  dress(g, map, layout);
  dressWalls(walls, map, layout);
  g.add(contactShadows(walls));
  const keep = new Set<THREE.Object3D>(walls.flatMap((w) => [w.body, w.cap, w.decor]));
  bake(g, keep);
  for (const w of walls) bake(w.decor);
  return { group: g, walls };
}

/**
 * Ventanas y cabeceros de los muros norte y sur. Las piezas miran a +z desde z = 0,5; en el muro sur
 * se giran media vuelta.
 */
function dressWalls(walls: Wall[], map: ParsedMap, layout: Layout): void {
  const north = walls.find((w) => w.side === 'n')?.decor;
  const south = walls.find((w) => w.side === 's')?.decor;
  if (!north || !south) return;
  south.position.set(map.width, 0, map.height);
  south.rotation.y = Math.PI;
  for (const b of layout.beds) {
    const room = map.rooms.find((r) => r.id === b.roomId)!;
    if (b.y === 1) headwall(north, b.x + 0.5);
    if (b.headDown && b.y === map.height - 2) headwall(south, map.width - b.x - 0.5);
    if (room.kind !== 'single') continue;
    if (room.rect.y === 1) windowPane(north, room.rect.x + 1.95);
    else windowPane(south, map.width - room.rect.x - 1.95);
  }
  for (const r of map.rooms) {
    if (r.kind === 'bay') for (const dx of [2.5, 6.5, 9.5]) windowPane(north, r.rect.x + dx);
    if (r.kind === 'support')
      for (const dx of [2.5, 6, 9.5, 12.5]) windowPane(south, map.width - r.rect.x - dx);
  }
}

/** Sombra suave al pie de los muros: da peso a las esquinas sin coste por fotograma. */
function contactShadows(walls: readonly Wall[]): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const strip = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number): void => {
    const a = [x0, z0, 0.3] as const;
    const b = [x1, z1, 0.3] as const;
    const c = [x1 + nx, z1 + nz, 0] as const;
    const d = [x0 + nx, z0 + nz, 0] as const;
    for (const [x, z, alpha] of [a, b, c, a, c, d]) {
      pos.push(x, 0.004, z);
      col.push(0.12, 0.1, 0.25, alpha);
    }
  };
  const R = 0.42;
  for (const w of walls) {
    const bb = w.body.geometry.boundingBox ?? new THREE.Box3().setFromObject(w.body);
    const { x, z } = w.body.position;
    const [x0, x1, z0, z1] = [x + bb.min.x, x + bb.max.x, z + bb.min.z, z + bb.max.z];
    if (x1 - x0 > z1 - z0) {
      if (w.side !== 'n') strip(x0, z0, x1, z0, 0, -R);
      if (w.side !== 's') strip(x0, z1, x1, z1, 0, R);
    } else {
      if (w.side !== 'w') strip(x0, z0, x0, z1, -R, 0);
      if (w.side !== 'e') strip(x1, z0, x1, z1, R, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  mesh.name = 'contactShadows';
  return mesh;
}

// ── Decoración: da vida a las salas sin tapar camas, puertas ni pasos ───────

function dress(g: THREE.Group, map: ParsedMap, layout: Layout): void {
  for (const b of layout.beds) {
    const room = map.rooms.find((r) => r.id === b.roomId)!;
    if (room.kind !== 'single') {
      // Biombo entre las camas de la sala abierta.
      curtain(g, b.x + 3.5, b.headDown ? b.y + 0.35 : b.y + 0.2, b.headDown ? G.grn : G.sky);
      continue;
    }
    chair(g, room.rect.x + 2.55, room.rect.y + 2.5, G.blu, -Math.PI / 2);
    plant(g, room.rect.x + 0.35, room.rect.y + 2.6, b.x % 3);
  }
  const bay = map.rooms.find((r) => r.kind === 'bay');
  if (bay) {
    const { x, y, w, h } = bay.rect;
    const end = x + w;
    for (let i = 0; i < 3; i++) chair(g, end - 5.6 + i * 0.72, y + 0.2, i === 1 ? G.ora : G.blu, 0);
    trolley(g, end - 0.55, y + h - 0.6, G.red);
    trolley(g, end - 1.7, y + h - 0.45, G.sky);
    dripStand(g, end - 2.9, y + h - 0.4);
    dripStand(g, end - 3.4, y + h - 0.35);
    plant(g, end - 0.35, y + 0.15, 1);
  }
  const corridor = map.rooms.find((r) => r.kind === 'corridor');
  if (corridor) {
    const { x, y, w, h } = corridor.rect;
    const end = x + w;
    // Líneas guía del suelo, del ascensor al control.
    for (const [dz, c] of [
      [0, G.blu],
      [0.14, G.ora],
    ] as const)
      block(g, w - 11, 0.012, 0.07, c, end - 0.5 - (w - 11) / 2, 0.005, y + h - 0.55 + dz, 0, {
        shadow: false,
      });
    for (let i = 0; i < 4; i++) chair(g, x + 21.4 + i * 0.72, y - 0.08, i % 2 ? G.ora : G.blu, 0);
    plant(g, x + 20.6, y - 0.08, 0);
    plant(g, x + 24.6, y - 0.08, 2);
    cooler(g, x + 27.5, y - 0.05);
    stretcher(g, x + 24.5, y + h + 0.06);
  }
  const store = map.rooms.find((r) => r.kind === 'support');
  if (store) {
    const { x, y, h, w } = store.rect;
    const bottom = y + h;
    boxes(g, x + 4.4, y + 0.1);
    boxes(g, x + 5.6, y + 0.05);
    for (let i = 0; i < 3; i++) cylinder(g, x + 7.3 + i * 0.32, y - 0.02, i === 1 ? G.grn : G.sky);
    trolley(g, x + 12.6, y + 0.15, G.yel);
    trolley(g, x + 0.5, bottom - 0.35, G.sky);
    boxes(g, x + 1.8, bottom - 0.2);
    desk(g, x + w - 3.4, bottom - 0.25);
    chair(g, x + w - 3.4, bottom - 0.95, G.ora, 0);
    plant(g, x + w - 0.3, bottom - 0.2, 2);
  }
}

/** Panel técnico sobre el cabecero (tomas y luz), en el muro del fondo. */
export function headwall(g: THREE.Group, cx: number): void {
  const z = 0.5 + WALL_T / 2 + 0.02;
  block(g, 0.82, 0.2, 0.05, G.wh, cx, 0.62, z, 0.02);
  block(g, 0.56, 0.045, 0.08, G.yel, cx, 0.77, z + 0.01, 0.012, { material: LAMP_MAT, shadow: false });
  for (const [dx, c] of [
    [-0.28, G.grn],
    [-0.17, G.blu],
    [0.28, G.ora],
  ] as const)
    block(g, 0.06, 0.06, 0.03, c, cx + dx, 0.61, z + 0.03, 0.012, { shadow: false });
}

export function windowPane(g: THREE.Group, cx: number): void {
  const z = 0.5 + WALL_T / 2 + 0.01;
  block(g, 0.92, 0.52, 0.05, G.wh, cx, 0.6, z, 0.025);
  for (const s of [-1, 1])
    block(g, 0.38, 0.42, 0.03, ['#e4f3ff', '#9cc6f2'], cx + s * 0.21, 0.6, z + 0.02, 0.012, {
      shadow: false,
      material: WINDOW_MAT,
    });
  block(g, 0.98, 0.04, 0.12, G.lav, cx, 0.33, z + 0.03, 0.015);
}

export function plant(g: THREE.Group, cx: number, cz: number, variant: number): void {
  const pot = ([G.ora, G.wh, G.blu] as const)[variant % 3]!;
  block(g, 0.2, 0.16, 0.2, pot, cx, 0.08, cz, 0.04);
  block(g, 0.15, 0.02, 0.15, G.brn, cx, 0.165, cz, 0.005, { shadow: false });
  for (const [dx, dy, dz, s, r] of [
    [0, 0.34, 0, 0.17, 0.3],
    [-0.09, 0.26, 0.05, 0.13, 0.8],
    [0.1, 0.27, 0.02, 0.14, -0.4],
    [0.02, 0.25, -0.08, 0.13, 0.5],
  ] as const)
    block(g, s, s * 1.15, s, G.grn, cx + dx, dy, cz + dz, 0.045, { ry: r, rz: r * 0.35 });
}

function chair(g: THREE.Group, cx: number, cz: number, c: Grad, ry: number): void {
  const s = new THREE.Group();
  s.position.set(cx, 0, cz);
  s.rotation.y = ry;
  g.add(s);
  for (const [x, z] of [
    [-0.15, -0.12],
    [0.15, -0.12],
    [-0.15, 0.14],
    [0.15, 0.14],
  ] as const)
    block(s, 0.035, 0.17, 0.035, G.steel, x, 0.085, z, 0.01);
  block(s, 0.42, 0.08, 0.38, c, 0, 0.21, 0.01, 0.035);
  block(s, 0.42, 0.3, 0.08, c, 0, 0.37, -0.17, 0.035);
}

function trolley(g: THREE.Group, cx: number, cz: number, c: Grad): void {
  block(g, 0.46, 0.38, 0.32, c, cx, 0.26, cz, 0.045);
  for (const y of [0.17, 0.28]) {
    block(g, 0.4, 0.016, 0.01, G.wh, cx, y + 0.045, cz + 0.162, 0.003, { shadow: false });
    block(g, 0.1, 0.022, 0.02, G.wh, cx, y, cz + 0.165, 0.006, { shadow: false });
  }
  block(g, 0.5, 0.04, 0.36, G.wh, cx, 0.46, cz, 0.018);
  block(g, 0.14, 0.09, 0.14, G.peri, cx - 0.12, 0.52, cz, 0.025);
  block(g, 0.07, 0.13, 0.07, G.ora, cx + 0.13, 0.54, cz, 0.025);
  for (const x of [-0.17, 0.17])
    for (const z of [-0.1, 0.1]) block(g, 0.06, 0.06, 0.05, G.ink, cx + x, 0.03, cz + z, 0.02);
}

export function dripStand(g: THREE.Group, cx: number, cz: number): void {
  block(g, 0.2, 0.03, 0.2, G.steel, cx, 0.02, cz, 0.012);
  block(g, 0.026, 0.72, 0.026, G.steel, cx, 0.38, cz, 0.008);
  block(g, 0.2, 0.024, 0.024, G.steel, cx, 0.74, cz, 0.008);
  block(g, 0.085, 0.14, 0.04, G.sky, cx - 0.075, 0.64, cz, 0.02);
}

function curtain(g: THREE.Group, cx: number, cz: number, c: Grad): void {
  block(g, 0.04, 0.03, 0.9, G.steel, cx, 0.6, cz + 0.1, 0.01);
  for (const z of [-0.33, 0.53]) block(g, 0.035, 0.6, 0.035, G.steel, cx, 0.3, cz + z, 0.01);
  for (let i = 0; i < 6; i++)
    block(g, i % 2 ? 0.05 : 0.075, 0.47, 0.14, c, cx, 0.35, cz - 0.24 + i * 0.137, 0.03);
}

function cooler(g: THREE.Group, cx: number, cz: number): void {
  block(g, 0.26, 0.38, 0.26, G.wh, cx, 0.19, cz, 0.035);
  block(g, 0.14, 0.07, 0.02, G.slate, cx, 0.27, cz + 0.13, 0.01, { shadow: false });
  block(g, 0.19, 0.24, 0.19, G.sky, cx, 0.5, cz, 0.06);
}

function stretcher(g: THREE.Group, cx: number, cz: number): void {
  for (const x of [-0.42, 0.42])
    for (const z of [-0.13, 0.13]) {
      block(g, 0.035, 0.22, 0.035, G.steel, cx + x, 0.15, cz + z, 0.01);
      block(g, 0.06, 0.05, 0.06, G.ink, cx + x, 0.025, cz + z, 0.02);
    }
  block(g, 1.06, 0.05, 0.38, G.steel, cx, 0.27, cz, 0.018);
  block(g, 1.02, 0.08, 0.35, G.blu, cx, 0.33, cz, 0.035);
  block(g, 0.2, 0.06, 0.28, G.wh, cx - 0.38, 0.39, cz, 0.028);
}

function boxes(g: THREE.Group, cx: number, cz: number): void {
  const card: Grad = ['#e9bd8f', '#c48e62'];
  for (const [dx, dy, dz, s, r] of [
    [-0.2, 0.17, 0, 0.34, 0],
    [0.2, 0.15, 0.03, 0.3, 0.2],
    [-0.12, 0.46, 0, 0.26, -0.15],
  ] as const) {
    block(g, s, s, s, card, cx + dx, dy, cz + dz, 0.02, { ry: r });
    block(g, s * 0.22, 0.012, s + 0.006, G.wh, cx + dx, dy + s / 2, cz + dz, 0.002, { ry: r, shadow: false });
  }
}

function cylinder(g: THREE.Group, cx: number, cz: number, c: Grad): void {
  block(g, 0.2, 0.52, 0.2, c, cx, 0.26, cz, 0.08);
  block(g, 0.08, 0.1, 0.08, G.steel, cx, 0.56, cz, 0.02);
  block(g, 0.205, 0.05, 0.205, G.wh, cx, 0.4, cz, 0.02, { shadow: false });
}

function desk(g: THREE.Group, cx: number, cz: number): void {
  for (const x of [-0.5, 0.5]) block(g, 0.08, 0.34, 0.4, G.lavD, cx + x, 0.17, cz, 0.02);
  block(g, 1.2, 0.06, 0.5, G.wh, cx, 0.36, cz, 0.025);
  block(g, 0.07, 0.1, 0.07, G.ink, cx, 0.43, cz + 0.08, 0.02);
  block(g, 0.4, 0.26, 0.05, G.slate, cx, 0.58, cz + 0.08, 0.03);
  block(g, 0.22, 0.05, 0.16, G.ora, cx - 0.38, 0.41, cz, 0.018);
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

/** Pie con dispensador de solución hidroalcohólica. */
function dispenser(g: THREE.Group, cx: number, cz: number): void {
  const s = new THREE.Group();
  g.add(s);
  s.position.set(cx, 0, cz);
  block(s, 0.24, 0.04, 0.24, G.steel, 0, 0.02, 0, 0.015);
  block(s, 0.04, 0.42, 0.04, G.steel, 0, 0.23, 0, 0.012);
  block(s, 0.14, 0.22, 0.1, G.grn, 0, 0.52, 0, 0.035);
  block(s, 0.08, 0.09, 0.02, G.wh, 0, 0.54, 0.055, 0.008, { shadow: false });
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

/**
 * Pantalla del monitor según lo que se sabe del paciente: 0–2 gravedad baja, media y alta; 3 infección
 * conocida; 4 línea plana (fallecimiento, solo unos segundos).
 */
const MONITOR = [
  { speed: 22, line: '#61cb8b', bar: 26 },
  { speed: 28, line: '#61cb8b', bar: 20 },
  { speed: 36, line: '#ffc044', bar: 12 },
  { speed: 46, line: '#f0644a', bar: 6 },
  { speed: 0, line: '#7d8296', bar: 0 },
] as const;
export const MONITOR_LEVELS = MONITOR.length;

export class MonitorScreen {
  readonly texture: THREE.CanvasTexture;
  readonly material: THREE.MeshBasicMaterial;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly cfg: (typeof MONITOR)[number];

  constructor(level = 0) {
    this.cfg = MONITOR[level] ?? MONITOR[0];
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
    const { speed, line, bar } = this.cfg;
    g.strokeStyle = line;
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    const off = t * speed;
    for (let x = 4; x <= 86; x += 2) {
      const p = (x / 3.6 + off) % 24;
      const i = Math.floor(p);
      const f = p - i;
      const v = speed === 0 ? 0 : ECG[i]! * (1 - f) + ECG[(i + 1) % 24]! * f;
      const y = 56 - v * 5;
      if (x === 4) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    if (speed === 0) {
      this.texture.needsUpdate = true;
      return;
    }
    g.fillStyle = line;
    g.fillRect(94, 18, 26, 16);
    g.fillStyle = '#6794d9';
    g.fillRect(94, 44, 26, 12);
    g.fillStyle = '#ffc044';
    g.fillRect(94, 64, bar, 8);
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
  /** Aspectos posibles del paciente: se enseña uno según quién ocupa la cama. */
  looks: THREE.Group[];
  monitor: THREE.Group;
  vent: THREE.Group;
  cart: THREE.Group;
  sign: THREE.Group | null;
  /** Sábana lisa que cubre la cama unos segundos tras un fallecimiento. */
  shroud: THREE.Group;
}

/** Paciente tumbado, en todos sus aspectos (solo el primero visible), sobre una cama o camilla. */
function buildPatient(parent: THREE.Group): THREE.Group[] {
  const looks = PATIENT_SKIN.map((skin, v) => {
    const g = new THREE.Group();
    const hair = PATIENT_HAIR[v]!;
    const head = new THREE.Group();
    head.position.set(0, 0.5, -0.29);
    head.rotation.x = -1.3;
    g.add(head);
    block(head, 0.2, 0.18, 0.18, skin, 0, 0, 0, 0.045);
    block(head, 0.21, 0.05, 0.19, hair, 0, 0.08, -0.005, 0.022);
    block(head, 0.21, 0.17, 0.05, hair, 0, 0.005, -0.08, 0.02);
    if (v % 2) for (const s of [-1, 1]) block(head, 0.04, 0.2, 0.12, hair, s * 0.1, -0.02, -0.03, 0.018);
    for (const x of [-0.045, 0.045]) {
      block(head, 0.03, 0.01, 0.006, G.ink, x, -0.005, 0.091, 0.002, { shadow: false });
      block(head, 0.034, 0.018, 0.005, '#f08f7c', x * 1.4, -0.045, 0.09, 0.002, { shadow: false });
    }
    block(head, 0.04, 0.01, 0.006, '#a5483f', 0, -0.055, 0.091, 0.002, { shadow: false });
    for (const x of [-0.18, 0.18]) {
      block(g, 0.07, 0.06, 0.2, G.sky, x, 0.465, -0.06, 0.025);
      block(g, 0.065, 0.05, 0.06, skin, x, 0.465, 0.07, 0.02);
    }
    bake(g);
    g.visible = v === 0;
    parent.add(g);
    return g;
  });
  // Manta: va aparte porque sube y baja con la respiración.
  const blanket = new THREE.Group();
  blanket.name = 'blanket';
  blanket.position.y = 0.36;
  parent.add(blanket);
  block(blanket, 0.57, 0.08, 0.6, G.quilt, 0, 0.04, 0.13, 0.035);
  block(blanket, 0.4, 0.06, 0.5, G.quilt, 0, 0.075, 0.12, 0.03);
  block(blanket, 0.58, 0.035, 0.12, G.wh, 0, 0.08, -0.18, 0.015);
  bake(blanket);
  return looks;
}

/** Camilla de traslado con su paciente (cabecera hacia −z). */
export function buildGurney(look: number): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.22, 0.22])
    for (const z of [-0.36, 0.36]) {
      block(g, 0.035, 0.22, 0.035, G.steel, x, 0.15, z, 0.01);
      block(g, 0.06, 0.06, 0.06, G.ink, x, 0.03, z, 0.02);
    }
  block(g, 0.56, 0.07, 0.94, G.lavD, 0, 0.27, 0, 0.03);
  block(g, 0.52, 0.07, 0.9, G.wh, 0, 0.34, 0, 0.03);
  block(g, 0.36, 0.07, 0.2, G.wh, 0, 0.41, -0.32, 0.035);
  for (const x of [-0.28, 0.28]) block(g, 0.03, 0.03, 0.5, G.steel, x, 0.45, 0, 0.01);
  bake(g);
  const patient = new THREE.Group();
  g.add(patient);
  buildPatient(patient).forEach((p, i) => (p.visible = i === look));
  g.add(blob(0.8, 1.15));
  return g;
}

export const PATIENT_LOOKS = 4;

let blobMat: THREE.MeshBasicMaterial | null = null;

/** Mancha de sombra suave bajo un objeto (complementa la sombra del sol, sobre todo de noche). */
export function blob(w: number, d: number): THREE.Mesh {
  if (!blobMat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(30,26,60,0.5)');
    r.addColorStop(0.55, 'rgba(30,26,60,0.28)');
    r.addColorStop(1, 'rgba(30,26,60,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    blobMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  return m;
}

export function buildBed(b: BedLayout, map: Pick<ParsedMap, 'tiles'>, screen: MonitorScreen): BedModel {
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
  block(frame, 0.64, 0.05, 0.08, G.lavD, 0, 0.53, -L / 2, 0.02);
  block(frame, 0.64, 0.24, 0.07, G.lav, 0, 0.28, L / 2, 0.03);
  block(frame, 0.64, 0.05, 0.08, G.lavD, 0, 0.41, L / 2, 0.02);
  // Barandillas apoyadas en el colchón (antes flotaban sobre él).
  for (const x of [-0.3, 0.3]) block(frame, 0.035, 0.06, 0.42, G.steel, x, 0.4, -0.08, 0.012);
  block(frame, 0.36, 0.07, 0.2, G.wh, 0, 0.41, -0.32, 0.035);

  // Paciente: cabeza sobre la almohada y manta naranja.
  const patient = new THREE.Group();
  frame.add(patient);
  const looks = buildPatient(patient);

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
  scr.name = 'screen';
  monitor.add(scr);

  const vent = new THREE.Group();
  vent.position.set(sideX * 0.95, 0, (b.headDown ? -1 : 1) * (sideZ + (free ? 0.3 : 0)) + (free ? 0 : 0.28));
  root.add(vent);
  block(vent, 0.22, 0.3, 0.2, G.wh, 0, 0.17, 0, 0.04);
  block(vent, 0.16, 0.08, 0.01, G.sky, 0, 0.24, 0.1, 0.005, { shadow: false });
  for (const w of [-0.08, 0.08]) block(vent, 0.05, 0.04, 0.05, G.ink, w, 0.02, 0, 0.015);
  // Tubuladura hasta la cara del paciente, con su mascarilla (antes acababa en el aire).
  const headZ = (b.headDown ? 1 : -1) * 0.29 - vent.position.z;
  const headX = -vent.position.x;
  tube(
    vent,
    [
      [0, 0.3, 0],
      [headX * 0.45, 0.58, headZ * 0.5],
      [headX * 0.85, 0.56, headZ * 0.92],
      [headX, 0.53, headZ],
    ],
    0.014,
    G.sky,
  );
  block(vent, 0.09, 0.05, 0.07, G.sky, headX, 0.53, headZ + (b.headDown ? -0.06 : 0.06), 0.02);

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
  bake(frame, new Set([patient]));
  for (const part of [monitor, vent, cart, sign]) if (part) bake(part);
  root.add(blob(0.95, 1.25));
  const shroud = new THREE.Group();
  shroud.visible = false;
  frame.add(shroud);
  block(shroud, 0.58, 0.07, L - 0.06, G.wh, 0, 0.41, 0, 0.03);
  block(shroud, 0.3, 0.06, 0.22, G.wh, 0, 0.46, -0.3, 0.03);
  bake(shroud);
  return { layout: b, root, frame, patient, looks, monitor, vent, cart, sign, shroud };
}

// ── Iconos (billboards) ─────────────────────────────────────────────────────

export type IconKind = Extract<
  StatusKind,
  'unknown' | 'negative' | 'colonized' | 'infected' | 'pending' | 'missed' | 'closed'
>;

/** Chapa redonda con borde blanco. El símbolo, no solo el color, distingue el estado. */
function drawIcon(kind: IconKind): HTMLCanvasElement {
  const glyph = STATUS_GLYPHS[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  const disc = (y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(80, y, r, 0, Math.PI * 2);
    g.fill();
  };
  disc(88, 70, 'rgba(38,35,58,0.45)');
  disc(82, 70, '#c9c5e0');
  disc(76, 70, '#ffffff');
  disc(76, 59, glyph.color);
  g.save();
  g.beginPath();
  g.arc(80, 76, 59, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(0, 0, 160, 66);
  g.restore();
  g.translate(80 - 12 * 4.5, 76 - 12 * 4.5);
  g.scale(4.5, 4.5);
  g.strokeStyle = glyph.ink ?? '#ffffff';
  g.lineWidth = glyph.width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(new Path2D(glyph.d));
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

// ── Capas en el suelo: número de la cama, halo de estado, mapa de calor y selección ──

/** Número de la cama pintado en el suelo: el mismo que usan la ficha y los avisos (B01 → 1). */
export function floorLetter(text: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.font = text.length > 1 ? '900 84px system-ui, sans-serif' : '900 104px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText(text, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  m.geometry.rotateX(-Math.PI / 2);
  return m;
}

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
