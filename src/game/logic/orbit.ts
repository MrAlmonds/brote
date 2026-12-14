// Matemática de la cámara en órbita (perspectiva suave). Pura: números sueltos, sin Three.js ni DOM.
//
// La cámara mira a `target` desde una distancia que se expresa como `zoom`: píxeles por baldosa a la
// altura del objetivo. Así el encuadre se razona en píxeles aunque haya perspectiva.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Area {
  left: number;
  top: number;
  w: number;
  h: number;
}

/** Encuadre completo: ángulos en radianes (acimut desde +z hacia +x; elevación sobre el suelo). */
export interface Shot {
  target: Vec3;
  zoom: number;
  az: number;
  el: number;
}

/** Campo de visión vertical: estrecho, para conservar el aire de maqueta. */
export const FOV = 26;
const TAN = Math.tan((FOV * Math.PI) / 360);
export const rad = (deg: number): number => (deg * Math.PI) / 180;

export const EL_MIN = rad(16);
export const EL_MAX = rad(80);
/** Altura a la que se apoya el objetivo de la cámara cuando nadie la mueve. */
const GROUND = 0.4;

export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const along = (p: Vec3, d: Vec3, k: number): Vec3 => ({
  x: p.x + d.x * k,
  y: p.y + d.y * k,
  z: p.z + d.z * k,
});

/** Ejes de la cámara: `dir` va del objetivo a la cámara; `right` y `up` son los de la pantalla. */
export function axes(az: number, el: number): { dir: Vec3; right: Vec3; up: Vec3 } {
  const [sa, ca, se, ce] = [Math.sin(az), Math.cos(az), Math.sin(el), Math.cos(el)];
  return {
    dir: { x: sa * ce, y: se, z: ca * ce },
    right: { x: ca, y: 0, z: -sa },
    up: { x: -sa * se, y: ce, z: -ca * se },
  };
}

/** Distancia focal en píxeles para una ventana de alto `H`. */
export const focal = (H: number): number => H / (2 * TAN);

/** Diferencia de ángulos por el camino corto. */
export function angleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Acimut más cercano al actual que no se aleja más de `spread` del ideal. */
export function nearestAzimuth(current: number, ideal: number, spread: number): number {
  const d = angleDelta(ideal, current);
  return current + angleDelta(current, ideal + Math.max(-spread, Math.min(spread, d)));
}

/** Posición en la pantalla (px desde el centro, y hacia arriba) y profundidad de un punto. */
export function project(p: Vec3, s: Shot, H: number): { x: number; y: number; depth: number } {
  const { dir, right, up } = axes(s.az, s.el);
  const f = focal(H);
  const v = sub(p, s.target);
  const depth = Math.max(0.1, f / s.zoom - dot(v, dir));
  return { x: (f * dot(v, right)) / depth, y: (f * dot(v, up)) / depth, depth };
}

/** Encuadre que deja el punto `p` en el píxel (sx, sy) con `zoom` px por baldosa en ese punto. */
export function frameAt(
  p: Vec3,
  sx: number,
  sy: number,
  view: { W: number; H: number },
  zoom: number,
  az: number,
  el: number,
): Shot {
  const { right, up } = axes(az, el);
  const target = along(along(p, right, (view.W / 2 - sx) / zoom), up, (sy - view.H / 2) / zoom);
  return { target, zoom, az, el };
}

/** La misma imagen, con el objetivo deslizado por el eje de la cámara hasta ras de suelo. */
export function settle(s: Shot, H: number): Shot {
  const { dir } = axes(s.az, s.el);
  const k = (GROUND - s.target.y) / dir.y;
  const d = focal(H) / s.zoom - k;
  if (d < 1) return s;
  return { ...s, target: along(s.target, dir, k), zoom: focal(H) / d };
}

/** Punto del suelo bajo un píxel (null si el rayo no baja). */
export function groundAt(
  sx: number,
  sy: number,
  s: Shot,
  view: { W: number; H: number },
  y = GROUND,
): Vec3 | null {
  const { dir, right, up } = axes(s.az, s.el);
  const f = focal(view.H);
  const cam = along(s.target, dir, f / s.zoom);
  const ray = along(
    along({ x: -dir.x * f, y: -dir.y * f, z: -dir.z * f }, right, sx - view.W / 2),
    up,
    view.H / 2 - sy,
  );
  if (ray.y >= -1e-3 * f) return null;
  return along(cam, ray, (y - cam.y) / ray.y);
}

/** Encuadre que hace caber la caja [0,w] × [0,height] × [0,d] en una zona de la pantalla. */
export function fitBox(
  size: { w: number; d: number; height: number },
  area: Area,
  view: { W: number; H: number },
  az: number,
  el: number,
  pad: number,
): Shot {
  const corners: Vec3[] = [];
  for (const x of [0, size.w])
    for (const z of [0, size.d]) for (const y of [0, size.height]) corners.push({ x, y, z });
  const { right, up } = axes(az, el);
  let s: Shot = { target: { x: size.w / 2, y: GROUND, z: size.d / 2 }, zoom: 20, az, el };
  const cx = area.left + area.w / 2 - view.W / 2;
  const cy = view.H / 2 - (area.top + area.h / 2);
  for (let i = 0; i < 24; i++) {
    const pts = corners.map((c) => project(c, s, view.H));
    const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
    const [y0, y1] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
    const k = Math.min(
      Math.max(20, area.w - 2 * pad) / (x1 - x0),
      Math.max(20, area.h - 2 * pad) / (y1 - y0),
    );
    const target = along(
      along(s.target, right, ((x0 + x1) / 2 - cx) / s.zoom),
      up,
      ((y0 + y1) / 2 - cy) / s.zoom,
    );
    s = { ...s, target, zoom: s.zoom * Math.pow(k, 0.8) };
  }
  return s;
}

export type WallSide = 'n' | 's' | 'w' | 'e' | 'along-x' | 'along-z';

/** Umbral (componente del vector hacia la cámara) a partir del que cada tipo de muro se recorta. */
function cutThreshold(side: WallSide, az: number): { facing: number; at: number } {
  const x = Math.sin(az);
  const z = Math.cos(az);
  switch (side) {
    case 'n':
      return { facing: -z, at: 0.2 };
    case 's':
      return { facing: z, at: 0.2 };
    case 'w':
      return { facing: -x, at: 0.2 };
    case 'e':
      return { facing: x, at: 0.2 };
    case 'along-x':
      return { facing: Math.abs(z), at: 0.4 };
    case 'along-z':
      return { facing: Math.abs(x), at: 0.6 };
  }
}

/**
 * Cuánto se recorta un muro (0 = entero, 1 = zócalo). Es continuo en el acimut: con un umbral seco los
 * muros saltaban de golpe al girar la cámara y se veían «temblar» en los planos de cine.
 */
export function wallCover(side: WallSide, az: number): number {
  const { facing, at } = cutThreshold(side, az);
  const t = Math.min(1, Math.max(0, (facing - (at - 0.12)) / 0.24));
  return t * t * (3 - 2 * t);
}

/** ¿Se recorta este muro para no tapar las salas? `el` alto = vista casi cenital, no tapa nada. */
export function wallCut(side: WallSide, az: number): boolean {
  return wallCover(side, az) >= 0.5;
}
