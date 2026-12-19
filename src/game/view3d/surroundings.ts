// Entorno del hospital: acera, aparcamiento, carretera con ambulancia, jardín con estanque, árboles, farolas
// y una ciudad lejana de bloques. Todo es decorativo y se genera por código (sin modelos de terceros), con
// un generador pseudoaleatorio con semilla propia para que sea igual en cada partida. Se funde en pocas mallas.

import { finish as F } from './palette';
import * as THREE from 'three';
import { G, LAMP_MAT, bake, bakeGlow, block, cyl, glow, part, type Grad } from './kit';

export const ROAD: Grad = ['#5d5c70', '#4a4959'];
export const WALK: Grad = ['#d8d6e6', '#b3b1c9'];
export const GRASS: Grad = ['#8fd0a0', '#5fae86'];
export const GRASS_D: Grad = ['#79bb92', '#4f9a79'];
export const PAINT: Grad = ['#fdfdfe', '#dcdcec'];
export const LINE_Y: Grad = ['#ffd565', '#eeab3e'];
const WATER: Grad = ['#9ed6f5', '#5f9fdc'];
const TRUNK: Grad = ['#9a6a52', '#6a4540'];
const LEAF = [G.grn, G.grnD, ['#7ed49a', '#3b9a78'] as Grad, ['#ffb26b', '#e07a45'] as Grad] as const;
const CAR_COLORS = [G.red, G.blu, G.yel, G.wh, G.silver, G.pur, G.ora, G.grn] as const;
const HOUSE = [G.lav, G.peri, G.pink, G.silver, G.sky] as const;

export const BASE = -0.25;
/** Altura de la acera y de la calzada sobre el fondo. */
export const TOP = -0.06;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Surroundings {
  group: THREE.Group;
}

/** Variación del entorno por escenario (semilla, hojas y césped); sin ella, el entorno de la UCI. */
export interface SurroundingsStyle {
  seed: number;
  leaf: readonly Grad[];
  grass: Grad;
}

