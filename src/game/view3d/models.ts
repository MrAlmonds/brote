import { commonFloorColor } from './amenities';
import { finish as F } from './palette';
import { wardInsets, workstation } from './wardFitout';
import { flooring, linen, bedDetails } from './finishes';
import { oval } from './anatomy';
// Modelos de la planta y de las camas, construidos con piezas del kit. Una baldosa mide 1 × 1;
// la baldosa (x, y) del plano ocupa [x, x+1] × [y, y+1] en el suelo (eje z = filas del plano).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ParsedMap, TileKind } from '../../engine';
import type { BedLayout, Layout } from '../logic/layout';
import { STATUS_GLYPHS, type StatusKind } from '../logic/statusGlyphs';
import { wallCover, type WallSide } from '../logic/orbit';
import { PATIENT_HEAD_SCALE, buildHead, type CharacterLook } from './characters';
import {
  G,
  GLASS_MAT,
  LAMP_MAT,
  MAT,
  SCREEN_GLOW_MAT,
  WINDOW_MAT,
  bake,
  bakeGlow,
  block,
  box,
  paint,
  screenGlowGeometry,
  tube,
  type Grad,
} from './kit';
import { furnishWalls, type Taken } from './interior';
import { themeFor, type Theme } from './themes';
import { dressWard } from './wardDecor';
import * as P from './props';

export const WALL_H = 1.03;
/** Muros exteriores: más altos, para que la planta se lea como un edificio y no como un tablero. */
export const OUTER_H = 1.16;
/** Muros recortados (los que taparían la vista desde la cámara): altura de zócalo. */
export const LOW_H = 0.3;
/** Grosor del remate superior del muro (va dentro de la altura total, no encima). */
const CAP_T = 0.08;
const WALL_T = 0.22;

// ── Plano estático ──────────────────────────────────────────────────────────

/** Tramo de muro que sube o baja según desde dónde se mire. */
export interface Wall {
  side: WallSide;
  body: THREE.Mesh;
  cap: THREE.Mesh;
  /** Lo que cuelga del muro (ventanas, cabeceros): se esconde cuando el muro se recorta. */
  decor: THREE.Group;
  /** Detalles bajos (franjas, extintores): se ven también con el muro recortado. */
  low: THREE.Group;
  tall: number;
  /** Altura actual. */
  h: number;
  /** Huella del tramo en el plano (para colgarle cosas en la cara). */
  box: { x0: number; x1: number; z0: number; z1: number };
}

/** Mancha de desgaste del suelo: [x0, z0, x1, z1, opacidad]. */
type WearPatch = readonly [number, number, number, number, number];

/** Altura a la que debe estar el muro desde este acimut (continua: no hay saltos al girar). */
export function wallGoal(w: Wall, az: number): number {
  return w.tall + (LOW_H - w.tall) * wallCover(w.side, az);
}

