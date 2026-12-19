// Dispositivos y mobiliario sanitario del diorama: cada función devuelve un grupo con el origen en el suelo
// y el frente hacia +z. Todo son primitivas biseladas del kit; sin texto: solo formas y pictogramas.
// Los grupos se funden luego con bake() (models.ts), así que aquí no importa cuántas piezas lleven.

import * as THREE from 'three';
import { G, LAMP_MAT, block, cyl, tube, type Grad } from './kit';

const NS = { shadow: false };
const SCREEN = '#5aa4dd';
const TAU = Math.PI * 2;

/** Rueda de carro: un cilindro corto tumbado. */
function wheel(g: THREE.Object3D, x: number, y: number, z: number, r = 0.028): void {
  cyl(g, r, r, 0.03, G.ink, x, y, z, { rz: Math.PI / 2, sides: 6 });
}

/** Cruz de cinco brazos con ruedas (soporte de suero, monitor). */
function star(g: THREE.Object3D, reach: number, wheels = true): void {
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    block(g, reach, 0.022, 0.034, G.steel, (Math.cos(a) * reach) / 2, 0.04, (Math.sin(a) * reach) / 2, 0, {
      ry: -a,
      shadow: false,
    });
    if (wheels) wheel(g, Math.cos(a) * reach, 0.022, Math.sin(a) * reach, 0.022);
  }
  block(g, 0.05, 0.04, 0.05, G.steel, 0, 0.05, 0, 0.01, NS);
}

// ── Pictogramas (sin texto) ─────────────────────────────────────────────────

export type PictoKind = 'hands' | 'person' | 'plus' | 'arrow' | 'box' | 'hazard' | 'drop';

/** Placa cuadrada con un pictograma de formas blancas. La placa mira a +z y mide `size` de lado. */
export function pictogram(kind: PictoKind, size = 0.2): THREE.Group {
  const g = new THREE.Group();
  const plate: Record<PictoKind, Grad> = {
    hands: G.grn,
    person: G.blu,
    plus: G.grn,
    arrow: G.blu,
    box: G.ora,
    hazard: G.yel,
    drop: G.sky,
  };
  block(g, 0.2, 0.2, 0.025, plate[kind], 0, 0, 0, 0.03, NS);
  const w = (bw: number, bh: number, x: number, y: number, o: { rz?: number; ink?: boolean } = {}): void => {
    block(g, bw, bh, 0.014, o.ink ? G.ink : G.wh, x, y, 0.016, 0.004, { shadow: false, rz: o.rz ?? 0 });
  };
  if (kind === 'hands') {
    w(0.08, 0.07, 0, -0.035);
    for (const x of [-0.03, -0.01, 0.01, 0.03])
      w(0.016, 0.06, x, 0.03 + (x === -0.01 || x === 0.01 ? 0.008 : 0));
    w(0.016, 0.05, -0.058, -0.005, { rz: 0.7 });
  } else if (kind === 'person') {
    cyl(g, 0.026, 0.026, 0.014, G.wh, 0, 0.055, 0.016, { rx: Math.PI / 2, sides: 8 });
    w(0.09, 0.075, 0, -0.01);
    w(0.03, 0.06, -0.025, -0.07);
    w(0.03, 0.06, 0.025, -0.07);
  } else if (kind === 'plus') {
    w(0.1, 0.034, 0, 0);
    w(0.034, 0.1, 0, 0);
  } else if (kind === 'arrow') {
    w(0.1, 0.03, -0.015, 0);
    w(0.06, 0.026, 0.035, 0.026, { rz: -0.8 });
    w(0.06, 0.026, 0.035, -0.026, { rz: 0.8 });
  } else if (kind === 'box') {
    w(0.1, 0.08, 0, -0.01);
    w(0.11, 0.025, 0, 0.045);
    w(0.025, 0.08, 0, -0.01, { ink: true });
  } else if (kind === 'hazard') {
    cyl(g, 0.085, 0.085, 0.014, G.ink, 0, -0.005, 0.016, { rx: Math.PI / 2, rz: Math.PI, sides: 3 });
    cyl(g, 0.055, 0.055, 0.014, G.yel, 0, -0.01, 0.024, { rx: Math.PI / 2, rz: Math.PI, sides: 3 });
    w(0.018, 0.04, 0, 0.0, { ink: true });
    w(0.018, 0.018, 0, -0.04, { ink: true });
  } else {
    // Gota
    w(0.05, 0.05, 0, -0.01, { rz: Math.PI / 4 });
    w(0.06, 0.06, 0, -0.025);
  }
  g.scale.setScalar(size / 0.2);
  return g;
}

// ── Soportes de suero y bombas ──────────────────────────────────────────────