export function buildSurroundings(
  W: number,
  H: number,
  entrance: { x: number; y: number } | null,
  style?: SurroundingsStyle,
): Surroundings {
  const g = new THREE.Group();
  const rand = rng(W * 131 + H * 17 + (style?.seed ?? 0));
  const leaves = style?.leaf ?? LEAF;
  const lawn = style?.grass ?? GRASS;

  // Losa de x0..x1 × z0..z1 con la cara superior a la altura `top`.
  const slab = (x0: number, z0: number, x1: number, z1: number, gr: Grad, top = TOP, r = 0.05) => {
    const h = top - BASE;
    block(g, x1 - x0, h, z1 - z0, gr, (x0 + x1) / 2, BASE + h / 2, (z0 + z1) / 2, r, { shadow: false });
  };
  const mark = (x: number, z: number, w: number, d: number, gr: Grad, top = TOP) =>
    block(g, w, 0.012, d, gr, x, top + 0.006, z, 0, { shadow: false });

  // Acera alrededor del edificio y plaza de entrada.
  slab(-2.8, -2.8, W + 2.8, H + 2.8, WALK, TOP, 0.12);
  for (let x = -2.4; x < W + 2.4; x += 1.6) {
    mark(x, -2.2, 0.8, 0.05, G.silver, TOP);
    mark(x, H + 2.2, 0.8, 0.05, G.silver, TOP);
  }

  // Carretera sur con línea de eje y calle este (acceso de ambulancias).
  const SX0 = -22;
  const SX1 = W + 22;
  slab(SX0, H + 2.8, SX1, H + 8.2, ROAD);
  for (let x = SX0 + 1; x < SX1 - 1; x += 2) if (Math.abs(x - W / 2) > 1.95) mark(x, H + 5.5, 1, 0.1, LINE_Y);
  slab(W + 2.8, -16, W + 8.2, H + 2.8, ROAD);
  for (let z = -15; z < H + 2; z += 2) mark(W + 5.5, z, 0.1, 1, LINE_Y);

  // Aparcamiento norte: plazas con líneas y coches.
  // El arbolado separa las plazas de aparcamiento de las habitaciones.
  slab(-2.8, -6.8, W + 1, -2.8, lawn, TOP, 0.06);
  slab(-2.8, -5.51, W + 1, -4.28, [F.stucco, F.stone], TOP + 0.012, 0.025);
  for (let x = 1.2; x < W - 1.6; x += 4.2) {
    tree(g, x, -3.44, rand, 2.4, leaves);
    bench(g, x + 1.4, -3.75, Math.PI);
    flowerbed(g, x + 0.9, -6.09, Math.round(x));
    hedge(g, x + 1.78, -6.11, 1.52, 0.32);
  }
  const PZ0 = -15.6;
  const PZ1 = -6.8;
  slab(2, PZ0, W - 2, PZ1, ROAD);
  for (let x = 3; x <= W - 3; x += 1.9) {
    mark(x, PZ0 + 2.2, 0.07, 3.2, PAINT);
    mark(x, PZ1 - 2.2, 0.07, 3.2, PAINT);
  }
  for (let x = 3.95; x < W - 3.5; x += 1.9) {
    if (rand() < 0.62) car(g, x, PZ0 + 2.2, Math.PI / 2, rand);
    if (rand() < 0.5) car(g, x, PZ1 - 2.2, -Math.PI / 2, rand);
  }
  // Rampa de acceso al aparcamiento desde la calle este.
  slab(W - 2, -12.3, W + 2.8, -10.1, ROAD);

  // Ambulancia y coches en la calle: junto a la entrada, con el hueco de la plaza como zona de carga.
  const ez = entrance ? entrance.y + 0.5 : H / 2;
  ambulance(g, W + 1.7, ez + 3.2, Math.PI / 2);
  slab(W + 0.1, ez - 2.2, W + 2.8, ez + 5, ['#e0dff0', '#bdbbd5'], TOP + 0.01, 0.04);
  for (const [z, c] of [
    [-13, 0],
    [-4, 3],
    [H + 8, 6],
  ] as const)
    car(g, W + 6.6 + (c % 2) * 0.01, z, Math.PI / 2 + (c > 4 ? Math.PI : 0), rand);
  ambulance(g, W / 2 + 5.3, H + 4.1, 0);
  car(g, W * 0.2, H + 4.2, Math.PI, rand);
  busStop(g, W * 0.82, H + 2.42);
  // Paseo de acceso y paso de peatones alineados con el atrio.
  const mid = W / 2;
  for (let j = 0; j < 9; j++) mark(mid, H + 3.13 + j * 0.59, 2.58, 0.28, PAINT, TOP + 0.016);
  slab(mid - 2, H + 8.2, mid + 2, H + 18, WALK);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) flowerbed(g, mid + s * (3.52 + j * 1.22), H + 1.84, j + 1);
    bench(g, mid + s * 7.42, H + 1.8, 0);
    lampPost(g, mid + s * 2.88, H + 2.32);
    hedge(g, s < 0 ? 0.65 : W - 4.25, H + 1.33, 3.55, 0.39);
  }

  // Jardín oeste con camino, estanque, bancos y arbustos.
  slab(-14, -2.8, -2.8, H + 2.8, lawn, TOP + 0.03, 0.2);
  slab(-14, H / 2 - 0.7, -2.8, H / 2 + 0.7, WALK, TOP + 0.04, 0.04);
  const pond = part(g, new THREE.CylinderGeometry(2.3, 2.3, 0.05, 20), WATER, -8.4, TOP + 0.05, 2.6, {
    shadow: false,
  });
  pond.scale.set(1.35, 1, 1);
  for (const [bx, bz, rot] of [
    [-5.6, H / 2 - 1.5, 0],
    [-10.5, H / 2 + 1.5, Math.PI],
    [-8.3, H / 2 + 1.47, Math.PI],
  ] as const)
    bench(g, bx, bz, rot);
  for (let i = 0; i < 7; i++) flowerbed(g, -13 + i * 1.5, H + 1.6 - (i % 2) * 0.3, i);
  for (let i = 0; i < 6; i++) flowerbed(g, -13 + i * 1.7, -1.7 + (i % 2) * 0.3, i + 3);
  // Setos a lo largo de la fachada norte y sur.
  hedge(g, 2, -2.1, W - 6, 0.38);

  // Farolas a lo largo de la acera y de la carretera.
  for (let x = 1; x < W; x += 6.5) {
    lampPost(g, x, -2.45);
    if (Math.abs(x - mid) > 4 && Math.abs(x - W * 0.82) > 1.2) lampPost(g, x, H + 2.45);
  }
  for (let z = 2; z < H; z += 6.5) if (Math.abs(z - ez) > 4.8) lampPost(g, W + 2.45, z);

  // Entrada principal: explanada, marquesina con la cruz, rampa y maceteros.
  mainEntrance(g, W, ez, slab, mark);
  sign(g, W + 2.3, ez - 3.1);

  // Árboles: jardín, bordes de la acera y alrededor de las calles.
  const spots: [number, number][] = [];
  for (let i = 0; i < 16; i++) spots.push([-13.5 + rand() * 10.5, -2.2 + rand() * (H + 4.4)]);
  for (let x = -1; x < W + 2; x += 3.7 + rand())
    if (Math.abs(x - mid) > 8.8 && Math.abs(x - W * 0.82) > 1.4) spots.push([x, H + 2.34]);
  for (let x = SX0; x < SX1; x += 4 + rand() * 2) spots.push([x, H + 8.9 + rand() * 1.5]);
  for (let z = -18; z < H + 10; z += 4 + rand() * 2) spots.push([W + 8.9 + rand() * 1.5, z]);
  for (let x = -20; x < W + 12; x += 4 + rand() * 2) spots.push([x, -17.1 - rand() * 2]);
  const around = (x: number, z: number): boolean => {
    // No plantar sobre el aparcamiento, la ambulancia ni la parada de autobús.
    if (x > 1.5 && x < W - 1.5 && z < PZ1 + 0.4 && z > PZ0 - 0.6) return false;
    if (x > W + 0.1 && x < W + 2.9 && z > ez - 2.4 && z < ez + 5.2) return false;
    if (z > H + 8 && Math.abs(x - mid) < 9.5) return false;
    if (x < -2.8 && x > -14 && z > -2.8 && z < H + 2.8) {
      if (z < H / 2 + 2.25 || z > H + 0.45) return false;
    }
    return true;
  };
  // Junto al edificio los árboles se quedan algo más bajos para no tapar la fachada sur desde la cámara.
  const front = (x: number, z: number): boolean => z > H && z < H + 6 && x > -2 && x < W + 2;
  for (const [x, z] of spots) if (around(x, z)) tree(g, x, z, rand, front(x, z) ? 1.45 : 9, leaves);

  // Ciudad lejana: bloques bajos y torres en un anillo, para que el diorama no flote en el vacío.
  const R = rng(W * 7 + 3 + (style?.seed ?? 0));
  for (let i = 0; i < 90; i++) {
    const ang = R() * Math.PI * 2;
    const rx = (W / 2 + 28 + R() * 34) * Math.cos(ang);
    const rz = (H / 2 + 24 + R() * 30) * Math.sin(ang);
    house(g, W / 2 + rx, H / 2 + rz, R);
  }

  bake(g, new Set(), false);
  bakeGlow(g);
  return { group: g };
}