export function setWallHeight(w: Wall, h: number): void {
  w.h = h;
  w.body.scale.y = (h - CAP_T) / (w.tall - CAP_T);
  w.cap.position.y = h - CAP_T / 2;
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

/** `floor` = posición de la planta en la campaña: da el color de la señalética. */
export function buildStatic(
  map: ParsedMap,
  layout: Layout,
  floorNo = 0,
  theme: Theme = themeFor('uci-kpc'),
  area: number | null = null,
): Ward {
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
      const pair = (theme.floors as Record<string, readonly [string, string]>)[kind] ?? theme.floors.corridor;
      floor.push({
        geo: paint(
          new THREE.BoxGeometry(1, 0.04, 1),
          area !== null && kind !== 'none'
            ? commonFloorColor(area, W, x, y)
            : new THREE.Color(pair[0])
                .lerp(new THREE.Color(pair[1]), 0.32)

                .getStyle(),
        ),
        x: x + 0.5,
        y: -0.02,
        z: y + 0.5,
      });
    }
  const floorMesh = merged(floor, flooring());
  floorMesh.castShadow = false;
  g.add(floorMesh);

  // Tabiques finos: tramos horizontales y luego verticales (que se alargan medio tile hasta tocar).
  const isWall = (x: number, y: number) => at(x, y) === 'wall';
  const covered = map.tiles.map((row) => row.map(() => false));
  const walls: Wall[] = [];
  const decors = new Map<WallSide, THREE.Group>();
  const lows = new Map<WallSide, THREE.Group>();
  const CAP: Grad = theme.cap;
  const addWall = (side: WallSide, w: number, d: number, x: number, z: number): void => {
    const tall = side === 'along-x' || side === 'along-z' ? WALL_H : OUTER_H;
    const geo = paint(box(w, tall - CAP_T, d, 0), theme.wall);
    geo.translate(0, (tall - CAP_T) / 2, 0);
    const body = new THREE.Mesh(geo, MAT);
    body.position.set(x, 0, z);
    body.castShadow = body.receiveShadow = true;
    // El remate tiene exactamente la huella del muro: así no hay caras coplanares solapadas entre tramos.
    const cap = block(g, w, CAP_T, d, CAP, x, tall - CAP_T / 2, z, 0);
    // Todos los tramos del mismo tipo suben y bajan a la vez: comparten el grupo de lo que cuelga (menos mallas).
    let decor = decors.get(side);
    if (!decor) {
      decor = new THREE.Group();
      decors.set(side, decor);
      g.add(decor);
    }
    let low = lows.get(side);
    if (!low) {
      low = new THREE.Group();
      lows.set(side, low);
      g.add(low);
    }
    g.add(body);
    const wall: Wall = {
      side,
      body,
      cap,
      decor,
      low,
      tall,
      h: tall,
      box: { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 },
    };
    walls.push(wall);
    const along = w >= d;
    for (const [y, h, c] of [
      [0.346, 0.095, '#81a9a9'],
      [0.412, 0.012, '#45777e'],
      [0.85, 0.012, '#b8c6c5'],
    ] as const) {
      block(decor, along ? w : w + 0.01, h, along ? d + 0.01 : d, c, x, y, z, 0, { shadow: false });
    }
    for (let i = 1; i < Math.floor(along ? w : d); i++) {
      block(
        decor,
        along ? 0.004 : w + 0.003,
        tall - 0.06,
        along ? d + 0.003 : 0.004,
        '#b0c1c3',
        along ? x - w / 2 + i : x,
        (tall - 0.06) / 2,
        along ? z : z - d / 2 + i,
        0,
        { shadow: false },
      );
    }
    // Rodapié a ras de suelo (siempre visible) y, en los tabiques del pasillo, pasamanos y apliques de luz.
    if (w >= d) block(g, w, 0.07, d + 0.04, G.lavD, x, 0.035, z, 0, { shadow: false });
    else block(g, w + 0.04, 0.07, d, G.lavD, x, 0.035, z, 0, { shadow: false });
    if (side !== 's') corridorTrim(wall, w >= d, x, z, w, d);
  };
  const kindAt = (x: number, y: number): string | undefined => {
    const room = layout.roomAt[y]?.[x];
    return room ? kindOf.get(room) : undefined;
  };
  const corridorTrim = (wall: Wall, alongX: boolean, x: number, z: number, w: number, d: number): void => {
    const len = (alongX ? w : d) - 0.5;
    if (len < 0.8) return;
    const faces: readonly (readonly [number, number])[] = alongX
      ? [
          [0, -1],
          [0, 1],
        ]
      : [
          [-1, 0],
          [1, 0],
        ];
    for (const [nx, nz] of faces) {
      const tx = Math.floor(x + nx * (WALL_T / 2 + 0.3));
      const tz = Math.floor(z + nz * (WALL_T / 2 + 0.3));
      if (kindAt(tx, tz) !== 'corridor') continue;
      const rail = P.handrail(len);
      rail.position.set(x + nx * (WALL_T / 2), 0.3, z + nz * (WALL_T / 2));
      rail.rotation.y = Math.atan2(nx, nz);
      wall.decor.add(rail);
      if (len > 2.4) {
        const lamp = P.lightBar(Math.min(0.7, len * 0.2));
        lamp.position.set(x + nx * (WALL_T / 2), 0.54, z + nz * (WALL_T / 2));
        lamp.rotation.y = Math.atan2(nx, nz);
        wall.decor.add(lamp);
      }
    }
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
      else if (k === 'sink') sink(g, walls, cx, cz, wallSide(isWall, x, y));
      else if (k === 'rub') dispenser(g, cx, cz);
      else if (k === 'storage') shelf(g, cx, cz, x);
      else if (k === 'entrance') lift(g, map, x, y);
      else if (k === 'nurse') {
        const last = nurseRuns[nurseRuns.length - 1];
        if (last && last.y === y && last.x1 === x - 1) last.x1 = x;
        else nurseRuns.push({ x0: x, x1: x, y });
      }
    }
  for (const r of nurseRuns) if (area !== 0 || r.y !== 2) nurseDesk(g, r.x0, r.x1, r.y);
  if (area === null) {
    dress(g, map, layout, theme);
    dressWard(g, map, layout, theme);
    wardInsets(g, map, layout, theme);
    const taken = signs(walls, map);
    furnishWalls({
      walls,
      map,
      floor: floorNo,
      accent: theme.accent,
      thick: WALL_T,
      taken,
      mount: (x, z, nx, nz, low) => mountOn(walls, x, z, nx, nz, low),
    });
    dressWalls(walls, map, layout);
  } else if (area === 0) {
    const north = walls.find((w) => w.side === 'n')?.decor;
    if (north)
      for (let x = 8.6; x < W - 1.1; x += 2.7) {
        if (at(Math.floor(x), 1) === 'floor' && at(Math.ceil(x), 1) === 'floor') windowPane(north, x);
      }
  }
  g.add(contactShadows(walls, floorWear(map), layout));
  const keep = new Set<THREE.Object3D>(walls.flatMap((w) => [w.body, w.cap, w.decor, w.low]));
  bake(g, keep);
  bakeGlow(g, keep);
  for (const d of [...decors.values(), ...lows.values()]) {
    bake(d);
    bakeGlow(d);
  }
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
    if (room.kind !== 'single' || room.rect.w < 3) continue;
    const dest = room.rect.y === 1 ? north : south;
    const px = room.rect.y === 1 ? room.rect.x + 1.54 : map.width - room.rect.x - 1.54;
    windowPane(dest, px);
  }
  for (const r of map.rooms) {
    if (r.kind === 'single' || r.kind === 'corridor') continue;
    const { x, y, w } = r.rect;
    for (let i = 1.65; i < w - 0.55; i += 3) {
      const px = x + i;
      if (layout.beds.some((b) => b.roomId === r.id && Math.abs(b.x + 0.5 - px) < 0.98)) continue;
      windowPane(y === 1 ? north : south, y === 1 ? px : map.width - px);
    }
  }
}

