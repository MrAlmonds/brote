import type { Group } from 'three';
import { G, block, cyl, LAMP_MAT, GLASS_MAT } from './kit';
import { finish as F } from './palette';
import { areaSplit } from '../../scenarios/common-areas';
import { oval } from './anatomy';

const lit = { material: LAMP_MAT, shadow: false };
const glass = { material: GLASS_MAT, shadow: false };
export function commonFloorColor(level: number, width: number, x: number, z: number) {
  if (z >= 5 && z <= 7) return F.stucco;
  if (level < 0) return x < Math.round(width / 2) ? F.aqua : F.sage;
  const { a, b } = areaSplit(width);
  return x < a ? F.toast : x < b ? F.ice : F.shutter;
}

function cup(g: Group, x: number, y: number, z: number) {
  cyl(g, 0.062, 0.045, 0.116, F.foam, x, y + 0.058, z, { sides: 10 });
  cyl(g, 0.051, 0.051, 0.006, F.hazel, x, y + 0.116, z);
  block(g, 0.058, 0.059, 0.035, F.foam, x + 0.056, y + 0.067, z, 0.01);
}
export function coffeeBar(g: Group) {
  block(g, 4.9, 0.49, 0.79, F.caramel, 4.5, 0.245, 2.5, 0.036);
  for (let i = 0; i < 34; i++) block(g, 0.075, 0.39, 0.028, F.oak, 2.17 + i * 0.141, 0.25, 2.9, 0);
  block(g, 4.99, 0.067, 0.91, F.enamel, 4.5, 0.52, 2.5, 0.02);
  block(g, 4.83, 0.025, 0.035, F.glow, 4.5, 0.452, 2.922, 0, lit);
  // Cafetera de dos grupos, molinillo y vajilla.
  block(g, 0.89, 0.57, 0.38, F.petrol, 2.68, 0.84, 2.32, 0.04);
  block(g, 0.89, 0.18, 0.23, F.cap, 2.68, 1.027, 2.597, 0.025);
  block(g, 0.88, 0.04, 0.24, G.steel, 2.68, 0.58, 2.61, 0.01);
  for (const x of [2.46, 2.88]) {
    cyl(g, 0.083, 0.044, 0.12, G.steel, x, 0.89, 2.61);
    cup(g, x, 0.6, 2.61);
    for (let j = 0; j < 3; j++)
      block(g, 0.046, 0.034, 0.02, F.glow, x - 0.09 + j * 0.09, 1.05, 2.715, 0, lit);
  }
  cyl(g, 0.093, 0.16, 0.31, G.steel, 3.38, 0.71, 2.46);
  cyl(g, 0.158, 0.08, 0.24, F.hazel, 3.38, 0.985, 2.46);
  for (let i = 0; i < 4; i++) cup(g, 3.82, 0.56 + i * 0.07, 2.6);
  // Vitrina refrigerada con bandejas, bollería y fruta.
  for (const x of [4.21, 6.11]) block(g, 0.035, 0.59, 0.69, G.steel, x, 0.85, 2.5, 0);
  for (let j = 0; j < 2; j++) {
    const y = 0.58 + j * 0.26;
    block(g, 1.9, 0.022, 0.63, F.foam, 5.16, y, 2.5, 0);
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 2; k++)
        oval(
          g,
          j ? (i % 2 ? G.red : G.grn) : F.toast,
          4.4 + i * 0.3,
          y + 0.088,
          2.36 + k * 0.265,
          0.116,
          0.077,
          0.102,
          7,
        );
  }
  block(g, 1.94, 0.028, 0.73, F.glass, 5.16, 1.143, 2.5, 0, glass);
  for (const z of [2.16, 2.84]) block(g, 1.94, 0.043, 0.048, F.cap, 5.16, 1.143, z, 0);
  block(g, 1.9, 0.55, 0.018, F.glass, 5.16, 0.846, 2.855, 0, glass);
  block(g, 0.34, 0.26, 0.09, F.cap, 6.54, 0.69, 2.45, 0.016, { rx: -0.32 });
  for (let j = 0; j < 3; j++) {
    const x = 2.9 + 1.39 * j;
    block(g, 1.32, 0.63, 0.08, F.hazel, x, 0.72, 0.7, 0.016);
    for (let k = 0; k < 4; k++) {
      block(g, 0.62 - 0.07 * (k % 2), 0.026, 0.01, F.enamel, x - 0.18, 0.895 - k * 0.11, 0.747, 0);
      block(g, 0.144, 0.026, 0.01, F.toast, x + 0.419, 0.895 - k * 0.11, 0.747, 0);
    }
  }
}
export function lunch(g: Group, x: number, z: number, i: number) {
  cyl(g, 0.41, 0.41, 0.054, F.enamel, x, 0.443, z, { sides: 18 });
  cyl(g, 0.044, 0.066, 0.41, F.cap, x, 0.21, z);
  cyl(g, 0.225, 0.23, 0.036, F.cap, x, 0.02, z, { sides: 12 });
  const c = i % 2 ? F.scrub : F.clay;
  for (const s of [-1, 1]) {
    const cx = x + s * 0.66;
    block(g, 0.42, 0.09, 0.44, c, cx, 0.285, z, 0.038);
    block(g, 0.079, 0.42, 0.44, c, cx + s * 0.19, 0.452, z, 0.03, { rz: -s * 0.12 });
    for (const a of [-1, 1])
      for (const b of [-1, 1]) block(g, 0.035, 0.26, 0.035, F.wood, cx + 0.15 * a, 0.13, z + 0.16 * b, 0);
  }
  cup(g, x + 0.12, 0.47, z + 0.11);
  if (i % 3 !== 1) {
    cyl(g, 0.152, 0.124, 0.026, F.glass, x - 0.145, 0.485, z - 0.05, { sides: 12 });
    oval(g, F.toast, x - 0.145, 0.53, z - 0.05, 0.114, 0.047, 0.062);
  } else {
    cyl(g, 0.06, 0.09, 0.14, F.petrol, x - 0.1, 0.54, z - 0.06);
    oval(g, G.grn, x - 0.1, 0.655, z - 0.06, 0.093, 0.11, 0.09);
  }
}

