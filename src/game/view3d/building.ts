// Las plantas de debajo cuando se mira una planta alta: el bloque del edificio con sus forjados y ventanas,
// la entrada de la planta baja y el hueco del ascensor. Pocas piezas, fundidas en un par de mallas: es solo
// el volumen (lo que pasa dentro de las otras plantas se ve con el ascensor).

import * as THREE from 'three';
import { G, WINDOW_MAT, bake, bakeGlow, block, type Grad } from './kit';
import { STOREY } from '../logic/floors';

const FACADE: Grad = ['#dcd9ec', '#b1adcb'];
const SLAB: Grad = ['#8f8cae', '#6f6c8f'];
const FRAME: Grad = ['#f3f2fa', '#cfcde2'];
const PANE: Grad = ['#cfe6fb', '#86b3e0'];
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
      block(g, w + 2 * m + 0.06, 0.14, d + 2 * m + 0.06, SLAB, w / 2, top - 0.07, d / 2, 0.03, {
        shadow: false,
      });
    const y = top - STOREY * 0.52;
    const ground = i === levels - 1;
    // Ventanas a lo largo de las cuatro fachadas.
    for (let x = 1.2; x < w - 0.8; x += 1.7) {
      for (const z of [-m - 0.01, d + m + 0.01]) {
        if (ground && entrance && Math.abs(x - entrance.x) < 2 && z > d / 2 === entrance.y > d / 2) continue;
        window_(g, x, y, z, 'x');
      }
    }
    for (let z = 1.2; z < d - 0.8; z += 1.7)
      for (const x of [-m - 0.01, w + m + 0.01]) {
        if (ground && entrance && Math.abs(z - entrance.y) < 2 && x > w / 2 === entrance.x > w / 2) continue;
        window_(g, x, y, z, 'z');
      }
  }
  // Entrada de la planta baja: marquesina y puertas de cristal donde el plano tiene su puerta.
  if (entrance) {
    const ex = Math.min(Math.max(entrance.x + 0.5, 0), w);
    const ez = Math.min(Math.max(entrance.y + 0.5, 0), d);
    const onX = entrance.x <= 0 || entrance.x >= w - 1;
    const out = onX ? (entrance.x <= 0 ? -m : w + m) : entrance.y <= 0 ? -m : d + m;
    const y = -H + 0.55;
    if (onX) {
      block(g, 0.06, 1.0, 2.2, PANE, out, y, ez, 0.02, { shadow: false, material: WINDOW_MAT });
      block(g, 0.8, 0.08, 3, G.red, out + (entrance.x <= 0 ? -0.4 : 0.4), -H + 1.2, ez, 0.03);
    } else {
      block(g, 2.2, 1.0, 0.06, PANE, ex, y, out, 0.02, { shadow: false, material: WINDOW_MAT });
      block(g, 3, 0.08, 0.8, G.red, ex, -H + 1.2, out + (entrance.y <= 0 ? -0.4 : 0.4), 0.03);
    }
  }
  bake(g, new Set(), false);
  bakeGlow(g);
  return g;
}

function window_(g: THREE.Group, x: number, y: number, z: number, along: 'x' | 'z'): void {
  const [ww, wd] = along === 'x' ? [1.05, 0.05] : [0.05, 1.05];
  block(g, ww + 0.12, 0.74, wd + 0.02, FRAME, x, y, z, 0.02, { shadow: false });
  block(g, ww, 0.6, wd + 0.04, PANE, x, y, z, 0.015, { shadow: false, material: WINDOW_MAT });
}