/** Sombra suave al pie de los muros (y desgaste del suelo): da peso a las esquinas sin coste por fotograma. */
function contactShadows(walls: readonly Wall[], wear: readonly WearPatch[], layout: Layout): THREE.Mesh {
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
  // Una misma malla para la penumbra del bastidor y el contacto de las ruedas.
  const tint = new THREE.Color(F.night);
  function footprint(x: number, z: number, rx: number, rz: number, opacity: number) {
    for (let i = 0; i < 16; i++) {
      for (const j of [-1, i, i + 1]) {
        const a = (j * Math.PI) / 8;
        pos.push(x + (j < 0 ? 0 : rx * Math.cos(a)), 0.009, z + (j < 0 ? 0 : rz * Math.sin(a)));
        col.push(tint.r, tint.g, tint.b, j < 0 ? opacity : 0);
      }
    }
  }
  for (const b of layout.beds) {
    const x = b.x + 0.5,
      z = b.y + 0.5;
    footprint(x, z, 0.89, 1.14, 0.61);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) footprint(x + sx * 0.32, z + sz * 0.568, 0.145, 0.15, 0.65);
  }
  const R = 0.49;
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
  for (const [x0, z0, x1, z1, alpha] of wear) {
    const quad = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z0],
      [x1, z1],
      [x0, z1],
    ] as const;
    for (const [x, z] of quad) {
      pos.push(x, 0.003, z);
      col.push(0.2, 0.17, 0.3, alpha);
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

function dress(g: THREE.Group, map: ParsedMap, layout: Layout, theme: Theme): void {
  for (const b of layout.beds) {
    const room = map.rooms.find((r) => r.id === b.roomId)!;
    if (room.kind !== 'single') {
      // Biombo entre las camas de la sala abierta.
      if (b.x + 3.5 < room.rect.x + room.rect.w - 0.5)
        curtain(
          g,
          b.x + 3.5,
          b.headDown ? b.y + 0.35 : b.y + 0.2,
          theme.kind === 'icu' && b.headDown ? G.grn : theme.curtain,
        );
      continue;
    }
    if (room.rect.w >= 3)
      chair(g, room.rect.x + room.rect.w - 0.38, room.rect.y + room.rect.h - 0.42, G.grnD, -Math.PI / 2);
  }
  for (const r of map.rooms) if (r.kind === 'operating') operatingRoom(g, r.rect);
  const bay = map.rooms.find((r) => r.kind === 'bay' && r.rect.w >= 12);
  if (bay) {
    const { x, y, w, h } = bay.rect;
    const end = x + w;
    for (let i = 0; i < 3; i++) chair(g, end - 5.6 + i * 0.72, y + 0.2, i === 1 ? G.ora : G.blu, 0);
    trolley(g, end - 0.55, y + h - 0.6, G.red);
    trolley(g, end - 1.7, y + h - 0.45, G.sky);
    dripStand(g, end - 2.9, y + h - 0.4);
    dripStand(g, end - 3.4, y + h - 0.35);
    plant(g, end - 0.35, y + 0.15, 1);
    const crash = P.crashCart();
    crash.position.set(end - 4.6, 0, y + h - 0.42);
    g.add(crash);
    const bin = P.wasteBin();
    bin.position.set(end - 2.1, 0, y + h - 0.35);
    g.add(bin);
  }
  const corridor = map.rooms.find((r) => r.kind === 'corridor' && r.rect.w >= 28);
  if (corridor) {
    const { x, y, w, h } = corridor.rect;
    const end = x + w;
    // Líneas guía del suelo, del ascensor al control.
    for (const [dz, c] of [
      [0, theme.accent],
      [0.14, G.ora],
    ] as const)
      block(g, w - 11, 0.012, 0.07, c, end - 0.5 - (w - 11) / 2, 0.005, y + h - 0.55 + dz, 0, {
        shadow: false,
      });
    for (let i = 0; i < 4; i++) chair(g, x + 21.4 + i * 0.72, y - 0.08, i % 2 ? G.ora : G.blu, 0);
    plant(g, x + 20.6, y - 0.08, 0);
    plant(g, x + 24.6, y - 0.08, 2);
    cooler(g, x + 27.5, y - 0.05);
    // Plantas y un expendedor de bebidas repartidos por el pasillo.
    for (let px = x + 3; px < x + 19; px += 6.5) plant(g, px, y + h + 0.18, Math.round(px) % 3);
    block(g, 0.6, 0.62, 0.34, G.red, x + 29.2, 0.31, y - 0.02, 0.05);
    block(g, 0.4, 0.34, 0.03, G.sky, x + 29.2, 0.38, y + 0.16, 0.01, { shadow: false });
    block(g, 0.4, 0.06, 0.03, G.wh, x + 29.2, 0.12, y + 0.16, 0.01, { shadow: false });
    stretcher(g, x + 24.5, y + h + 0.06);
    const clean = P.linenCart(false);
    clean.position.set(x + 12.4, 0, y + h + 0.25);
    clean.rotation.y = Math.PI / 2;
    g.add(clean);
    const dirty = P.linenCart(true);
    dirty.position.set(x + 13.25, 0, y + h + 0.3);
    dirty.rotation.y = Math.PI / 2 + 0.15;
    g.add(dirty);
  }
  const store = map.rooms.find((r) => r.kind === 'support' && r.rect.w >= 12);
  if (store) {
    const { x, y, h, w } = store.rect;
    const bottom = y + h;
    for (const px of [4.5, 5.5]) {
      const p = P.pallet();
      p.position.set(x + px, 0, y + 0.18);
      g.add(p);
    }
    boxes(g, x + 4.4, y + 0.1);
    boxes(g, x + 5.6, y + 0.05);
    for (let i = 0; i < 3; i++) cylinder(g, x + 7.3 + i * 0.32, y - 0.02, i === 1 ? G.grn : G.sky);
    trolley(g, x + 12.6, y + 0.15, G.yel);
    trolley(g, x + 0.5, bottom - 0.35, G.sky);
    boxes(g, x + 1.8, bottom - 0.2);
    desk(g, x + w - 3.4, bottom - 0.25);
    const seat = P.officeChair(G.ora);
    seat.position.set(x + w - 3.4, 0, bottom - 0.85);
    seat.rotation.y = Math.PI;
    g.add(seat);
    plant(g, x + w - 0.3, bottom - 0.2, 2);
    const bin = P.wasteBin(G.steel);
    bin.position.set(x + 9.2, 0, bottom - 0.3);
    g.add(bin);
  }
}

/**
 * Cuelga un grupo de la cara de un tabique (en la `decor` del tramo, para que se esconda con él). El grupo
 * mira hacia (nx, nz) con su +z. Devuelve null si en ese punto no hay tabique.
 */
function mountOn(
  walls: readonly Wall[],
  x: number,
  z: number,
  nx: number,
  nz: number,
  low = false,
): THREE.Group | null {
  const px = x - nx * 0.12;
  const pz = z - nz * 0.12;
  const w = walls.find(
    (t) => t.side !== 's' && px >= t.box.x0 && px <= t.box.x1 && pz >= t.box.z0 && pz <= t.box.z1,
  );
  if (!w) return null;
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = Math.atan2(nx, nz);
  (low ? w.low : w.decor).add(grp);
  return grp;
}

/** Señalética sin texto junto a las puertas y en el pasillo: pictogramas, no palabras. */
function signs(walls: readonly Wall[], map: ParsedMap): Taken[] {
  const taken: Taken[] = [];
  const put = (kind: P.PictoKind, x: number, z: number, nz: number, y = 0.4, size = 0.2): void => {
    const m = mountOn(walls, x, z, 0, nz);
    if (!m) return;
    taken.push({ face: z, u: x });
    const p = P.pictogram(kind, size);
    p.position.y = y;
    m.add(p);
  };
  const roomAt = (x: number, y: number) =>
    map.rooms.find(
      (r) => x >= r.rect.x && x < r.rect.x + r.rect.w && y >= r.rect.y && y < r.rect.y + r.rect.h,
    );
  map.tiles.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k !== 'door') return;
      // El pictograma va en la cara del pasillo; el tipo lo da la sala que hay al otro lado.
      const a = roomAt(x, y - 1);
      const b = roomAt(x, y + 1);
      const nz = a?.kind === 'corridor' ? -1 : b?.kind === 'corridor' ? 1 : 0;
      if (nz === 0) return;
      const inside = nz < 0 ? b : a;
      const pk: P.PictoKind =
        inside?.kind === 'support'
          ? 'box'
          : inside?.kind === 'bay' || inside?.kind === 'operating'
            ? 'plus'
            : 'person';
      // nz < 0: el pasillo queda arriba (cara norte → mira a -z).
      put(pk, x + 1.45, y + 0.5 + (nz < 0 ? -1 : 1) * (WALL_T / 2), nz < 0 ? -1 : 1);
    }),
  );
  const corridor = map.rooms.find((r) => r.kind === 'corridor');
  if (!corridor) return taken;
  const { x, y, w, h } = corridor.rect;
  const north = y - 0.5 + WALL_T / 2 + 0.0;
  const south = y + h + 0.5 - WALL_T / 2;
  const nurse = map.tiles.flatMap((row, ty) => row.flatMap((k, tx) => (k === 'nurse' ? [{ tx, ty }] : [])));
  const first = nurse[0];
  if (first)
    put(
      'plus',
      first.tx + nurse.length / 2 + 0.7,
      first.ty < y + h / 2 ? north : south,
      first.ty < y + h / 2 ? 1 : -1,
      0.42,
      0.24,
    );
  put('arrow', x + w - 2.5, south, -1, 0.42, 0.24);
  put('hazard', x + w * 0.5, south, -1);
  put('hands', x + w * 0.37, north, 1);
  return taken;
}

