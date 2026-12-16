// Kit de modelado de la vista 3D: paleta, piezas biseladas y pintura con degradado vertical.
//
// Estilo de referencia: diorama isométrico low-poly (serie «Mini» de Kenney, CC0). No se usa ningún
// modelo de terceros: todo se construye aquí con primitivas. Lo que se copia es la receta visual,
// medida en el pack de referencia: cada pieza lleva un degradado vertical (más claro arriba), los
// materiales son mates y sin metal, y la luz es suave.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Pares [arriba, abajo] del degradado de cada color. */
export type Grad = readonly [string, string];

export const G = {
  lav: ['#bdbad5', '#9390ae'],
  lavD: ['#928fad', '#6a6683'],
  ora: ['#ff9d44', '#ff7244'],
  red: ['#fe6d40', '#d0534f'],
  blu: ['#6793d8', '#5755bc'],
  sky: ['#cee6fe', '#6995da'],
  grn: ['#5fc98a', '#1a8368'],
  yel: ['#ffd565', '#eeab3e'],
  skin: ['#f1be98', '#c8825a'],
  skinL: ['#fde3c6', '#f3c997'],
  skinD: ['#af6041', '#835442'],
  skinM: ['#dca777', '#b27a50'],
  skinDD: ['#8a5238', '#62392c'],
  brn: ['#ef966b', '#b16142'],
  choc: ['#8d5a48', '#5a3730'],
  ginger: ['#e0814a', '#b4552f'],
  silver: ['#d6d5e4', '#a3a2bb'],
  grnD: ['#3aa882', '#177058'],
  purD: ['#8a5cd0', '#4a2e9a'],
  yelD: ['#e8b445', '#c98f2e'],
  mask: ['#c9e8f4', '#93c5de'],
  ink: ['#474751', '#343438'],
  slate: ['#545767', '#3b3d49'],
  steel: ['#858aa0', '#626277'],
  wh: ['#fdfdfe', '#bcbcd4'],
  peri: ['#c4cdf5', '#767c94'],
  pur: ['#a677e7', '#5c39b8'],
  pink: ['#f4c7f0', '#d69bdb'],
  /** Mantas y colchas: gris azulado apagado, para que el naranja, el rojo y el verde queden para los estados. */
  quilt: ['#d3dbef', '#8e98bb'],
} as const satisfies Record<string, Grad>;

export const BG = '#4b4a5c';

const ca = new THREE.Color();
const cb = new THREE.Color();
const cc = new THREE.Color();

/** Pinta la geometría con un degradado vertical entre sus extremos (en sus coordenadas locales). */
export function paint(geo: THREE.BufferGeometry, g: Grad | string): THREE.BufferGeometry {
  const [top, bottom] = typeof g === 'string' ? [g, g] : g;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const y0 = bb.min.y;
  const dy = Math.max(1e-4, bb.max.y - y0);
  const pos = geo.attributes.position!;
  const col = new Float32Array(pos.count * 3);
  ca.set(top);
  cb.set(bottom);
  for (let i = 0; i < pos.count; i++) {
    cc.copy(cb).lerp(ca, (pos.getY(i) - y0) / dy);
    col[i * 3] = cc.r;
    col[i * 3 + 1] = cc.g;
    col[i * 3 + 2] = cc.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Caja con las aristas redondeadas (el bisel es la seña del estilo). */
export function box(w: number, h: number, d: number, r = 0.04): THREE.BufferGeometry {
  const rr = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
  // Un bisel menor de 1,4 cm no se ve desde la cámara: se ahorra el 95 % de los triángulos de la pieza.
  return rr >= BEVEL_MIN ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d);
}

const BEVEL_MIN = 0.014;

/** Material común: mate puro. Lambert se ve igual que un PBR sin brillo y cuesta mucho menos en móviles. */
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowCache = new Map<string, THREE.MeshStandardMaterial>();

/** Material que brilla un poco (indicadores, LED, selección). */
export function glow(color: string, opacity = 1): THREE.MeshStandardMaterial {
  const k = `${color}|${opacity}`;
  let m = glowCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      emissive: color,
      emissiveIntensity: 0.45,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    glowCache.set(k, m);
  }
  return m;
}

/** Piezas que cambian con la luz del día (las ajusta Lighting): cristales y lámparas de cabecero. */
export const WINDOW_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.4,
  emissive: '#9cc6f2',
  emissiveIntensity: 0.25,
});
export const LAMP_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.6,
  emissive: '#ffcf70',
  emissiveIntensity: 0.2,
});

/**
 * Halo de las pantallas de los monitores: aditivo, sin textura (un rectángulo de bordes suaves sale de la
 * geometría con color por vértice). Lighting gobierna la opacidad: se nota de noche y desaparece de día.
 */