/** Soporte de suero con dos bolsas, cámara de goteo, dos bombas de infusión y la línea hasta `lineTo`. */
export function ivStand(lineTo?: readonly [number, number, number]): THREE.Group {
  const g = new THREE.Group();
  star(g, 0.17);
  cyl(g, 0.011, 0.011, 0.9, G.steel, 0, 0.48, 0, { sides: 6 });
  block(g, 0.2, 0.02, 0.03, G.steel, 0, 0.94, 0, 0, NS);
  for (const [x, c, label] of [
    [-0.08, G.sky, G.yel],
    [0.08, G.sky, G.grn],
  ] as const) {
    block(g, 0.008, 0.04, 0.008, G.steel, x, 0.915, 0, 0, NS);
    block(g, 0.09, 0.14, 0.036, c, x, 0.83, 0, 0.032);
    block(g, 0.064, 0.04, 0.012, label, x, 0.84, 0.021, 0.004, NS);
    block(g, 0.022, 0.02, 0.02, G.ink, x, 0.752, 0, 0.004, NS);
  }
  cyl(g, 0.016, 0.016, 0.075, G.wh, -0.08, 0.7, 0, { sides: 6 });
  // Bombas de infusión: se abrazan al poste.
  for (const [y, tint] of [
    [0.5, G.wh],
    [0.62, G.peri],
  ] as const) {
    block(g, 0.04, 0.05, 0.03, G.steel, 0, y, 0, 0.008, NS);
    block(g, 0.15, 0.1, 0.11, tint, 0, y, 0.07, 0.025);
    block(g, 0.1, 0.045, 0.01, G.slate, 0, y + 0.012, 0.127, 0.005, NS);
    block(g, 0.08, 0.02, 0.008, SCREEN, 0, y + 0.012, 0.133, 0.003, NS);
    block(g, 0.016, 0.016, 0.01, G.grn, -0.045, y - 0.032, 0.127, 0.004, NS);
    block(g, 0.016, 0.016, 0.01, G.ora, 0.045, y - 0.032, 0.127, 0.004, NS);
  }
  const to = lineTo ?? ([0.12, 0.36, 0.28] as const);
  tube(
    g,
    [
      [-0.08, 0.66, 0],
      [-0.07, 0.56, 0.12],
      [0, 0.44, 0.17],
      [to[0] * 0.5, 0.4, to[2] * 0.7],
      [to[0], to[1], to[2]],
    ],
    0.006,
    G.wh,
    { segments: 16, radial: 4 },
  );
  return g;
}

// ── Respirador ──────────────────────────────────────────────────────────────

/** Respirador sobre su carro: pantalla con curva, mandos, humidificador con placa calefactora y dos conexiones. */
export function ventilator(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.28, 0.04, 0.24, G.steel, 0, 0.06, 0, 0.012, NS);
  for (const x of [-0.11, 0.11])
    for (const z of [-0.09, 0.09]) {
      wheel(g, x, 0.025, z);
    }
  block(g, 0.05, 0.2, 0.05, G.steel, 0, 0.18, -0.05, 0.012, NS);
  block(g, 0.25, 0.22, 0.2, G.wh, 0, 0.38, 0, 0.045);
  block(g, 0.25, 0.04, 0.2, G.lav, 0, 0.5, 0, 0.02, NS);
  block(g, 0.18, 0.11, 0.014, G.slate, 0, 0.42, 0.103, 0.01, NS);
  block(g, 0.15, 0.012, 0.01, '#61cb8b', 0, 0.43, 0.112, 0.003, NS);
  block(g, 0.07, 0.012, 0.01, '#ffc044', -0.04, 0.4, 0.112, 0.003, NS);
  block(g, 0.04, 0.05, 0.01, '#6794d9', 0.05, 0.4, 0.112, 0.003, NS);
  for (const x of [-0.07, 0, 0.07])
    cyl(g, 0.017, 0.017, 0.025, G.ink, x, 0.325, 0.108, { rx: Math.PI / 2, sides: 8 });
  block(g, 0.2, 0.02, 0.02, G.steel, 0, 0.29, 0.106, 0.006, NS);
  // Conexiones del circuito (inspiración y espiración).
  for (const x of [-0.05, 0.05]) cyl(g, 0.016, 0.016, 0.04, G.steel, x, 0.53, 0.0, { sides: 6 });
  // Humidificador con su placa calefactora.
  block(g, 0.1, 0.04, 0.1, G.slate, 0.185, 0.3, 0.0, 0.015);
  cyl(g, 0.036, 0.036, 0.11, G.sky, 0.185, 0.375, 0.0, { sides: 8 });
  block(g, 0.05, 0.012, 0.01, G.sky, 0.185, 0.37, 0.04, 0.003, NS);
  cyl(g, 0.014, 0.014, 0.04, G.steel, 0.185, 0.45, 0.0, { sides: 6 });
  return g;
}

/**
 * Circuito del respirador: tubo corto del puerto de inspiración al humidificador, tubo inspiratorio hasta la
 * pieza en Y y tubo espiratorio de vuelta al puerto de espiración. Acaba en una mascarilla sobre la cara.
 */