/** Manchas de desgaste del suelo: frente a las puertas y en el carril del pasillo (se funden con la sombra de contacto). */
function floorWear(map: ParsedMap): WearPatch[] {
  const out: WearPatch[] = [];
  map.tiles.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k !== 'door') return;
      out.push([x + 0.1, y - 0.6, x + 0.9, y + 0.1, 0.1]);
      out.push([x + 0.1, y + 0.9, x + 0.9, y + 1.6, 0.1]);
    }),
  );
  // Carril del pasillo y roces repartidos de forma determinista.
  for (const r of map.rooms) {
    if (r.kind !== 'corridor') continue;
    const { x, y, w, h } = r.rect;
    out.push([x + 1, y + h / 2 - 0.25, x + w - 1, y + h / 2 + 0.25, 0.05]);
    const n = Math.round(w * 1.5);
    for (let i = 1; i <= n; i++) {
      const hash = (i * 2654435761) >>> 0;
      const sx = x + 0.5 + ((hash % 1000) / 1000) * (w - 2);
      const sz = y + 0.2 + (((hash >>> 12) % 100) / 100) * (h - 0.6);
      const len = 0.35 + ((hash >>> 20) % 80) / 100;
      out.push([sx, sz, sx + len, sz + 0.18 + ((hash >>> 8) % 20) / 100, 0.045 + ((hash >>> 4) % 5) / 100]);
    }
  }
  return out;
}

