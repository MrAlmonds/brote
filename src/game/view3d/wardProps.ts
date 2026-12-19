// Mobiliario propio de cada tipo de planta (geriatría, medicina, cirugía). Mismas primitivas del kit; el origen
// de cada pieza es el suelo y miran a +z. Todo decorativo: no cambia por dónde se camina.

import * as THREE from 'three';
import { G, block, cyl, type Grad } from './kit';

const NS = { shadow: false };

/** Silla de ruedas plegable: asiento, respaldo, ruedas grandes y empuñaduras. */
export function wheelchair(c: Grad = G.blu): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.34, 0.04, 0.34, c, 0, 0.26, 0, 0.02);
  block(g, 0.34, 0.3, 0.04, c, 0, 0.42, -0.17, 0.02);
  for (const s of [-1, 1]) {
    cyl(g, 0.15, 0.15, 0.03, G.ink, s * 0.2, 0.15, -0.04, { rz: Math.PI / 2, sides: 12, shadow: true });
    cyl(g, 0.11, 0.11, 0.034, G.steel, s * 0.2, 0.15, -0.04, { rz: Math.PI / 2, sides: 12 });
    block(g, 0.03, 0.03, 0.24, G.steel, s * 0.17, 0.33, 0.0, 0.01, NS);
    cyl(g, 0.04, 0.04, 0.03, G.ink, s * 0.17, 0.05, 0.19, { rz: Math.PI / 2, sides: 8 });
    block(g, 0.03, 0.03, 0.06, G.ink, s * 0.17, 0.57, -0.2, 0.01, NS);
  }
  return g;
}

/** Andador de cuatro patas con empuñaduras. */
export function walker(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.17, 0.17])
    for (const z of [-0.15, 0.15]) block(g, 0.025, 0.38, 0.025, G.steel, x, 0.19, z, 0.008, NS);
  for (const z of [-0.15, 0.15]) block(g, 0.36, 0.025, 0.03, G.silver, 0, 0.38, z, 0.01, NS);
  block(g, 0.36, 0.02, 0.03, G.steel, 0, 0.16, 0.15, 0.008, NS);
  for (const x of [-0.17, 0.17]) block(g, 0.04, 0.03, 0.05, G.ink, x, 0.39, -0.15, 0.01, NS);
  return g;
}

/** Sillón de descanso con reposabrazos. */
export function armchair(c: Grad): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.5, 0.2, 0.46, c, 0, 0.14, 0.02, 0.06);
  block(g, 0.5, 0.34, 0.12, c, 0, 0.34, -0.2, 0.06);
  for (const s of [-1, 1]) block(g, 0.1, 0.2, 0.42, c, s * 0.3, 0.26, 0.02, 0.04);
  return g;
}

/** Alfombra fina (cuadrada con orla). */
export function rug(w: number, d: number, c: Grad): THREE.Group {
  const g = new THREE.Group();
  block(g, w, 0.012, d, c, 0, 0.008, 0, 0.004, NS);
  block(g, w - 0.18, 0.016, d - 0.18, G.wh, 0, 0.012, 0, 0.003, NS);
  block(g, w - 0.3, 0.02, d - 0.3, c, 0, 0.014, 0, 0.003, NS);
  return g;
}

/** Mesilla de noche con cajón y mesa auxiliar. */
export function locker(c: Grad = G.wh): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.26, 0.3, 0.24, c, 0, 0.17, 0, 0.025);
  block(g, 0.28, 0.025, 0.26, G.lavD, 0, 0.33, 0, 0.01, NS);
  block(g, 0.1, 0.018, 0.012, G.steel, 0, 0.24, 0.125, 0.004, NS);
  block(g, 0.1, 0.018, 0.012, G.steel, 0, 0.12, 0.125, 0.004, NS);
  return g;
}

/** Mesa de quirófano: columna, tablero con almohadilla y campo verde. */
export function orTable(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.5, 0.05, 0.3, G.steel, 0, 0.03, 0, 0.02);
  cyl(g, 0.06, 0.08, 0.2, G.steel, 0, 0.16, 0, { sides: 8, shadow: true });
  block(g, 1.0, 0.06, 0.4, G.silver, 0, 0.29, 0, 0.025);
  block(g, 0.96, 0.04, 0.36, ['#7fd2c2', '#3aa192'], 0, 0.34, 0, 0.02);
  block(g, 0.2, 0.05, 0.3, G.wh, -0.38, 0.39, 0, 0.02);
  return g;
}