export function ventCircuit(g: THREE.Object3D, to: readonly [number, number, number]): void {
  const hum: [number, number, number] = [0.185, 0.47, 0];
  const lerp = (
    a: readonly number[],
    b: readonly number[],
    t: number,
    lift: number,
  ): [number, number, number] => [
    a[0]! + (b[0]! - a[0]!) * t,
    a[1]! + (b[1]! - a[1]!) * t + lift,
    a[2]! + (b[2]! - a[2]!) * t,
  ];
  tube(g, [[-0.05, 0.53, 0], [0.0, 0.62, 0], hum], 0.012, G.sky, { segments: 10, radial: 5 });
  tube(
    g,
    [hum, lerp(hum, to, 0.35, 0.1), lerp(hum, to, 0.7, 0.08), [to[0] + 0.015, to[1], to[2]]],
    0.014,
    G.sky,
    {
      segments: 18,
      radial: 5,
    },
  );
  const exp: [number, number, number] = [0.05, 0.53, 0];
  tube(
    g,
    [exp, lerp(exp, to, 0.35, 0.16), lerp(exp, to, 0.7, 0.1), [to[0] - 0.015, to[1], to[2]]],
    0.014,
    G.peri,
    {
      segments: 18,
      radial: 5,
    },
  );
  // Pieza en Y y mascarilla facial.
  block(g, 0.045, 0.025, 0.035, G.steel, to[0], to[1] + 0.01, to[2], 0.012, NS);
  block(g, 0.068, 0.032, 0.056, G.sky, to[0], to[1] - 0.025, to[2] + 0.02, 0.025, NS);
}

// ── Monitor de cabecera ─────────────────────────────────────────────────────

/** Monitor sobre poste con brazo articulado, módulo de parámetros y barra de alarma. */
export function monitorStand(): THREE.Group {
  const g = new THREE.Group();
  star(g, 0.11, true);
  cyl(g, 0.014, 0.014, 0.5, G.steel, 0, 0.3, -0.08, { sides: 6 });
  block(g, 0.04, 0.04, 0.04, G.steel, 0, 0.55, -0.08, 0.01, NS);
  block(g, 0.05, 0.03, 0.1, G.steel, 0, 0.58, -0.04, 0.01, NS);
  block(g, 0.27, 0.21, 0.075, G.slate, 0, 0.62, 0, 0.03);
  block(g, 0.11, 0.022, 0.05, G.wh, 0, 0.738, 0, 0.008, NS);
  block(g, 0.07, 0.055, 0.05, G.wh, 0.17, 0.6, -0.01, 0.014, NS);
  block(g, 0.02, 0.02, 0.012, '#61cb8b', 0.17, 0.612, 0.018, 0.004, NS);
  tube(
    g,
    [
      [0.17, 0.57, -0.01],
      [0.2, 0.4, 0.05],
      [0.13, 0.31, 0.07],
      [0.038, 0.38, 0],
      [0, 0.41, -0.08],
    ],
    0.005,
    G.ink,
    { segments: 10, radial: 4 },
  );
  return g;
}

// ── Carros ──────────────────────────────────────────────────────────────────

/** Carro de precauciones de contacto: tres baldas con batas, cajas de guantes y mascarillas, y bolsa de residuos. */
export function contactCart(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.14, 0.14])
    for (const z of [-0.1, 0.1]) {
      block(g, 0.02, 0.5, 0.02, G.steel, x, 0.27, z, 0, NS);
      wheel(g, x, 0.025, z, 0.022);
    }
  for (const y of [0.07, 0.25, 0.43]) block(g, 0.32, 0.025, 0.24, G.yel, 0, y, 0, 0.01);
  // Pila de batas dobladas con su pliegue.
  for (let i = 0; i < 3; i++) block(g, 0.2, 0.034, 0.16, G.yel, -0.04, 0.1 + i * 0.034, 0, 0.012, NS);
  block(g, 0.2, 0.008, 0.01, G.yelD, -0.04, 0.15, 0.081, 0.002, NS);
  block(g, 0.07, 0.07, 0.12, G.yelD, 0.1, 0.12, 0, 0.012, NS);
  // Guantes (cajas azules) y mascarillas.
  for (const [x, z] of [
    [-0.08, 0.04],
    [0.0, 0.04],
  ] as const) {
    block(g, 0.07, 0.09, 0.1, G.blu, x, 0.31, z, 0.012);
    block(g, 0.04, 0.03, 0.006, G.wh, x, 0.32, z + 0.052, 0.003, NS);
  }
  block(g, 0.09, 0.07, 0.13, G.mask, 0.09, 0.3, 0.0, 0.012);
  block(g, 0.04, 0.012, 0.006, G.wh, 0.09, 0.31, 0.068, 0.003, NS);
  // Balda de arriba: bote de gel y gafas.
  cyl(g, 0.026, 0.026, 0.1, G.grn, -0.08, 0.5, 0.0, { sides: 8, shadow: true });
  block(g, 0.016, 0.02, 0.02, G.wh, -0.08, 0.56, 0.0, 0.004, NS);
  block(g, 0.1, 0.03, 0.06, G.sky, 0.07, 0.468, 0.02, 0.01, NS);
  // Bata colgada del lateral.
  block(g, 0.03, 0.2, 0.15, G.yel, 0.185, 0.3, 0, 0.012);
  block(g, 0.02, 0.02, 0.06, G.steel, 0.17, 0.41, 0, 0.005, NS);
  return g;
}