/** Panel técnico sobre el cabecero (tomas y luz), en el muro del fondo. */
export function headwall(g: THREE.Group, cx: number): void {
  const z = 0.5 + WALL_T / 2 + 0.02;
  block(g, 0.82, 0.2, 0.05, G.wh, cx, 0.62, z, 0.02);
  block(g, 0.56, 0.045, 0.08, G.wh, cx, 0.77, z + 0.01, 0.012, { material: LAMP_MAT, shadow: false });
  // Carril de cabecero con tomas de gases, enchufe y pulsador de llamada.
  P.headRail(cx, z + 0.03, g);
  for (const [j, tint] of [G.grn, G.yel, G.sky].entries()) {
    const x = cx - 0.115 + j * 0.115;
    oval(g, G.steel, x, 0.673, z + 0.062, 0.036, 0.036, 0.016);
    oval(g, tint, x, 0.673, z + 0.076, 0.029, 0.029, 0.011);
    oval(g, G.ink, x, 0.673, z + 0.086, 0.015, 0.015, 0.008);
    block(g, 0.065, 0.014, 0.006, G.slate, x, 0.719, z + 0.036, 0);
  }
  block(g, 0.86, 0.084, 0.085, G.wh, cx, 0.955, z, 0.007);
  block(g, 0.77, 0.024, 0.094, G.wh, cx, 0.939, z, 0.004, { material: LAMP_MAT });
  for (const s of [-1, 1]) {
    block(g, 0.115, 0.118, 0.043, G.wh, cx + s * 0.328, 0.62, z + 0.049, 0.008);
    for (let j = 0; j < 2; j++)
      for (const r of [-1, 1])
        oval(g, G.ink, cx + s * 0.328 + r * 0.013, 0.595 + j * 0.05, z + 0.073, 0.005, 0.005, 0.003, 6);
  }
  for (let i = 0; i < 4; i++) block(g, 0.25, 0.006, 0.02, G.steel, cx, 0.81 + i * 0.014, z + 0.036, 0);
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
  // Persiana a medio bajar; la altura cambia de una ventana a otra.
  P.blinds(g, cx, 0.6, z + 0.045, 0.84, 0.08 + (Math.round(cx * 7) % 4) * 0.06);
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

/** Equipamiento fijo de un quirófano: alfombra verde, lámpara, torre de anestesia y mesa de instrumental. */
function operatingRoom(g: THREE.Group, rect: { x: number; y: number; w: number; h: number }): void {
  const cx = rect.x + rect.w / 2;
  const cz = rect.y + 1.55;
  block(g, 3.3, 0.012, 2.0, G.grnD, cx, 0.006, cz, 0, { shadow: false });
  // Lámpara cialítica sobre la mesa.
  block(g, 0.04, 0.5, 0.04, G.steel, cx, 0.5, cz - 0.55, 0.01);
  block(g, 0.5, 0.05, 0.5, G.wh, cx, 0.76, cz - 0.55, 0.03);
  block(g, 0.34, 0.02, 0.34, G.yel, cx, 0.725, cz - 0.55, 0.01, { shadow: false });
  const tower = P.monitorStand();
  tower.position.set(rect.x + 0.95, 0, rect.y + 2.4);
  g.add(tower);
  trolley(g, rect.x + 3.9, rect.y + 2.35, G.sky);
  boxes(g, rect.x + 0.5, rect.y + 0.6);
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
  // Riel de techo con ganchos, malla superior y paños plisados.
  block(g, 0.04, 0.03, 0.9, G.steel, cx, 0.62, cz + 0.1, 0.01);
  for (const z of [-0.33, 0.53]) block(g, 0.035, 0.62, 0.035, G.steel, cx, 0.31, cz + z, 0.01);
  for (let i = 0; i < 8; i++)
    block(g, 0.016, 0.02, 0.016, G.steel, cx, 0.6, cz - 0.3 + i * 0.12, 0.004, { shadow: false });
  for (let i = 0; i < 12; i++)
    block(g, 0.024, 0.12, 0.05, G.peri, cx, 0.53, cz - 0.3 + i * 0.075, 0.008, { shadow: false });
  for (let i = 0; i < 6; i++)
    block(g, i % 2 ? 0.05 : 0.075, 0.36, 0.14, c, cx, 0.29, cz - 0.24 + i * 0.137, 0.03);
  block(g, 0.08, 0.02, 0.88, c, cx, 0.1, cz + 0.1, 0.008, { shadow: false });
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
  const jh = WALL_H * 0.82;
  // Puerta corredera de cristal, entreabierta: umbral con dos carriles, jambas con marco, dintel con
  // sensor y luz, y dos hojas translúcidas con su canto de acero que dejan un hueco por el que se ve y se pasa.
  // `u` es el eje a lo largo del vano y `v` el grosor del muro; se dibuja siempre en el eje X y se gira.
  const piece = (
    wu: number,
    h: number,
    wv: number,
    gr: (typeof G)[keyof typeof G] | string,
    u: number,
    py: number,
    v: number,
    r: number,
    glass = false,
  ): void => {
    const [w, d, px, pz] = alongX ? [wu, wv, cx + u, cz + v] : [wv, wu, cx + v, cz + u];
    block(g, w, h, d, gr, px, py, pz, r, glass ? { shadow: false, material: GLASS_MAT } : { shadow: false });
  };
  piece(0.96, 0.02, WALL_T + 0.1, F.oak, 0, 0.01, 0, 0.01);
  for (const dv of [-0.07, 0.07]) piece(0.9, 0.012, 0.014, G.steel, 0, 0.022, dv, 0.003);
  for (const s of [-1, 1]) {
    block(
      g,
      ...((alongX ? [0.07, jh, WALL_T + 0.05] : [WALL_T + 0.05, jh, 0.07]) as [number, number, number]),
      G.blu,
      alongX ? cx + s * 0.465 : cx,
      jh / 2,
      alongX ? cz : cz + s * 0.465,
      0.02,
    );
    piece(0.02, jh - 0.06, WALL_T + 0.07, G.wh, s * 0.425, jh / 2, 0, 0.006);
  }
  // Dintel con la caja del motor, el sensor y una luz que indica que la puerta está libre.
  piece(0.96, 0.09, WALL_T + 0.06, G.blu, 0, jh - 0.045, 0, 0.02);
  piece(0.5, 0.04, WALL_T + 0.08, G.steel, 0, jh - 0.1, 0, 0.012);
  piece(0.06, 0.03, WALL_T + 0.1, G.ink, 0, jh - 0.13, 0, 0.008);
  const lamp = block(
    g,
    0.05,
    0.02,
    0.03,
    G.grn,
    alongX ? cx + 0.3 : cx,
    jh + 0.005,
    alongX ? cz : cz + 0.3,
    0.006,
    {
      shadow: false,
      material: LAMP_MAT,
    },
  );
  lamp.userData.door = true;
  // Hojas: cada una cubre unos 0,3 a cada lado y deja 0,3 de hueco central.
  for (const s of [-1, 1]) {
    piece(0.3, jh - 0.16, 0.025, G.sky, s * 0.285, 0.03 + (jh - 0.16) / 2, s * 0.045, 0.01, true);
    piece(0.014, jh - 0.16, 0.04, G.steel, s * 0.135, 0.03 + (jh - 0.16) / 2, s * 0.045, 0.004);
    piece(0.3, 0.02, 0.04, G.steel, s * 0.285, 0.04, s * 0.045, 0.006);
    piece(0.012, 0.16, 0.05, G.steel, s * 0.15, 0.3, s * 0.045, 0.004);
  }
}

function sink(
  g: THREE.Group,
  walls: readonly Wall[],
  cx: number,
  cz: number,
  wall: { dx: number; dz: number } | null,
): void {
  const w = wall ?? { dx: 0, dz: -1 };
  // La cara del tabique queda a 0,85 del centro de la baldosa: el lavabo se apoya en ella.
  const s = P.sink();
  s.scale.set(1.22, 1.12, 1.08);
  s.position.set(cx + w.dx * 0.69, 0, cz + w.dz * 0.69);
  s.rotation.y = Math.atan2(-w.dx, -w.dz);
  g.add(s);
  // A un lado, cubo de residuos y, en la pared, contenedor de cortopunzantes.
  const lx = Math.abs(w.dz);
  const lz = Math.abs(w.dx);
  const bin = P.wasteBin(Math.abs(cx + cz) % 2 < 1 ? G.slate : G.steel);
  bin.position.set(cx + w.dx * 0.6 - lx * 0.7, 0, cz + w.dz * 0.6 - lz * 0.7);
  g.add(bin);
  const m = mountOn(walls, cx + w.dx * 0.85 + lx * 0.31, cz + w.dz * 0.85 + lz * 0.31, -w.dx, -w.dz);
  if (m) {
    const sb = P.sharpsBin();
    sb.position.y = 0.34;
    m.add(sb);
  }
}

/** Pie con dispensador de solución hidroalcohólica. */
function dispenser(g: THREE.Group, cx: number, cz: number): void {
  const s = P.gelDispenser();
  s.scale.set(1.4, 1.2, 1.4);
  s.position.set(cx, 0, cz);
  g.add(s);
}

function shelf(g: THREE.Group, cx: number, cz: number, x: number): void {
  const s = P.shelfUnit(x);
  s.position.set(cx, 0, cz - 0.3);
  g.add(s);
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
  workstation(g, cx, cz, len);
  for (let i = 0; i <= x1 - x0; i += 2) {
    const mx = x0 + i + 0.5;
    block(g, 0.08, 0.12, 0.08, G.ink, mx, 0.47, cz - 0.1, 0.02);
    block(g, 0.36, 0.24, 0.05, G.slate, mx, 0.62, cz - 0.1, 0.03);
    block(g, 0.32, 0.195, 0.012, F.night, mx, 0.62, cz - 0.07, 0);
    for (let row = 0; row < 5; row++) {
      block(
        g,
        0.033,
        0.016,
        0.005,
        row % 2 ? F.glass : F.oak,
        mx - 0.112,
        0.675 - row * 0.029,
        cz - 0.061,
        0,
      );
      block(
        g,
        0.14 + (row % 3) * 0.016,
        0.009,
        0.005,
        F.glass,
        mx + 0.02,
        0.675 - row * 0.029,
        cz - 0.061,
        0,
      );
    }
    P.deskClutter(g, mx, 0.41, cz, i);
    const chair = P.officeChair(i % 4 === 0 ? G.slate : G.blu);
    chair.position.set(mx, 0, cz + 0.52);
    chair.rotation.y = Math.PI + (i % 4 === 0 ? 0.15 : -0.2);
    g.add(chair);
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

  constructor(
    level = 0,
    private readonly labels: readonly [string, string] = ['', ''],
  ) {
    this.cfg = MONITOR[level] ?? MONITOR[0];
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 270;
    this.ctx = c.getContext('2d')!;
    this.ctx.scale(3, 3);
    this.texture = new THREE.CanvasTexture(c);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture });
  }

  draw(t: number): void {
    const g = this.ctx;
    g.fillStyle = '#061619';
    g.fillRect(0, 0, 128, 90);
    const { speed, line, bar } = this.cfg;
    g.strokeStyle = line;
    g.lineWidth = 1.55;
    g.font = 'bold 8px monospace';
    g.fillStyle = line;
    g.fillText(this.labels[0], 5, 10);
    g.fillStyle = '#ccdfdd';
    g.fillText(this.labels[1], 99, 10);
    g.strokeStyle = '#183036';
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      g.moveTo(i * 8, 13);
      g.lineTo(i * 8, 85);
    }
    g.stroke();
    g.strokeStyle = line;
    g.lineJoin = 'round';
    g.beginPath();
    const off = t * speed;
    for (let x = 4; x <= 86; x += 2) {
      const p = (x / 3.6 + off) % 24;
      const i = Math.floor(p);
      const f = p - i;
      const v = speed === 0 ? 0 : ECG[i]! * (1 - f) + ECG[(i + 1) % 24]! * f;
      const y = 32 - v * 2.8;
      if (x === 4) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    if (speed === 0) {
      this.texture.needsUpdate = true;
      return;
    }
    g.fillStyle = line;
    g.font = 'bold 11px monospace';
    g.fillText('♥', 102, 29);
    for (let j = 0; j < 2; j++) {
      g.strokeStyle = j ? '#f3c970' : '#5fd9fa';
      g.beginPath();
      for (let x = 4; x < 90; x++) {
        const a = x * 0.15 + off * 0.4,
          y = j ? 73 + 5 * Math.sin(a * 0.41) : 53 - 9 * Math.pow((1 + Math.cos(a)) / 2, 4);
        if (x === 4) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = g.strokeStyle;
      g.fillRect(97, j ? 72 : 51, bar * 0.84, 3);
    }
    this.texture.needsUpdate = true;
  }
}

// ── Cama ────────────────────────────────────────────────────────────────────

/** Aspectos de los pacientes: la misma cabeza que el personal, con los ojos cerrados y bata de hospital. */
const PATIENT_FACES: readonly CharacterLook[] = [
  { skin: G.skin, hair: G.brn, style: 'short', top: G.sky, closedEyes: true },
  { skin: G.skinL, hair: G.ink, style: 'bob', top: G.sky, closedEyes: true },
  { skin: G.skinD, hair: G.silver, style: 'buzz', top: G.sky, closedEyes: true },
  { skin: G.skinM, hair: G.choc, style: 'curly', top: G.sky, closedEyes: true },
];

export interface BedModel {
  layout: BedLayout;
  root: THREE.Group;
  frame: THREE.Group;
  patient: THREE.Group;
  /** Aspectos posibles del paciente: se enseña uno según quién ocupa la cama. */
  looks: THREE.Group[];
  monitor: THREE.Group;
  vent: THREE.Group;
  /** Soporte de suero con bombas: se ve mientras hay paciente. */
  iv: THREE.Group;
  cart: THREE.Group;
  sign: THREE.Group | null;
  /** Sábana lisa que cubre la cama unos segundos tras un fallecimiento. */
  shroud: THREE.Group;
  /** Respaldo con la almohada y la cabeza: se inclina a 30° con el bundle de ventilación. */
  back: THREE.Group;
  /** Circuito del respirador hasta la cara, con el respaldo plano y con el respaldo elevado. */
  circuit: { flat: THREE.Group; raised: THREE.Group };
  /** Bolsa de orina colgada por debajo de la cama o tirada en el suelo. */
  urineBag: { hung: THREE.Group; floor: THREE.Group };
  /** Apósito del catéter venoso central: limpio y fechado, o despegado. */
  dressing: { clean: THREE.Group; worn: THREE.Group };
}

/** Inclinación del cabecero con el bundle de ventilación mecánica (30°). */
export const HEAD_OF_BED = Math.PI / 6;

/**
 * Paciente tumbado, en todos sus aspectos (solo el primero visible), sobre una cama o camilla. Con `back`
 * (el respaldo de la cama, que se inclina) la cabeza va en el respaldo y sube con él; la cabeza de cada
 * aspecto queda en `userData.head` de su grupo.
 */
const patientTemplates: THREE.Group[] = [];
function buildPatient(parent: THREE.Group, back?: THREE.Group): THREE.Group[] {
  const looks = PATIENT_FACES.map((look, v) => {
    const g = new THREE.Group();
    if (!patientTemplates[v]) {
      const head = new THREE.Group();
      const skull = buildHead(look, PATIENT_HEAD_SCALE).group;
      skull.position.set(0, 0.067, 0.018);
      skull.rotation.x = -1.32;
      skull.rotation.y = (v - 1.5) * 0.084;
      head.add(skull);
      oval(head, look.skin, 0, -0.021, 0.061, 0.032, 0.031, 0.047);
      oval(head, G.sky, 0, -0.047, 0.157, 0.136, 0.087, 0.137, 14);
      for (const side of [-1, 1]) {
        oval(head, G.sky, 0.13 * side, -0.043, 0.143, 0.032, 0.033, 0.072);
        oval(head, look.skin, 0.145 * side, -0.061, 0.234, 0.021, 0.022, 0.06);
        oval(head, look.skin, 0.143 * side, -0.073, 0.291, 0.018, 0.014, 0.028);
        oval(head, G.wh, 0.145 * side, -0.068, 0.261, 0.022, 0.022, 0.008);
      }
      bake(head, new Set(), true);
      patientTemplates[v] = head;
    }
    const head = patientTemplates[v]!.clone();
    if (back) {
      head.position.set(0, 0.536 - back.position.y, -0.31 - back.position.z);
      back.add(head);

      head.visible = v === 0;
      g.userData.head = head;
    } else {
      head.position.set(0, 0.51, -0.31);
      g.add(head);
    }
    g.visible = v === 0;
    parent.add(g);
    return g;
  });
  // Manta: va aparte porque sube y baja con la respiración.
  const blanket = new THREE.Group();
  blanket.name = 'blanket';
  blanket.position.y = 0.36;
  parent.add(blanket);
  linen(blanket);
  return looks;
}

/** Enseña uno de los aspectos del paciente (y su cabeza, si va en el respaldo). */
export function showLook(looks: readonly THREE.Group[], look: number): void {
  looks.forEach((g, i) => {
    g.visible = i === look;
    const head = g.userData.head as THREE.Object3D | undefined;
    if (head) head.visible = i === look;
  });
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
  block(g, 0.46, 0.08, 0.26, G.wh, 0, 0.41, -0.3, 0.035);
  for (const x of [-0.28, 0.28]) block(g, 0.03, 0.03, 0.5, G.steel, x, 0.45, 0, 0.01);
  bake(g);
  const patient = new THREE.Group();
  g.add(patient);
  buildPatient(patient).forEach((p, i) => (p.visible = i === look));
  g.add(blob(0.8, 1.15));
  return g;
}

export const PATIENT_LOOKS = PATIENT_FACES.length;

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
  bedDetails(frame);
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
    // Pedal del freno de la rueda.
    block(frame, 0.05, 0.012, 0.045, G.red, x + (x < 0 ? -0.045 : 0.045), 0.012, z, 0.004, { shadow: false });
  }
  block(frame, 0.56, 0.09, L - 0.04, G.wh, 0, 0.33, 0, 0.04);
  block(frame, 0.64, 0.36, 0.07, G.lav, 0, 0.34, -L / 2, 0.03);
  block(frame, 0.64, 0.05, 0.08, G.lavD, 0, 0.53, -L / 2, 0.02);
  block(frame, 0.64, 0.24, 0.07, G.lav, 0, 0.28, L / 2, 0.03);
  block(frame, 0.64, 0.05, 0.08, G.lavD, 0, 0.41, L / 2, 0.02);
  // Barandillas apoyadas en el colchón, con sus montantes.
  for (const x of [-0.3, 0.3]) {
    block(frame, 0.035, 0.06, 0.42, G.steel, x, 0.4, -0.08, 0.012);
    for (const z of [-0.26, 0.1])
      block(frame, 0.03, 0.08, 0.03, G.steel, x, 0.37, z, 0.008, { shadow: false });
  }
  // Respaldo articulado (bisagra a la altura de la cadera): colchón de la cabecera y almohada.
  const back = new THREE.Group();
  back.position.set(0, 0.375, -0.06);
  frame.add(back);
  block(back, 0.54, 0.03, 0.4, G.wh, 0, 0.008, -0.2, 0.012);
  block(back, 0.46, 0.08, 0.26, G.wh, 0, 0.04, -0.24, 0.035);
  // Gel en el punto de atención: frasco con dosificador sujeto al piecero.
  block(frame, 0.05, 0.1, 0.04, G.wh, -0.2, 0.47, L / 2 + 0.055, 0.012);
  block(frame, 0.055, 0.03, 0.045, G.grn, -0.2, 0.43, L / 2 + 0.055, 0.008, { shadow: false });
  block(frame, 0.02, 0.03, 0.02, G.grn, -0.2, 0.535, L / 2 + 0.055, 0.006, { shadow: false });
  block(frame, 0.03, 0.01, 0.025, G.grn, -0.2, 0.55, L / 2 + 0.045, 0.004, { shadow: false });
  // Mandos de la cama: manivela a los pies, caja de control en el lateral y mando con cable.
  block(frame, 0.03, 0.03, 0.06, G.steel, 0.22, 0.2, L / 2 + 0.06, 0.008, { shadow: false });
  block(frame, 0.05, 0.05, 0.03, G.ink, 0.22, 0.2, L / 2 + 0.1, 0.012, { shadow: false });
  block(frame, 0.04, 0.1, 0.12, G.slate, 0.33, 0.43, 0.2, 0.014, { shadow: false });
  for (const [i, c] of [G.sky, G.wh, G.steel].entries())
    block(frame, 0.008, 0.02, 0.026, c, 0.355, 0.455 - i * 0.03, 0.2, 0.003, { shadow: false });
  tube(
    frame,
    [
      [0.33, 0.4, 0.18],
      [0.36, 0.3, 0.14],
      [0.31, 0.27, 0.08],
    ],
    0.005,
    G.ink,
    { segments: 8, radial: 4 },
  );

  // Paciente: cabeza sobre la almohada y manta gris azulada.
  const patient = new THREE.Group();
  frame.add(patient);
  const looks = buildPatient(patient, back);

  // Lado libre (contrario a donde se pone el personal): monitor y respirador.
  const opposite = b.side.x > b.x ? -1 : 1;
  const free = map.tiles[b.y]?.[b.x + opposite] !== 'wall';
  const sideX = opposite * 0.46;
  const sideZ = -0.245;
  const footDir = b.headDown ? -1 : 1;
  const monitor = new THREE.Group();
  monitor.position.set(sideX, 0, footDir * sideZ);
  root.add(monitor);
  monitor.add(P.monitorStand());
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.155), screen.material);
  scr.position.set(0, 0.62, 0.04);
  scr.name = 'screen';
  monitor.add(scr);
  const halo = new THREE.Mesh(screenGlowGeometry(0.4, 0.32), SCREEN_GLOW_MAT);
  halo.position.set(0, 0.62, 0.035);
  halo.name = 'halo';
  monitor.add(halo);

  const vent = new THREE.Group();
  vent.position.set(sideX * 0.95, 0, footDir * (sideZ + (free ? 0.3 : 0)) + (free ? 0 : 0.28));
  root.add(vent);
  vent.add(P.ventilator());
  // Circuito hasta la cara del paciente, con su mascarilla (la cara mira hacia arriba, sobre la almohada).
  // Con el cabecero a 30° la cara sube y se adelanta hacia los pies: hay un circuito para cada postura.
  const circuit = { flat: new THREE.Group(), raised: new THREE.Group() };
  vent.add(circuit.flat, circuit.raised);
  P.ventCircuit(circuit.flat, [-vent.position.x, 0.76, -footDir * 0.15 - vent.position.z]);
  P.ventCircuit(circuit.raised, [-vent.position.x, 0.79, footDir * 0.03 - vent.position.z]);
  circuit.raised.visible = false;

  // Sonda vesical: bolsa en el lado del personal, hacia los pies. Bien puesta, colgada del bastidor por
  // debajo del colchón y sin tocar el suelo; mal puesta, tirada en el suelo.
  const staffX = -opposite * (b.headDown ? -1 : 1);
  const urineBag = { hung: new THREE.Group(), floor: new THREE.Group() };
  frame.add(urineBag.hung, urineBag.floor);
  const from: [number, number, number] = [staffX * 0.2, 0.4, 0.15];
  {
    const h = urineBag.hung;
    block(h, 0.05, 0.015, 0.03, G.steel, staffX * 0.31, 0.235, 0.32, 0.004, { shadow: false });
    block(h, 0.025, 0.13, 0.11, G.wh, staffX * 0.345, 0.155, 0.32, 0.012);
    block(h, 0.028, 0.07, 0.1, G.yel, staffX * 0.345, 0.125, 0.32, 0.01, { shadow: false });
    tube(h, [from, [staffX * 0.3, 0.33, 0.22], [staffX * 0.345, 0.225, 0.3]], 0.006, G.wh, { segments: 10 });
  }
  {
    const f = urineBag.floor;
    block(f, 0.12, 0.025, 0.1, G.wh, staffX * 0.44, 0.013, 0.36, 0.01, { ry: 0.5 });
    block(f, 0.1, 0.027, 0.07, G.yel, staffX * 0.44, 0.014, 0.37, 0.008, { shadow: false, ry: 0.5 });
    tube(
      f,
      [from, [staffX * 0.36, 0.3, 0.25], [staffX * 0.42, 0.05, 0.33], [staffX * 0.44, 0.02, 0.35]],
      0.006,
      G.wh,
      {
        segments: 12,
      },
    );
  }

  // Catéter venoso central bajo la clavícula: apósito transparente limpio con su etiqueta de fecha, o
  // amarillento y con una esquina levantada. Va en el respaldo para subir con el tórax.
  const dressing = { clean: new THREE.Group(), worn: new THREE.Group() };
  back.add(dressing.clean, dressing.worn);
  for (const pad of [dressing.clean, dressing.worn]) {
    pad.scale.setScalar(0.68);
    pad.position.set(-0.043, 0.093, -0.061);
  }
  for (const [g, pad] of [
    [dressing.clean, G.wh],
    [dressing.worn, ['#eadcae', '#d4c48e'] as Grad],
  ] as const) {
    block(g, 0.075, 0.012, 0.065, pad, 0.13, 0.1, -0.1, 0.004, { shadow: false });
    for (const [i, c] of [G.red, G.blu, G.wh].entries())
      block(g, 0.014, 0.014, 0.03, c, 0.1 + i * 0.02, 0.105, -0.04, 0.004, { shadow: false });
  }
  block(dressing.clean, 0.04, 0.014, 0.018, G.blu, 0.13, 0.102, -0.125, 0.003, { shadow: false });
  block(dressing.worn, 0.035, 0.01, 0.03, ['#eadcae', '#d4c48e'], 0.16, 0.12, -0.12, 0.004, {
    shadow: false,
    rx: -0.6,
  });

  // Soporte de suero en el lado del personal, junto al cabecero, con la línea hasta el brazo del paciente.
  const iv = new THREE.Group();
  const ivX = -opposite * 0.44;
  const ivZ = -footDir * 0.12;
  iv.position.set(ivX, 0, ivZ);
  iv.rotation.y = b.headDown ? Math.PI : 0;
  root.add(iv);
  const sgn = b.headDown ? -1 : 1;
  iv.add(P.ivStand([sgn * (-opposite * 0.116 - ivX), 0.46, sgn * (footDir * -0.03 - ivZ)]));

  // Carro de precauciones: junto a la puerta del box (por fuera) o a los pies en la sala.
  const cart = new THREE.Group();
  if (b.door) {
    const out = b.door.y > b.y ? 1 : -1;
    cart.position.set(
      b.door.x + 0.5 + 0.94 - root.position.x,
      0,
      b.door.y + 0.5 + out * 0.7 - root.position.z,
    );
  } else cart.position.set(0.3, 0, footDir * 0.66);
  root.add(cart);
  cart.add(P.contactCart());
  cart.add(blob(0.75, 0.4));
  // Contenedor para tirar la bata y los guantes al salir.
  const bin = P.biohazardBin();
  bin.position.set(0.32, 0, 0);
  cart.add(bin);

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
  bake(frame, new Set([patient, back, urineBag.hung, urineBag.floor]));
  bake(
    back,
    new Set([...looks.map((l) => l.userData.head as THREE.Object3D), dressing.clean, dressing.worn]),
  );
  for (const g of [urineBag.hung, urineBag.floor, dressing.clean, dressing.worn]) {
    bake(g, new Set(), false);
    g.visible = false;
  }
  bake(monitor, new Set(), false);
  bake(vent, new Set([circuit.flat, circuit.raised]), true);
  bake(circuit.flat, new Set(), true);
  bake(circuit.raised, new Set(), true);
  bake(iv, new Set(), false);
  bake(cart, new Set(), false);
  if (sign) bake(sign);
  root.add(blob(1.34, 1.86));
  const shroud = new THREE.Group();
  shroud.visible = false;
  frame.add(shroud);
  block(shroud, 0.58, 0.07, L - 0.06, G.wh, 0, 0.41, 0, 0.03);
  block(shroud, 0.3, 0.06, 0.22, G.wh, 0, 0.46, -0.3, 0.03);
  bake(shroud);
  for (const item of [frame, monitor, iv, vent]) {
    item.scale.multiply(new THREE.Vector3(1.34, 1.15, 1.42));
    item.position.x *= 1.34;
    item.position.z *= 1.42;
  }
  cart.scale.setScalar(1.16);
  return {
    layout: b,
    root,
    frame,
    patient,
    looks,
    monitor,
    vent,
    iv,
    cart,
    sign,
    shroud,
    back,
    circuit,
    urineBag,
    dressing,
  };
}

// ── Iconos (billboards) ─────────────────────────────────────────────────────

export type IconKind = Extract<
  StatusKind,
  'unknown' | 'negative' | 'colonized' | 'infected' | 'pending' | 'missed' | 'closed'
>;

/** Chapa redonda con borde blanco. El símbolo, no solo el color, distingue el estado. */
export function drawIcon(kind: IconKind): HTMLCanvasElement {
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