/** Entrada del hospital en la fachada este: explanada, marquesina sobre dos pilares y puerta de cristal. */
function mainEntrance(
  g: THREE.Group,
  W: number,
  ez: number,
  slab: (x0: number, z0: number, x1: number, z1: number, gr: Grad, top?: number, r?: number) => void,
  mark: (x: number, z: number, w: number, d: number, gr: Grad, top?: number) => void,
): void {
  const DEPTH = 2.3;
  const HALF = 1.6;
  // Explanada de entrada con camino hasta la calle y un escalón bajo la puerta.
  slab(W + 0.02, ez - HALF, W + 2.8, ez + HALF, ['#f0eefa', '#cfcde4'], TOP + 0.03, 0.05);
  slab(W + 0.02, ez - 0.9, W + DEPTH, ez + 0.9, ['#e2dff2', '#bdbad6'], TOP + 0.05, 0.04);
  for (let x = W + 0.5; x < W + 2.7; x += 0.7) mark(x, ez, 0.06, 2.6, ['#cfcde4', '#b3b1cf'], TOP + 0.03);
  // Puerta de cristal con luz cálida y montantes.
  block(g, 0.08, 1.2, 1.8, ['#ffe9b8', '#ffbf6a'], W + 0.05, 0.62, ez, 0.02, { shadow: false });
  for (const dz of [-0.9, 0, 0.9])
    block(g, 0.1, 1.2, 0.06, G.steel, W + 0.07, 0.62, ez + dz, 0.01, { shadow: false });
  // Marquesina con canto de color y cruz sobre la puerta.
  block(g, DEPTH, 0.16, HALF * 2, G.wh, W + DEPTH / 2, 1.6, ez, 0.05);
  block(g, 0.1, 0.1, HALF * 2 + 0.06, F.band, W + DEPTH, 1.52, ez, 0.02, { shadow: false });
  for (const dz of [-HALF + 0.12, HALF - 0.12])
    block(g, 0.18, 1.55, 0.18, G.silver, W + DEPTH - 0.12, 0.78, ez + dz, 0.05);
  block(g, 0.06, 0.34, 0.1, G.red, W + DEPTH + 0.06, 1.62, ez, 0.01, { shadow: false });
  block(g, 0.06, 0.1, 0.34, G.red, W + DEPTH + 0.06, 1.62, ez, 0.01, { shadow: false });
  // Maceteros y bolardos a los lados del camino.
  for (const dz of [-HALF - 0.2, HALF + 0.2]) {
    block(g, 0.5, 0.26, 0.5, G.lavD, W + 1.9, TOP + 0.13, ez + dz, 0.06);
    block(g, 0.4, 0.2, 0.4, G.grn, W + 1.9, TOP + 0.34, ez + dz, 0.1, { shadow: false });
  }
  for (const dz of [-1.0, 1.0]) cyl(g, 0.07, 0.07, 0.4, G.ora, W + 2.65, TOP + 0.2, ez + dz, { sides: 8 });
}