// Módulos visuales del laboratorio. Todos se apoyan en la misma superficie.
export function labIsland(g: Group, x: number, z: number, k: number) {
  block(g, 2.67, 0.5, 0.78, F.foam, x, 0.25, z, 0.02);
  block(g, 2.8, 0.068, 0.91, F.cap, x, 0.532, z, 0.016);
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const px = x - 0.987 + i * 0.658;
      block(g, 0.634, 0.416, 0.016, i === 0 ? F.scrub : F.ice, px, 0.255, z + side * 0.397, 0);
      block(g, 0.23, 0.018, 0.028, G.steel, px, 0.397, z + side * 0.419, 0);
    }
  const px = x - 0.84;
  if (k % 3 === 0) {
    // Microscopio binocular, base, platina y oculares.
    block(g, 0.55, 0.077, 0.52, F.enamel, px, 0.605, z, 0.028);
    block(g, 0.13, 0.48, 0.168, F.foam, px, 0.845, z - 0.162, 0.035, { rx: 0.19 });
    block(g, 0.435, 0.038, 0.32, F.night, px, 0.793, z + 0.039, 0);
    block(g, 0.25, 0.165, 0.28, G.wh, px, 1.065, z - 0.012, 0.03);
    for (const s of [-1, 1]) {
      cyl(g, 0.051, 0.045, 0.195, F.night, px + s * 0.073, 1.202, z + 0.085, { rx: 0.56 });
      cyl(g, 0.04, 0.027, 0.103, G.steel, px + s * 0.047, 0.933, z + 0.06);
    }
  } else if (k % 3 === 1) {
    block(g, 0.86, 0.39, 0.66, F.enamel, px, 0.765, z, 0.063);
    cyl(g, 0.307, 0.32, 0.054, F.cap, px, 0.978, z, { sides: 18 });
    cyl(g, 0.22, 0.22, 0.025, F.glass, px, 1.01, z, { sides: 16 });
    block(g, 0.34, 0.113, 0.023, F.scrub, px, 0.774, z + 0.33, 0.005);
  } else {
    block(g, 0.88, 0.69, 0.64, F.foam, px, 0.92, z, 0.037);
    block(g, 0.75, 0.34, 0.03, F.petrol, px, 0.89, z + 0.325, 0.01);
    for (let j = 0; j < 3; j++) block(g, 0.6, 0.019, 0.025, F.glass, px, 0.79 + 0.093 * j, z + 0.351, 0);
  }
  block(g, 0.55, 0.105, 0.307, G.steel, x, 0.619, z + 0.108, 0.02);
  for (let i = 0; i < 5; i++)
    for (const dz of [0.042, 0.175]) {
      const tx = x - 0.202 + 0.1 * i;
      cyl(g, 0.033, 0.033, 0.17, F.glass, tx, 0.728, z + dz);
      cyl(g, 0.041, 0.041, 0.053, [G.yel, G.pur, G.red][(i + k) % 3]!, tx, 0.832, z + dz);
    }
  block(g, 0.11, 0.32, 0.095, G.steel, x + 0.83, 0.728, z - 0.2, 0);
  block(g, 0.746, 0.463, 0.076, F.night, x + 0.83, 0.982, z - 0.173, 0.022);
  block(g, 0.68, 0.404, 0.012, F.petrol, x + 0.83, 0.982, z - 0.13, 0);
  for (let i = 0; i < 7; i++)
    block(
      g,
      0.045,
      0.071 + ((i * 3) % 5) * 0.041,
      0.013,
      F.glass,
      x + 0.6 + 0.076 * i,
      0.922,
      z - 0.119,
      0,
      lit,
    );
  block(g, 0.582, 0.033, 0.18, F.ice, x + 0.83, 0.583, z + 0.14, 0.01);
}
export function coldStore(g: Group, x: number, z: number) {
  block(g, 1.09, 1.18, 0.67, F.foam, x, 0.59, z, 0.041);
  block(g, 0.956, 0.92, 0.033, F.cap, x, 0.57, z + 0.343, 0);
  for (let j = 0; j < 4; j++) {
    const y = 0.178 + j * 0.222;
    block(g, 0.87, 0.021, 0.12, G.steel, x, y, z + 0.397, 0);
    for (let i = 0; i < 4; i++)
      block(
        g,
        0.15,
        0.125,
        0.065,
        (i + j) % 2 ? F.glass : F.enamel,
        x - 0.3 + i * 0.2,
        y + 0.075,
        z + 0.396,
        0.005,
      );
  }
  block(g, 0.87, 0.88, 0.025, F.glass, x, 0.57, z + 0.465, 0, glass);
  block(g, 0.035, 0.35, 0.065, F.night, x + 0.455, 0.57, z + 0.445, 0);
  block(g, 0.21, 0.056, 0.032, F.glass, x + 0.278, 1.099, z + 0.336, 0, lit);
}