/** Contenedor de residuos biosanitarios con tapa de pedal y pictograma de riesgo: donde se tira el EPI. */
export function biohazardBin(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.2, 0.28, 0.18, G.yel, 0, 0.155, 0, 0.03);
  block(g, 0.21, 0.035, 0.19, G.red, 0, 0.31, 0, 0.012);
  block(g, 0.07, 0.014, 0.05, G.ink, 0, 0.012, 0.11, 0.005, NS);
  const p = pictogram('hazard', 0.09);
  p.position.set(0, 0.17, 0.092);
  g.add(p);
  return g;
}

/**
 * Carro de limpieza: cubos azul (agua limpia) y rojo (agua sucia) con escurridor, pulverizadores, bayetas
 * y bolsa de residuos colgada.
 */
export function cleaningCart(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.2, 0.2]) for (const z of [-0.12, 0.12]) wheel(g, x, 0.025, z, 0.024);
  block(g, 0.48, 0.03, 0.3, G.slate, 0, 0.06, 0, 0.012);
  cyl(g, 0.085, 0.075, 0.14, G.blu, -0.12, 0.15, 0.02, { sides: 9, shadow: true });
  cyl(g, 0.085, 0.075, 0.14, G.red, 0.06, 0.15, 0.02, { sides: 9, shadow: true });
  block(g, 0.1, 0.08, 0.1, G.steel, 0.06, 0.25, 0.02, 0.015);
  // Mástil con balda: pulverizadores y bayetas de colores.
  block(g, 0.03, 0.5, 0.03, G.steel, 0.2, 0.31, -0.1, 0.008, NS);
  block(g, 0.18, 0.02, 0.14, G.slate, 0.16, 0.5, -0.06, 0.008);
  for (const [i, c] of [G.grn, G.sky].entries()) {
    cyl(g, 0.022, 0.022, 0.09, c, 0.1 + i * 0.06, 0.555, -0.06, { sides: 7, shadow: true });
    block(g, 0.02, 0.03, 0.035, G.wh, 0.1 + i * 0.06, 0.615, -0.05, 0.005, NS);
  }
  for (const [i, c] of [G.blu, G.yel, G.red].entries())
    block(g, 0.07, 0.012, 0.06, c, 0.15 + (i - 1) * 0.02, 0.52 + i * 0.012, 0.03, 0.004, NS);
  // Bolsa de residuos en el aro del costado.
  block(g, 0.03, 0.03, 0.2, G.steel, -0.25, 0.36, 0, 0.006, NS);
  block(g, 0.04, 0.26, 0.18, G.ink, -0.27, 0.22, 0, 0.04);
  return g;
}

let uvMat: THREE.MeshBasicMaterial | null = null;

/** Equipo de desinfección por luz ultravioleta: columna con tubos que brillan y base con ruedas. */
export function uvTower(): THREE.Group {
  const g = new THREE.Group();
  star(g, 0.14, true);
  block(g, 0.16, 0.08, 0.16, G.slate, 0, 0.1, 0, 0.03);
  block(g, 0.05, 0.62, 0.05, G.steel, 0, 0.45, 0, 0.012);
  block(g, 0.14, 0.04, 0.14, G.slate, 0, 0.78, 0, 0.02);
  uvMat ??= new THREE.MeshBasicMaterial({ color: '#c9b8ff' });
  const tubeGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const m = new THREE.Mesh(tubeGeo, uvMat);
    m.position.set(Math.cos(a) * 0.055, 0.46, Math.sin(a) * 0.055);
    g.add(m);
  }
  return g;
}