export function car(g: THREE.Group, x: number, z: number, rot: number, rand: () => number): void {
  const car = new THREE.Group();
  const c = CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)]!;
  block(car, 1.5, 0.2, 0.74, c, 0, 0.22, 0, 0.07);
  block(car, 0.78, 0.17, 0.66, c, -0.06, 0.4, 0, 0.06);
  block(car, 0.74, 0.1, 0.68, G.sky, -0.06, 0.4, 0, 0.04, { shadow: false });
  for (const [wx, wz] of [
    [0.48, 0.34],
    [0.48, -0.34],
    [-0.5, 0.34],
    [-0.5, -0.34],
  ] as const)
    cyl(car, 0.13, 0.13, 0.12, G.ink, wx, 0.13, wz, { rx: Math.PI / 2, sides: 8 });
  block(car, 0.04, 0.05, 0.14, G.yel, 0.76, 0.24, 0.22, 0.01, { shadow: false });
  block(car, 0.04, 0.05, 0.14, G.yel, 0.76, 0.24, -0.22, 0.01, { shadow: false });
  car.position.set(x, TOP, z);
  car.rotation.y = rot;
  g.add(car);
}

export function ambulance(g: THREE.Group, x: number, z: number, rot: number): THREE.Group {
  const a = new THREE.Group();
  block(a, 2.1, 0.62, 0.86, G.wh, 0, 0.42, 0, 0.07);
  block(a, 0.7, 0.4, 0.84, G.wh, 0.88, 0.32, 0, 0.07);
  block(a, 0.3, 0.2, 0.86, G.sky, 1.1, 0.5, 0, 0.04, { shadow: false });
  block(a, 2.14, 0.08, 0.88, G.red, 0, 0.36, 0, 0.02, { shadow: false });
  block(a, 0.34, 0.1, 0.1, G.red, -0.2, 0.52, 0.44, 0.01, { shadow: false });
  block(a, 0.1, 0.34, 0.1, G.red, -0.2, 0.52, 0.44, 0.01, { shadow: false });
  const redBeacon = glow('#ff4f55');
  const blueBeacon = glow('#4e8dff');
  const redLight = block(a, 0.3, 0.08, 0.2, G.red, 0.2, 0.78, -0.2, 0.02, {
    material: redBeacon,
    shadow: false,
  });
  const blueLight = block(a, 0.3, 0.08, 0.2, G.blu, 0.2, 0.78, 0.2, 0.02, {
    material: blueBeacon,
    shadow: false,
  });
  a.userData.emergencyLights = [redLight, blueLight];
  for (const [wx, wz] of [
    [0.75, 0.38],
    [0.75, -0.38],
    [-0.7, 0.38],
    [-0.7, -0.38],
  ] as const)
    cyl(a, 0.15, 0.15, 0.14, G.ink, wx, 0.15, wz, { rx: Math.PI / 2, sides: 8 });
  a.position.set(x, TOP, z);
  a.rotation.y = rot;
  g.add(a);
  return a;
}