/** Lámpara cialítica sobre brazo (se ve desde arriba como un disco con tres focos). */
export function surgicalLamp(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.02, 0.02, 0.4, G.steel, 0, 0.42, 0, { sides: 6 });
  block(g, 0.5, 0.02, 0.03, G.steel, 0.2, 0.62, 0, 0.008, NS);
  cyl(g, 0.15, 0.15, 0.03, G.wh, 0.42, 0.6, 0, { sides: 14, shadow: true });
  for (const [x, z] of [
    [0.36, 0],
    [0.46, 0.05],
    [0.46, -0.05],
  ] as const)
    cyl(g, 0.03, 0.03, 0.034, G.yel, x, 0.6, z, { sides: 8 });
  return g;
}

/** Mesa de instrumental con campo y bandeja. */
export function instrumentTable(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.2, 0.2])
    for (const z of [-0.13, 0.13]) block(g, 0.025, 0.28, 0.025, G.steel, x, 0.14, z, 0.008, NS);
  block(g, 0.52, 0.025, 0.34, G.silver, 0, 0.29, 0, 0.01);
  block(g, 0.44, 0.012, 0.26, ['#7fd2c2', '#3aa192'], 0, 0.31, 0, 0.004, NS);
  for (const [i, x] of [-0.14, -0.05, 0.04, 0.13].entries())
    block(g, 0.02, 0.01, 0.12 + (i % 2) * 0.04, G.steel, x, 0.324, 0, 0.003, NS);
  return g;
}

/** Aparato de anestesia sencillo: carcasa, pantalla y fuelle. */
export function anaesthesiaUnit(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.36, 0.5, 0.3, G.wh, 0, 0.27, 0, 0.03);
  block(g, 0.3, 0.12, 0.2, G.slate, 0, 0.62, -0.02, 0.02);
  block(g, 0.22, 0.08, 0.02, ['#5aa4dd', '#3a7fb8'], 0, 0.64, 0.085, 0.006, NS);
  cyl(g, 0.06, 0.06, 0.16, G.sky, 0.14, 0.4, 0.17, { sides: 8, shadow: true });
  for (const x of [-0.14, 0.14]) block(g, 0.05, 0.05, 0.05, G.ink, x, 0.025, 0.1, 0.015, NS);
  return g;
}

/** Camilla de traslado con barandillas. */
export function gurneyDressing(c: Grad = G.grn): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.42, 0.42])
    for (const z of [-0.13, 0.13]) {
      block(g, 0.035, 0.22, 0.035, G.steel, x, 0.15, z, 0.01, NS);
      block(g, 0.06, 0.05, 0.06, G.ink, x, 0.025, z, 0.02, NS);
    }
  block(g, 1.06, 0.05, 0.38, G.steel, 0, 0.27, 0, 0.018);
  block(g, 1.02, 0.08, 0.35, c, 0, 0.33, 0, 0.035);
  block(g, 0.2, 0.06, 0.28, G.wh, -0.38, 0.39, 0, 0.028);
  return g;
}

/** Atril de suero sencillo junto a la cama (versión corta, sin tubuladura). */
export function ivPole(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.2, 0.03, 0.2, G.steel, 0, 0.02, 0, 0.012, NS);
  block(g, 0.026, 0.72, 0.026, G.steel, 0, 0.38, 0, 0.008);
  block(g, 0.2, 0.024, 0.024, G.steel, 0, 0.74, 0, 0.008, NS);
  block(g, 0.085, 0.14, 0.04, G.sky, -0.075, 0.64, 0, 0.02, NS);
  return g;
}

/** Silla de visita: cuatro patas, asiento y respaldo. */
export function visitorChair(c: Grad): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z] of [
    [-0.15, -0.12],
    [0.15, -0.12],
    [-0.15, 0.14],
    [0.15, 0.14],
  ] as const)
    block(g, 0.035, 0.17, 0.035, G.steel, x, 0.085, z, 0.01, NS);
  block(g, 0.42, 0.08, 0.38, c, 0, 0.21, 0.01, 0.035);
  block(g, 0.42, 0.3, 0.08, c, 0, 0.37, -0.17, 0.035);
  return g;
}

/** Dispensador higiénico de solución hidroalcohólica con pedal, depósito y panel frontal. */
export function sanitizerStand(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.19, 0.19, 0.045, G.steel, 0, 0.025, 0, { sides: 12, shadow: false });
  block(g, 0.075, 0.72, 0.075, G.silver, 0, 0.4, 0, 0.018, NS);
  block(g, 0.29, 0.31, 0.17, G.wh, 0, 0.86, 0, 0.035);
  block(g, 0.22, 0.13, 0.018, G.sky, 0, 0.91, 0.096, 0.012, NS);
  block(g, 0.11, 0.035, 0.02, G.grn, 0, 0.92, 0.11, 0.008, NS);
  block(g, 0.08, 0.04, 0.035, G.steel, 0, 0.69, 0.08, 0.008, NS);
  block(g, 0.18, 0.045, 0.12, G.blu, 0, 0.15, 0.015, 0.012, NS);
  return g;
}