/** Carro de paros: cajones rojos con tiradores, desfibrilador encima y bala de oxígeno. */
export function crashCart(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.4, 0.4, 0.3, G.red, 0, 0.26, 0, 0.04);
  for (const x of [-0.16, 0.16]) for (const z of [-0.11, 0.11]) wheel(g, x, 0.028, z, 0.028);
  for (const [i, y] of [0.14, 0.23, 0.32, 0.41].entries()) {
    block(g, 0.34, 0.07, 0.014, G.wh, 0, y + 0.04, 0.153, 0.008, NS);
    block(g, 0.12, 0.014, 0.02, G.steel, 0, y + 0.06, 0.163, 0.005, NS);
    if (i === 0) block(g, 0.05, 0.03, 0.012, G.yel, -0.12, y + 0.04, 0.16, 0.003, NS);
  }
  block(g, 0.44, 0.04, 0.34, G.wh, 0, 0.47, 0, 0.018);
  // Desfibrilador: cuerpo, pantalla, palas y cable.
  block(g, 0.24, 0.1, 0.22, G.slate, 0, 0.54, 0, 0.03);
  block(g, 0.12, 0.06, 0.012, SCREEN, -0.03, 0.55, 0.112, 0.004, NS);
  block(g, 0.05, 0.05, 0.012, G.red, 0.07, 0.55, 0.112, 0.012, NS);
  block(g, 0.2, 0.02, 0.04, G.steel, 0, 0.6, 0, 0.008, NS);
  tube(
    g,
    [
      [0.1, 0.52, 0.1],
      [0.2, 0.5, 0.2],
      [0.17, 0.5, 0.15],
    ],
    0.007,
    G.ink,
    { segments: 8, radial: 4 },
  );
  // Bala de oxígeno en el lateral y asa de empuje.
  cyl(g, 0.04, 0.04, 0.34, G.grn, 0.25, 0.28, -0.05, { sides: 8, shadow: true });
  cyl(g, 0.016, 0.016, 0.03, G.steel, 0.25, 0.47, -0.05, { sides: 6 });
  block(g, 0.4, 0.025, 0.025, G.steel, 0, 0.5, -0.17, 0.008, NS);
  for (const x of [-0.18, 0.18]) block(g, 0.02, 0.06, 0.02, G.steel, x, 0.48, -0.17, 0.004, NS);
  return g;
}

/** Carro de ropa: marco con una gran bolsa de tela (blanca limpia o gris sucia con franja roja). */
export function linenCart(dirty: boolean): THREE.Group {
  const g = new THREE.Group();
  const bag: Grad = dirty ? ['#b9b7c9', '#8c8aa6'] : G.wh;
  for (const x of [-0.19, 0.19])
    for (const z of [-0.14, 0.14]) {
      block(g, 0.02, 0.4, 0.02, G.steel, x, 0.23, z, 0, NS);
      wheel(g, x, 0.025, z, 0.024);
    }
  block(g, 0.42, 0.025, 0.32, G.steel, 0, 0.07, 0, 0.01, NS);
  block(g, 0.4, 0.3, 0.3, bag, 0, 0.28, 0, 0.07);
  block(g, 0.42, 0.04, 0.32, dirty ? G.steel : G.sky, 0, 0.44, 0, 0.02);
  block(g, 0.3, 0.05, 0.1, bag, 0, 0.48, 0.02, 0.03, { ry: 0.2, shadow: false });
  block(g, 0.42, 0.045, 0.012, dirty ? G.red : G.blu, 0, 0.25, 0.155, 0.004, NS);
  return g;
}

// ── Contenedores y dispensadores ────────────────────────────────────────────

/** Contenedor de cortopunzantes: cuerpo rojo, tapa amarilla con boca y soporte. */
export function sharpsBin(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.13, 0.04, 0.02, G.steel, 0, 0.0, -0.04, 0.005, NS);
  block(g, 0.12, 0.15, 0.1, G.red, 0, 0.0, 0.0, 0.025);
  block(g, 0.13, 0.03, 0.11, G.yel, 0, 0.09, 0.0, 0.012);
  block(g, 0.07, 0.012, 0.02, G.ink, 0, 0.1, 0.03, 0.004, NS);
  block(g, 0.03, 0.03, 0.01, G.wh, 0, -0.015, 0.052, 0.004, NS);
  return g;
}

/** Cubo de residuos con pedal y tapa (pie en el suelo). */
export function wasteBin(c: Grad = G.slate): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.1, 0.085, 0.3, c, 0, 0.17, 0, { sides: 9, shadow: true });
  cyl(g, 0.108, 0.108, 0.03, G.steel, 0, 0.335, 0, { sides: 9, shadow: true });
  block(g, 0.04, 0.025, 0.03, G.steel, 0, 0.36, 0, 0.008, NS);
  block(g, 0.07, 0.014, 0.05, G.ink, 0, 0.012, 0.11, 0.005, NS);
  block(g, 0.02, 0.012, 0.1, G.steel, 0, 0.02, 0.06, 0.003, NS);
  return g;
}

/** Dispensador de solución hidroalcohólica con pie, ventanilla del bote, palanca, bandeja y pictograma. */
export function gelDispenser(): THREE.Group {
  const g = new THREE.Group();
  star(g, 0.12, false);
  cyl(g, 0.014, 0.014, 0.42, G.steel, 0, 0.26, 0, { sides: 6 });
  block(g, 0.15, 0.26, 0.11, G.wh, 0, 0.58, 0, 0.04);
  block(g, 0.085, 0.14, 0.012, G.sky, 0, 0.6, 0.058, 0.01, NS);
  block(g, 0.085, 0.06, 0.012, G.grn, 0, 0.54, 0.058, 0.01, NS);
  block(g, 0.05, 0.022, 0.07, G.steel, 0, 0.5, 0.07, 0.008, { rx: 0.2, shadow: false });
  block(g, 0.1, 0.012, 0.06, G.steel, 0, 0.42, 0.06, 0.004, NS);
  block(g, 0.12, 0.06, 0.014, G.grn, 0, 0.67, 0.059, 0.012, NS);
  block(g, 0.05, 0.03, 0.01, G.wh, 0, 0.67, 0.07, 0.004, NS);
  return g;
}