export function tree(
  g: THREE.Group,
  x: number,
  z: number,
  rand: () => number,
  max = 9,
  leaves: readonly Grad[] = LEAF,
): void {
  // Más altos que el edificio (muros de 1,05): con el tamaño anterior se leían como arbustos.
  const s = Math.min(max, 1.3 + rand() * 0.8);
  const kind = rand();
  const leaf = leaves[Math.floor(rand() * leaves.length)]!;
  cyl(g, 0.07 * s, 0.1 * s, 0.7 * s, TRUNK, x, BASE + 0.35 * s + 0.2, z, { sides: 6 });
  if (kind < 0.5) {
    // Copa en capas: cinco volúmenes facetados para una silueta más frondosa y natural.
    const crown = new THREE.IcosahedronGeometry(0.46 * s, 1);
    const clusters: [number, number, number, number][] = [
      [0, 1.08, 0, 0.62],
      [-0.31, 1.34, 0.02, 0.43],
      [0.3, 1.38, -0.08, 0.45],
      [-0.08, 1.67, -0.03, 0.4],
      [0.18, 1.1, 0.29, 0.34],
    ];
    for (const [ox, oy, oz, scale] of clusters) {
      const geo = crown.clone();
      geo.scale(scale / 0.46, scale / 0.46, scale / 0.46);
      part(g, geo, leaf, x + ox * s, BASE + oy * s + 0.2, z + oz * s, { ry: rand() * 3 });
    }
    crown.dispose();
  } else {
    // Conífera de tres conos apilados.
    for (let k = 0; k < 3; k++)
      part(
        g,
        new THREE.ConeGeometry((0.62 - k * 0.15) * s, 0.7 * s, 6),
        leaf,
        x,
        BASE + (0.85 + k * 0.45) * s + 0.2,
        z,
        {
          ry: k,
        },
      );
  }
}

export function hedge(g: THREE.Group, x: number, z: number, len: number, h: number): void {
  block(g, len, h, 0.5, GRASS_D, x + len / 2, TOP + h / 2, z, 0.12);
  for (let i = 0; i < len; i += 1.1)
    part(g, new THREE.IcosahedronGeometry(0.34, 0), G.grn, x + i + 0.3, TOP + h + 0.02, z, { shadow: false });
}