/** Maceta de interior con hojas anchas facetadas para dar calidez a las zonas comunes. */
export function indoorPlant(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.34, 0.25, 0.34, ['#c98e72', '#9c5f4b'], 0, 0.13, 0, 0.055);
  block(g, 0.29, 0.025, 0.29, ['#76543e', '#5b3e31'], 0, 0.265, 0, 0.025, NS);
  const leaf = ['#72bd91', '#39866e'] as const;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.13;
    const z = Math.sin(a) * 0.13;
    const blade = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshLambertMaterial({ color: leaf[0] }),
    );
    blade.scale.set(0.58, 1.55, 0.48);
    blade.position.set(x, 0.48 + (i % 2) * 0.04, z);
    blade.rotation.z = Math.cos(a) * 0.42;
    blade.rotation.x = Math.sin(a) * 0.42;
    blade.castShadow = true;
    g.add(blade);
  }
  return g;
}

/** Monitor multiparámetro compacto de UCI: soporte, carcasa, pantalla y ondas de constantes. */
export function bedsideMonitor(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.055, 0.52, 0.055, G.steel, 0, 0.26, 0, 0.01, NS);
  block(g, 0.34, 0.035, 0.28, G.steel, 0, 0.035, 0, 0.012, NS);
  block(g, 0.34, 0.28, 0.09, G.wh, 0, 0.68, 0, 0.025);
  block(g, 0.27, 0.18, 0.012, ['#253b52', '#172b43'], 0, 0.7, 0.05, 0.008, NS);
  // Trazos de ECG estilizados, sin datos clínicos ni valores ficticios.
  for (const [i, h] of [0.025, 0.025, 0.07, 0.025, 0.025, 0.045, 0.025].entries())
    block(g, 0.025, h, 0.008, ['#73e0b0', '#42b98d'], -0.105 + i * 0.034, 0.69 + h / 2, 0.06, 0.002, NS);
  block(g, 0.09, 0.025, 0.02, G.sky, 0.105, 0.57, 0.055, 0.004, NS);
  return g;
}

/** Panel de cabecero con llamada a enfermería y luz de lectura, para habitaciones de medicina. */
export function headwallPanel(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.48, 0.13, 0.045, G.wh, 0, 0.72, 0, 0.018);
  block(g, 0.13, 0.045, 0.012, G.sky, -0.14, 0.72, 0.028, 0.005, NS);
  block(g, 0.045, 0.045, 0.012, G.grn, 0.02, 0.72, 0.028, 0.006, NS);
  block(g, 0.045, 0.045, 0.012, G.ora, 0.12, 0.72, 0.028, 0.006, NS);
  block(g, 0.28, 0.025, 0.06, G.yel, 0.08, 0.59, 0.01, 0.01, NS);
  return g;
}

/** Marco decorativo con ilustración botánica: humaniza las habitaciones de geriatría. */
export function calmingArt(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.42, 0.34, 0.035, ['#a87961', '#805742'], 0, 0.78, 0, 0.018, NS);
  block(g, 0.34, 0.26, 0.012, ['#f5e8d4', '#e4d3bd'], 0, 0.78, 0.024, 0.008, NS);
  block(g, 0.08, 0.14, 0.008, ['#79b98d', '#4b8c70'], -0.045, 0.77, 0.034, 0.018, NS);
  block(g, 0.08, 0.11, 0.008, ['#e7b66c', '#c88d45'], 0.045, 0.79, 0.034, 0.018, NS);
  block(g, 0.018, 0.15, 0.008, ['#8a6c58', '#684c3d'], 0, 0.71, 0.034, 0.003, NS);
  return g;
}

/** Brazo articulado de lámpara quirúrgica para reforzar la lectura de la zona de intervención. */
export function surgicalWallLight(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.09, 0.08, 0.08, G.steel, 0, 0.78, 0, 0.012, NS);
  block(g, 0.035, 0.035, 0.34, G.steel, 0, 0.75, 0.18, 0.01, NS);
  cyl(g, 0.13, 0.13, 0.035, G.wh, 0, 0.66, 0.34, { sides: 12, shadow: false });
  cyl(g, 0.055, 0.055, 0.04, G.yel, 0, 0.66, 0.34, { sides: 10, shadow: false });
  return g;
}