/** Lavabo clínico de pared con grifo de caño alto, sifón en U, dispensador de jabón y de papel. */
export function sink(): THREE.Group {
  const g = new THREE.Group();
  // Pared a −z. Cubeta con borde y fondo.
  block(g, 0.44, 0.1, 0.3, G.wh, 0, 0.42, 0.0, 0.04);
  block(g, 0.34, 0.03, 0.22, G.peri, 0, 0.472, 0.02, 0.01, NS);
  block(g, 0.12, 0.012, 0.12, G.steel, 0, 0.466, 0.04, 0.004, NS);
  // Placa trasera y grifo de caño alto con mando.
  block(g, 0.46, 0.14, 0.03, G.wh, 0, 0.53, -0.14, 0.015, NS);
  block(g, 0.034, 0.12, 0.034, G.steel, 0, 0.56, -0.1, 0.012);
  block(g, 0.03, 0.03, 0.14, G.steel, 0, 0.63, -0.04, 0.012);
  block(g, 0.07, 0.014, 0.014, G.red, 0, 0.62, -0.1, 0.005, NS);
  block(g, 0.02, 0.04, 0.02, G.steel, 0, 0.605, 0.025, 0.006, NS);
  // Sifón en U y válvula.
  cyl(g, 0.018, 0.018, 0.1, G.steel, 0, 0.32, -0.02, { sides: 6 });
  block(g, 0.07, 0.025, 0.025, G.steel, 0.025, 0.26, -0.02, 0.008, NS);
  cyl(g, 0.015, 0.015, 0.14, G.steel, 0.05, 0.2, -0.02, { sides: 6 });
  block(g, 0.05, 0.03, 0.03, G.steel, 0.02, 0.13, -0.03, 0.008, NS);
  block(g, 0.05, 0.045, 0.02, G.steel, 0.0, 0.05, -0.12, 0.008, NS);
  cyl(g, 0.016, 0.016, 0.2, G.steel, 0, 0.14, -0.12, { sides: 6 });
  // Jabón (verde) y papel (blanco) a un lado.
  block(g, 0.07, 0.1, 0.06, G.grn, -0.3, 0.52, -0.1, 0.02);
  block(g, 0.075, 0.015, 0.03, G.steel, -0.3, 0.49, -0.05, 0.005, NS);
  block(g, 0.1, 0.13, 0.07, G.wh, 0.3, 0.52, -0.1, 0.025);
  block(g, 0.07, 0.03, 0.04, G.peri, 0.3, 0.46, -0.04, 0.01, NS);
  return g;
}

// ── Luces, rieles y carriles ────────────────────────────────────────────────

/** Luminaria de panel (apliqué): marco claro y difusor luminoso. Mira a +z. */
export function lightBar(len = 0.5): THREE.Group {
  const g = new THREE.Group();
  block(g, len + 0.04, 0.07, 0.04, G.wh, 0, 0, 0, 0.012, NS);
  block(g, len, 0.045, 0.03, G.yel, 0, 0, 0.02, 0.006, { material: LAMP_MAT, shadow: false });
  return g;
}

/** Pasamanos: barra con soportes, a lo largo de x (`len`), mirando a +z. */
export function handrail(len: number): THREE.Group {
  const g = new THREE.Group();
  block(g, len, 0.036, 0.04, G.wh, 0, 0, 0.05, 0.015, NS);
  block(g, len, 0.012, 0.02, G.sky, 0, 0.0, 0.074, 0.004, NS);
  const n = Math.max(2, Math.round(len / 1.4) + 1);
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : -len / 2 + 0.05 + (i * (len - 0.1)) / (n - 1);
    block(g, 0.024, 0.024, 0.05, G.steel, x, 0, 0.02, 0.005, NS);
  }
  return g;
}

/** Carril de cabecero con tomas de gases (oxígeno, aire, vacío), toma eléctrica y pulsador de llamada. */
export function headRail(cx: number, z: number, parent: THREE.Object3D): void {
  block(parent, 0.9, 0.035, 0.05, G.steel, cx, 0.5, z, 0.012, NS);
  for (const dx of [-0.38, 0.38]) block(parent, 0.03, 0.05, 0.04, G.steel, cx + dx, 0.5, z - 0.01, 0.008, NS);
  for (const [dx, c] of [
    [-0.3, G.wh],
    [-0.18, G.sky],
    [-0.06, G.yel],
  ] as const) {
    cyl(parent, 0.034, 0.034, 0.03, c, cx + dx, 0.41, z + 0.004, { rx: Math.PI / 2, sides: 10 });
    cyl(parent, 0.015, 0.015, 0.034, G.ink, cx + dx, 0.41, z + 0.01, { rx: Math.PI / 2, sides: 6 });
  }
  block(parent, 0.075, 0.075, 0.025, G.wh, cx + 0.14, 0.41, z, 0.012, NS);
  for (const dy of [-0.012, 0.012])
    block(parent, 0.026, 0.008, 0.012, G.ink, cx + 0.14, 0.41 + dy, z + 0.016, 0.002, NS);
  cyl(parent, 0.026, 0.026, 0.026, G.red, cx + 0.3, 0.41, z + 0.004, { rx: Math.PI / 2, sides: 8 });
  cyl(parent, 0.012, 0.012, 0.03, G.wh, cx + 0.3, 0.41, z + 0.014, { rx: Math.PI / 2, sides: 6 });
}