export function flowerbed(g: THREE.Group, x: number, z: number, k: number): void {
  block(g, 1.1, 0.12, 0.6, G.brn, x, TOP + 0.08, z, 0.05);
  const cols = [G.pink, G.yel, G.ora, G.red, G.pur] as const;
  block(g, 0.96, 0.035, 0.48, ['#5b9c75', '#367b61'], x, TOP + 0.16, z, 0.025, { shadow: false });
  for (let i = 0; i < 5; i++)
    part(
      g,
      new THREE.IcosahedronGeometry(0.075, 0),
      cols[(k + i) % cols.length]!,
      x - 0.4 + i * 0.2,
      TOP + 0.2,
      z + ((i % 2) - 0.5) * 0.18,
      {
        shadow: false,
      },
    );
}

export function bench(g: THREE.Group, x: number, z: number, rot: number): void {
  const b = new THREE.Group();
  block(b, 0.9, 0.05, 0.3, G.brn, 0, 0.3, 0, 0.02);
  block(b, 0.9, 0.22, 0.05, G.brn, 0, 0.46, -0.14, 0.02);
  for (const s of [-1, 1]) block(b, 0.05, 0.3, 0.26, G.steel, s * 0.38, 0.15, 0, 0.01);
  b.position.set(x, TOP + 0.03, z);
  b.rotation.y = rot;
  g.add(b);
}

export function lampPost(g: THREE.Group, x: number, z: number): void {
  cyl(g, 0.03, 0.04, 1.15, G.steel, x, TOP + 0.58, z, { sides: 6 });
  block(g, 0.2, 0.06, 0.1, G.slate, x, TOP + 1.17, z, 0.02);
  block(g, 0.16, 0.04, 0.07, G.yel, x, TOP + 1.12, z, 0.01, { shadow: false, material: LAMP_MAT });
}

export function busStop(g: THREE.Group, x: number, z: number): void {
  block(g, 1.6, 0.05, 0.6, G.blu, x, TOP + 0.8, z, 0.02);
  for (const s of [-1, 1]) block(g, 0.05, 0.8, 0.05, G.steel, x + s * 0.72, TOP + 0.4, z - 0.2, 0.01);
  block(g, 1.5, 0.5, 0.03, G.sky, x, TOP + 0.5, z - 0.26, 0.01, { shadow: false });
  block(g, 1.1, 0.07, 0.28, G.brn, x, TOP + 0.26, z - 0.08, 0.02);
}

export function sign(g: THREE.Group, x: number, z: number): void {
  cyl(g, 0.03, 0.03, 0.9, G.steel, x, TOP + 0.45, z, { sides: 6 });
  block(g, 0.5, 0.5, 0.06, G.wh, x, TOP + 1.05, z, 0.04);
  block(g, 0.34, 0.1, 0.08, G.red, x, TOP + 1.05, z, 0.01, { shadow: false });
  block(g, 0.1, 0.34, 0.08, G.red, x, TOP + 1.05, z, 0.01, { shadow: false });
}

/** Edificio lejano: bloque con ventanas y a veces tejado a dos aguas. */
export function house(g: THREE.Group, x: number, z: number, R: () => number): void {
  const w = 2.2 + R() * 3;
  const d = 2.2 + R() * 3;
  const h = 1.2 + R() * (R() < 0.25 ? 6 : 2.4);
  const c = HOUSE[Math.floor(R() * HOUSE.length)]!;
  block(g, w, h, d, c, x, BASE + h / 2, z, 0.08);
  if (h < 3)
    part(g, new THREE.ConeGeometry(Math.max(w, d) * 0.78, 0.9, 4), G.ora, x, BASE + h + 0.45, z, {
      ry: Math.PI / 4,
    });
  else block(g, w + 0.15, 0.12, d + 0.15, G.lavD, x, BASE + h + 0.06, z, 0.03);
  const rows = Math.max(1, Math.floor(h / 0.9));
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < 2; k++) {
      const wx = x + (k ? 0.28 : -0.28) * w;
      block(g, 0.34, 0.3, 0.05, G.sky, wx, BASE + 0.55 + r * 0.9, z + d / 2 + 0.01, 0.01, { shadow: false });
    }
}