export const SCREEN_GLOW_MAT = new THREE.MeshBasicMaterial({
  color: '#8fd8ff',
  vertexColors: true,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

/** Plano del halo: centro brillante y borde a negro (en aditivo, el negro no suma nada). */
export function screenGlowGeometry(w: number, h: number): THREE.BufferGeometry {
  const xs = [-w / 2, -w / 4, w / 4, w / 2];
  const ys = [-h / 2, -h / 4, h / 4, h / 2];
  const pos: number[] = [];
  const col: number[] = [];
  for (const y of ys)
    for (const x of xs) {
      pos.push(x, y, 0);
      const inner = Math.abs(x) < w / 2 && Math.abs(y) < h / 2 ? 1 : 0;
      col.push(inner, inner, inner);
    }
  const idx: number[] = [];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const a = j * 4 + i;
      idx.push(a, a + 1, a + 5, a, a + 5, a + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Hojas de cristal de las puertas correderas: translúcidas y compartidas (se funden en una sola malla). */
export const GLASS_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.25,
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
  emissive: '#9cc6f2',
  emissiveIntensity: 0.12,
});

export interface PartOpts {
  rx?: number;
  ry?: number;
  rz?: number;
  shadow?: boolean;
  material?: THREE.Material;
}

/** Añade una pieza pintada a un grupo. */
export function part(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  g: Grad | string,
  x: number,
  y: number,
  z: number,
  o: PartOpts = {},
): THREE.Mesh {
  const m = new THREE.Mesh(paint(geo, g), o.material ?? MAT);
  m.position.set(x, y, z);
  m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  m.castShadow = o.shadow !== false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Atajo: caja biselada pintada. */
export function block(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  g: Grad | string,
  x: number,
  y: number,
  z: number,
  r = 0.04,
  o: PartOpts = {},
): THREE.Mesh {
  return part(parent, box(w, h, d, r), g, x, y, z, o);
}

/** Cilindro (postes, bolsas, ruedas, botellas) con pocas caras, pintado con el degradado. */
export function cyl(
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  h: number,
  g: Grad | string,
  x: number,
  y: number,
  z: number,
  o: PartOpts & { sides?: number } = {},
): THREE.Mesh {
  return part(parent, new THREE.CylinderGeometry(rTop, rBottom, h, o.sides ?? 7), g, x, y, z, {
    shadow: false,
    ...o,
  });
}

/** Tubo suave por una lista de puntos (barandillas, goteros, tubuladuras). */
export function tube(
  parent: THREE.Object3D,
  pts: readonly [number, number, number][],
  radius: number,
  g: Grad | string,
  o: { segments?: number; radial?: number } = {},
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const seg = o.segments ?? Math.max(8, pts.length * 6);
  return part(parent, new THREE.TubeGeometry(curve, seg, radius, o.radial ?? 5), g, 0, 0, 0, {
    shadow: false,
  });
}

/** Libera geometrías y texturas de un árbol de objetos (los materiales compartidos se quedan). */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.geometry.dispose();
    const s = o as THREE.Sprite;
    if (s.isSprite) s.material.map?.dispose();
  });
}

/**
 * Funde en dos mallas (con y sin sombra) todas las piezas de un grupo que usan el material común. El
 * mobiliario fijo son cientos de piezas: así se dibuja en un par de llamadas. Los subárboles de `keep`
 * (lo que se mueve o se oculta por separado) no se tocan. Con `cast` definido todo va a una sola malla (con
 * sombra o sin ella): ahorra una llamada de dibujo por pieza pequeña.
 */
export function bake(
  root: THREE.Object3D,
  keep: ReadonlySet<THREE.Object3D> = new Set(),
  cast?: boolean,
): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const geos: Record<'shadow' | 'flat', THREE.BufferGeometry[]> = { shadow: [], flat: [] };
  const done: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D): void => {
    if (keep.has(o)) return;
    for (const c of o.children) visit(c);
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.material !== MAT) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    geos[(cast ?? m.castShadow) ? 'shadow' : 'flat'].push(g);
    done.push(m);
  };
  visit(root);
  for (const m of done) {
    m.geometry.dispose();
    m.removeFromParent();
  }
  for (const kind of ['shadow', 'flat'] as const) {
    if (geos[kind].length === 0) continue;
    const mesh = new THREE.Mesh(mergeGeometries(geos[kind], false), MAT);
    mesh.castShadow = kind === 'shadow';
    mesh.receiveShadow = true;
    root.add(mesh);
    for (const g of geos[kind]) g.dispose();
  }
}

/**
 * Funde en una sola malla por material las piezas que brillan (cristales, lámparas): cada una se
 * dibujaba aparte. Los materiales se comparten, así que Lighting sigue gobernándolas.
 */
export function bakeGlow(root: THREE.Object3D, keep: ReadonlySet<THREE.Object3D> = new Set()): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const by = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  const skipped = (o: THREE.Object3D | null): boolean => !!o && (keep.has(o) || skipped(o.parent));
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (skipped(o)) return;
    if (!m.isMesh || (m.material !== LAMP_MAT && m.material !== WINDOW_MAT && m.material !== GLASS_MAT))
      return;
    const entry = by.get(m.material) ?? { geos: [], meshes: [] };
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    entry.geos.push(g);
    entry.meshes.push(m);
    by.set(m.material, entry);
  });
  for (const [material, { geos, meshes }] of by) {
    for (const m of meshes) {
      m.geometry.dispose();
      m.removeFromParent();
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), material);
    mesh.receiveShadow = true;
    root.add(mesh);
    for (const g of geos) g.dispose();
  }
}