/** Persiana enrollable a medio bajar: cajón superior, lamas y cordón (sobre un cristal de ancho `w`). */
export function blinds(
  parent: THREE.Object3D,
  cx: number,
  y: number,
  z: number,
  w: number,
  drop: number,
): void {
  block(parent, w, 0.04, 0.05, G.wh, cx, y + 0.24, z, 0.012, NS);
  const n = Math.round(drop / 0.045);
  for (let i = 0; i < n; i++)
    block(parent, w - 0.04, 0.026, 0.014, i % 2 ? G.silver : G.wh, cx, y + 0.21 - i * 0.045, z, 0.004, NS);
  block(parent, 0.008, drop + 0.02, 0.008, G.steel, cx + w / 2 - 0.05, y + 0.21 - drop / 2, z + 0.012, 0, NS);
  block(parent, 0.018, 0.03, 0.018, G.wh, cx + w / 2 - 0.05, y + 0.2 - drop, z + 0.012, 0.006, NS);
}

// ── Control de enfermería y almacén ─────────────────────────────────────────

/** Silla giratoria de oficina con cinco brazos y ruedas. Mira a +z. */
export function officeChair(c: Grad = G.slate): THREE.Group {
  const g = new THREE.Group();
  star(g, 0.15, true);
  cyl(g, 0.014, 0.014, 0.12, G.steel, 0, 0.12, 0, { sides: 6 });
  block(g, 0.3, 0.06, 0.28, c, 0, 0.22, 0, 0.03);
  block(g, 0.28, 0.2, 0.05, c, 0, 0.36, -0.14, 0.03);
  for (const x of [-0.155, 0.155]) block(g, 0.02, 0.025, 0.2, G.steel, x, 0.31, 0, 0.006, NS);
  return g;
}

/** Cosas sobre la encimera del control: teclado, teléfono, bandeja de papeles, taza y carpetas. */
export function deskClutter(parent: THREE.Object3D, mx: number, y: number, cz: number, k: number): void {
  block(parent, 0.2, 0.012, 0.07, G.wh, mx, y + 0.006, cz + 0.17, 0.004, NS);
  block(parent, 0.17, 0.006, 0.04, G.slate, mx, y + 0.015, cz + 0.17, 0.002, NS);
  if (k % 2 === 0) {
    block(parent, 0.1, 0.04, 0.1, G.slate, mx + 0.24, y + 0.02, cz + 0.12, 0.02, NS);
    block(parent, 0.05, 0.016, 0.07, G.ink, mx + 0.24, y + 0.048, cz + 0.12, 0.008, NS);
  } else {
    block(parent, 0.14, 0.02, 0.1, G.peri, mx - 0.26, y + 0.01, cz + 0.12, 0.006, NS);
    block(parent, 0.13, 0.016, 0.09, G.wh, mx - 0.26, y + 0.028, cz + 0.12, 0.004, {
      ry: 0.2,
      shadow: false,
    });
    cyl(parent, 0.022, 0.02, 0.05, G.ora, mx - 0.12, y + 0.025, cz + 0.2, { sides: 7 });
  }
}

/** Estantería metálica de tres baldas con cajas, botellas y bolsas de suero. */
export function shelfUnit(variant: number): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.4, 0.4])
    for (const z of [-0.16, 0.16]) block(g, 0.03, 0.62, 0.03, G.steel, x, 0.31, z, 0.008, NS);
  const card: Grad = ['#e9bd8f', '#c48e62'];
  const colors: readonly Grad[] = [G.ora, G.blu, G.grn, G.wh, G.yel, G.sky];
  for (const [row, y] of [0.08, 0.28, 0.48].entries()) {
    block(g, 0.86, 0.025, 0.36, G.lavD, 0, y, 0, 0.01);
    for (let i = 0; i < 4; i++) {
      const c = colors[(variant * 3 + row * 2 + i) % colors.length]!;
      const kind = (variant + row + i) % 3;
      const x = -0.31 + i * 0.21;
      if (kind === 0) block(g, 0.17, 0.14, 0.26, card, x, y + 0.08, 0, 0.012);
      else if (kind === 1) {
        cyl(g, 0.045, 0.045, 0.14, c, x - 0.03, y + 0.08, -0.04, { sides: 8, shadow: true });
        cyl(g, 0.045, 0.045, 0.14, c, x + 0.05, y + 0.08, 0.06, { sides: 8, shadow: true });
      } else {
        block(g, 0.16, 0.06, 0.22, c, x, y + 0.04, 0, 0.02);
        block(g, 0.14, 0.05, 0.2, G.sky, x, y + 0.095, 0, 0.02);
      }
    }
  }
  return g;
}

