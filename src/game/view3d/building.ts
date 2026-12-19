// Las plantas de debajo cuando se mira una planta alta: el bloque del edificio con sus forjados y ventanas,
// la entrada de la planta baja y el hueco del ascensor. Pocas piezas, fundidas en un par de mallas: es solo
// el volumen (lo que pasa dentro de las otras plantas se ve con el ascensor).

import * as THREE from 'three';
import { finish as F } from './palette';
import { G, LAMP_MAT, WINDOW_MAT, bake, bakeGlow, block, type Grad } from './kit';
import { STOREY } from '../logic/floors';

const FACADE: Grad = [F.stucco, F.stone];
const SLAB: Grad = [F.band, F.canopy];
const FRAME: Grad = [F.white, F.ice];
const PANE: Grad = [F.shutter, F.cap];
/**
 * El bloque acaba dentro del zócalo de la planta que se mira. Si llegara a y = 0 quedaría a la misma altura
 * que las baldosas y las dos caras se pelearían por cada píxel (z-fighting: vetas dentadas en el suelo).
 */
const ROOF = -0.12;

/**
 * Bloque de `levels` plantas bajo la planta que se mira (de y = -levels·STOREY a 0) con la huella del plano
 * (w × d). `entrance` es la puerta del plano: en la planta baja se abre ahí la entrada principal.
 */
export function buildLowerStoreys(
  w: number,
  d: number,
  levels: number,
  entrance: { x: number; y: number } | null,
): THREE.Group {
  const g = new THREE.Group();
  if (levels <= 0) return g;
  const H = levels * STOREY;
  const m = 0.12; // la fachada sobresale un poco del plano
  block(g, w + 2 * m, H + ROOF, d + 2 * m, FACADE, w / 2, (ROOF - H) / 2, d / 2, 0.06, { shadow: false });
  for (let i = 0; i < levels; i++) {
    const top = -i * STOREY;
    // Forjado: una banda oscura entre plantas. El de arriba es el zócalo de la planta que se mira.
    if (i > 0)
      block(g, w + 2 * m + 0.06, 0.073, d + 2 * m + 0.06, SLAB, w / 2, top - 0.04, d / 2, 0.03, {
        shadow: false,
      });
    const y = top - STOREY * 0.52;
    const ground = i === levels - 1;
    // Ventanas a lo largo de las cuatro fachadas.
    for (let x = 1.2; x < w - 0.8; x += 1.7) {
      for (const z of [-m - 0.01, d + m + 0.01]) {
        if (z > d && Math.abs(x - w / 2) < (ground ? 3.15 : 1.55)) continue;
        window_(g, x, y, z, 'x');
        const sign = z > d ? 1 : -1;
        block(g, 1.36, 0.055, 0.28, FRAME, x, y + 0.48, z + sign * 0.1, 0);
        block(g, 0.055, 1.46, 0.14, G.silver, x - 0.72, y, z + sign * 0.035, 0);
        block(g, 1.16, 0.046, 0.19, FRAME, x, y - 0.39, z + sign * 0.06, 0);
        for (let j = 0; j < 1 + ((i + Math.round(x)) % 4); j++)
          block(g, 1.01, 0.024, 0.023, FRAME, x, y + 0.277 - j * 0.06, z + sign * 0.077, 0);
      }
    }
    for (let z = 1.2; z < d - 0.8; z += 1.7)
      for (const x of [-m - 0.01, w + m + 0.01]) {
        if (ground && entrance && Math.abs(z - entrance.y) < 2 && x > w / 2 === entrance.x > w / 2) continue;
        window_(g, x, y, z, 'z');
      }
  }
  // Atrio sur. La marquesina este pertenece a la calle y no se duplica.
  const plaza = new THREE.Group();
  g.add(plaza);
  plaza.position.set(w / 2, -H, d + m);
  block(plaza, 4.7, 1.32, 0.08, F.glow, 0, 0.69, 0.03, 0, { material: LAMP_MAT });
  for (let i = -3; i <= 3; i++) {
    block(plaza, 0.055, 1.38, 0.11, F.cap, i * 0.78, 0.69, 0.07, 0);
    if (i < 3) block(plaza, 0.73, 0.053, 0.016, F.enamel, (i + 0.5) * 0.78, 0.65, 0.09, 0);
  }
  block(plaza, 5.55, 0.13, 2.02, FRAME, 0, 1.39, 1.04, 0.033);
  block(plaza, 5.52, 0.09, 0.11, SLAB, 0, 1.3, 2.02, 0.012);
  for (const s of [-1, 1]) {
    block(plaza, 0.14, 1.41, 0.14, FRAME, s * 2.35, 0.636, 1.78, 0.018);
    block(plaza, 0.34, 0.036, 1.5, F.glow, s * 1.52, 1.31, 1.05, 0, { material: LAMP_MAT });
  }
  const cy = levels > 1 ? H - 0.84 : 0.72;
  if (levels > 1) {
    block(plaza, 2.14, H - 1.48, 0.23, F.stucco, 0, (H + 1.26) / 2, 0.08, 0.014);
    block(plaza, 1.05, 0.31, 0.12, G.red, 0, cy, 0.24, 0.018);
    block(plaza, 0.31, 1.02, 0.13, G.red, 0, cy, 0.24, 0.018);
  }
  for (const a of [0, Math.PI / 2]) block(plaza, 0.88, 0.026, 0.25, G.red, 0, 1.47, 1.04, 0, { ry: a });
  bake(g, new Set(), false);
  bakeGlow(g);
  return g;
}

function window_(g: THREE.Group, x: number, y: number, z: number, along: 'x' | 'z'): void {
  const [ww, wd] = along === 'x' ? [1.05, 0.05] : [0.05, 1.05];
  block(g, ww + 0.12, 0.74, wd + 0.02, FRAME, x, y, z, 0.02, { shadow: false });
  const lit = Math.round(x * 3 + z + y * 5) % 3 !== 0;
  block(g, ww, 0.63, wd + 0.055, lit ? F.glow : PANE, x, y, z, 0, {
    shadow: false,
    material: lit ? LAMP_MAT : WINDOW_MAT,
  });
  const front = along === 'x';
  block(g, front ? 0.035 : 0.13, 0.64, front ? 0.13 : 0.035, FRAME, x, y, z, 0);
  block(g, front ? 1.06 : 0.13, 0.032, front ? 0.13 : 1.06, FRAME, x, y - 0.04, z, 0);
}