/** Palé de madera con cajas de cartón encima (almacén). */
export function pallet(): THREE.Group {
  const g = new THREE.Group();
  for (const z of [-0.2, 0, 0.2]) block(g, 0.6, 0.03, 0.08, G.brn, 0, 0.015, z, 0.005, NS);
  block(g, 0.6, 0.025, 0.5, ['#d6a574', '#b7835a'], 0, 0.045, 0, 0.006);
  for (const x of [-0.26, 0, 0.26]) block(g, 0.06, 0.04, 0.5, G.brn, x, 0.0, 0, 0.005, NS);
  return g;
}

// ── Detalles de pared: reloj, tablón, extintor y placa de planta ────────────

/** Reloj de pared (esfera blanca con marco): mira a +z, origen en el centro de la esfera sobre el muro. */
export function wallClock(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.098, 0.098, 0.03, G.steel, 0, 0, 0.012, { rx: Math.PI / 2, sides: 14 });
  cyl(g, 0.082, 0.082, 0.03, G.wh, 0, 0, 0.02, { rx: Math.PI / 2, sides: 14 });
  for (const [x, y] of [
    [0, 0.064],
    [0.064, 0],
    [0, -0.064],
    [-0.064, 0],
  ] as const)
    block(g, x === 0 ? 0.01 : 0.016, y === 0 ? 0.01 : 0.016, 0.01, G.ink, x, y, 0.036, 0.002, NS);
  block(g, 0.012, 0.06, 0.01, G.ink, 0.0, 0.026, 0.04, 0.003, { shadow: false });
  block(g, 0.01, 0.046, 0.01, G.slate, 0.024, 0.0, 0.043, 0.003, { shadow: false, rz: -1.1 });
  block(g, 0.014, 0.014, 0.012, G.red, 0, 0, 0.047, 0.004, NS);
  return g;
}

/** Tablón de anuncios con marco del color de la planta, corcho y papeles. Mira a +z; origen en el centro. */
export function noticeBoard(accent: Grad, variant = 0): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.5, 0.32, 0.03, accent, 0, 0, 0, 0.012, NS);
  block(g, 0.44, 0.26, 0.02, ['#e9bd8f', '#c48e62'], 0, 0, 0.012, 0.006, NS);
  const paper: readonly Grad[] = [G.wh, G.sky, G.yel, G.pink];
  const spots = [
    [-0.14, 0.04, 0.12, 0.15, 0.06],
    [0.0, -0.02, 0.1, 0.13, -0.05],
    [0.13, 0.05, 0.11, 0.14, 0.04],
    [-0.04, 0.07, 0.07, 0.06, 0.1],
  ] as const;
  spots.forEach(([x, y, w, h, r], i) => {
    block(g, w, h, 0.006, paper[(i + variant) % paper.length]!, x, y, 0.025, 0.002, { shadow: false, rz: r });
    cyl(g, 0.009, 0.009, 0.01, G.red, x, y + h / 2 - 0.02, 0.03, { rx: Math.PI / 2, sides: 5 });
  });
  return g;
}

/** Extintor con soporte y placa roja. Mira a +z; el origen está en la parte baja del cuerpo, sobre el muro. */
export function extinguisher(): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.07, 0.17, 0.014, G.steel, 0, 0.1, 0.007, 0.004, NS);
  cyl(g, 0.04, 0.04, 0.17, G.red, 0, 0.1, 0.05, { sides: 9 });
  cyl(g, 0.041, 0.041, 0.03, G.ink, 0, 0.03, 0.05, { sides: 9 });
  cyl(g, 0.018, 0.026, 0.04, G.steel, 0, 0.205, 0.05, { sides: 7 });
  block(g, 0.07, 0.014, 0.022, G.ink, 0.02, 0.232, 0.05, 0.005, NS);
  block(g, 0.016, 0.07, 0.016, G.ink, 0.05, 0.19, 0.05, 0.005, { shadow: false, rz: -0.2 });
  block(g, 0.075, 0.075, 0.012, G.red, 0, 0.1, 0.0, 0.004, NS);
  return g;
}

/** Placa grande con el número de la planta (la textura la pone quien la monta) sobre un marco de color. */
export function floorPlate(accent: Grad): THREE.Group {
  const g = new THREE.Group();
  block(g, 0.4, 0.4, 0.03, accent, 0, 0, 0, 0.02, NS);
  block(g, 0.32, 0.32, 0.02, G.wh, 0, 0, 0.012, 0.015, NS);
  return g;
}

/** Franja pintada de color a lo largo de x (sobre el rodapié), pegada al muro. */
export function colorStrip(parent: THREE.Object3D, len: number, accent: Grad): THREE.Mesh {
  return block(parent, len, 0.034, 0.012, accent, 0, 0.13, 0.006, 0.003, NS);
}
