// Fondo de la pantalla de inicio: el mismo hospital que se ve en la partida (cinco plantas, cuerpo central con la
// entrada, terraza de la UCI, Urgencias a la derecha, fuente y calle), con el equipo delante de la puerta. Es
// decorativo y no lee el estado del juego. Si cambia el edificio de `godot/exterior/exterior.gd`, cambia también aquí. Se construye con las mismas piezas y el mismo estilo que la planta y el entorno
// del juego; el cielo es un degradado CSS detrás del lienzo transparente.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prefersReducedMotion } from '../keyboard';
import { effect } from '@preact/signals';
import { buildActor, loadCast, parts, type Actor as Figure, type Uniform } from './cast';
import { G, MAT, bake, block, disposeTree, type Grad } from './kit';
import {
  BASE,
  TOP,
  ambulance,
  bench,
  car,
  flowerbed,
  hedge,
  house,
  lampPost,
  rng,
  tree,
} from './surroundings';

const WALL: Grad = ['#e7e4dc', '#a7b0b0'];
const WALL_WING: Grad = ['#dee6e4', '#99aaa9'];
const BAND: Grad = ['#388e96', '#145265'];
const ROOF: Grad = ['#a9a5c8', '#8480a6'];
const GLASS_DARK: Grad = ['#91b8cb', '#294657'];
const FLOOR_H = 1.5;
const LIT = new THREE.MeshBasicMaterial({ vertexColors: true });

interface Actor extends Figure {
  rub: boolean;
  phase: number;
}

/** Cuerpo de edificio con filas de ventanas (una parte encendidas), cornisa y zócalo. */
function wing(
  g: THREE.Group,
  x0: number,
  x1: number,
  floors: number,
  depth: number,
  wall: Grad,
  skip?: (floor: number, x: number) => boolean,
): void {
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const h = floors * FLOOR_H;
  block(g, w, h, depth, wall, cx, h / 2, -depth / 2, 0.06);
  block(g, w + 0.3, 0.16, depth + 0.3, ROOF, cx, h + 0.08, -depth / 2, 0.04);
  block(g, w + 0.06, 0.34, depth + 0.06, G.lavD, cx, 0.17, -depth / 2, 0.04);
  for (let f = 0; f < floors; f++) {
    // Cinta de color entre plantas.
    if (f > 0) block(g, w + 0.04, 0.07, depth + 0.04, BAND, cx, f * FLOOR_H - 0.02, -depth / 2, 0.01);
    const cols = Math.floor((w - 0.8) / 1.5);
    for (let c = 0; c < cols; c++) {
      const x = x0 + 0.4 + (w - 0.8) * ((c + 0.5) / cols);
      if (skip?.(f, x)) continue;
      const y = f * FLOOR_H + 0.95;
      block(g, 1.31, 0.064, 0.37, G.wh, x, y + 0.51, 0.13, 0.01);
      block(g, 0.045, 1.48, 0.21, G.steel, x - 0.68, y, 0.07, 0.004);
      block(g, 0.027, 0.79, 0.09, G.steel, x + 0.12, y, 0.08, 0.002);
      for (let j = 0; j < 2 + ((f + c) % 4); j++)
        block(g, 0.74, 0.018, 0.062, G.silver, x, y + 0.33 - j * 0.045, 0.075, 0, { shadow: false });
      const lit = (f * 7 + c * 5 + Math.floor(x0)) % 3 !== 0;
      block(g, 0.84, 0.86, 0.07, '#f7f6fd', x, y, 0.01, 0.02, { shadow: false });
      // Ventana encendida (cálida) o con el cielo reflejado.
      block(g, 0.7, 0.72, 0.05, lit ? ['#f7edd1', '#c5a178'] : GLASS_DARK, x, y, 0.045, 0.01, {
        shadow: false,
        material: lit ? LIT : MAT,
      });
      block(g, 0.7, 0.03, 0.06, '#f7f6fd', x, y, 0.07, 0.005, { shadow: false });
    }
  }
}

function crossSign(g: THREE.Group, x: number, y: number, z: number): void {
  for (const dx of [-0.7, 0.7]) block(g, 0.08, 0.7, 0.08, G.steel, x + dx, y - 0.35, z, 0.02);
  block(g, 2.3, 1.5, 0.14, G.wh, x, y + 0.4, z, 0.06);
  block(g, 1.2, 0.34, 0.16, G.red, x, y + 0.4, z, 0.03, { shadow: false });
  block(g, 0.34, 1.0, 0.16, G.red, x, y + 0.4, z, 0.03, { shadow: false });
}

/** Entrada: marquesina sobre dos pilares, puerta de cristal, rampa y escalón. */
function entrance(g: THREE.Group): void {
  // Hueco de la puerta (cristal oscuro con luz cálida dentro).
  block(g, 3.6, 1.35, 0.08, ['#ffe9b8', '#ffbf6a'], 0, 0.78, 0.04, 0.02, { shadow: false, material: LIT });
  for (const dx of [-0.9, 0, 0.9])
    block(g, 0.07, 1.35, 0.1, G.steel, dx, 0.78, 0.08, 0.01, { shadow: false });
  block(g, 3.7, 0.07, 0.1, G.steel, 0, 1.46, 0.08, 0.01, { shadow: false });
  for (let i = 0; i < 18; i++) block(g, 0.019, 0.045, 0.02, G.wh, i * 0.19 - 1.6, 0.68, 0.113, 0);
  for (const x of [-1.25, 1.25]) block(g, 0.045, 1.32, 0.08, G.steel, x, 0.78, 0.08, 0);
  for (let i = 0; i < 14; i++) block(g, 5.3, 0.04, 0.04, G.steel, 0, 1.65, 0.16 + i * 0.14, 0);
  // Marquesina.
  block(g, 5.6, 0.18, 2.2, G.wh, 0, 1.78, 1.05, 0.06);
  block(g, 5.6, 0.1, 0.12, BAND, 0, 1.64, 2.1, 0.02);
  for (const dx of [-2.5, 2.5]) block(g, 0.22, 1.7, 0.22, G.silver, dx, 0.85, 1.95, 0.05);
  // Escalón y rampa.
  block(g, 6.2, 0.1, 2.9, ['#e6e3f2', '#c6c3dc'], 0, 0.05, 1.45, 0.04);
  block(g, 3.4, 0.05, 1.8, ['#cfcce2', '#b3b0cc'], 0, 0.12, 2.3, 0.02, { shadow: false });
  // Lámparas bajo la marquesina.
  for (const dx of [-1.6, 1.6])
    block(g, 0.28, 0.05, 0.28, '#f7edd1', dx, 1.66, 1.5, 0.02, { material: LIT, shadow: false });
}

/** Une en una sola malla las piezas con el material de luz propio (ventanas encendidas y lámparas). */
function bakeLit(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const geos: THREE.BufferGeometry[] = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.material !== LIT) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    geos.push(geo);
    meshes.push(m);
  });
  for (const m of meshes) {
    m.geometry.dispose();
    m.removeFromParent();
  }
  if (geos.length === 0) return;
  root.add(new THREE.Mesh(mergeGeometries(geos, false), LIT));
  for (const geo of geos) geo.dispose();
}

export class MenuScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(26, 1, 0.5, 220);
  private readonly actors: Actor[] = [];
  private readonly emergencyLights: THREE.Mesh[] = [];
  private readonly still = prefersReducedMotion();
  private readonly ro: ResizeObserver;
  private raf = 0;
  private stopCast: (() => void) | null = null;

  constructor(private readonly parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    const el = this.renderer.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%';
    el.setAttribute('aria-hidden', 'true');
    parent.appendChild(el);

    this.scene.add(new THREE.HemisphereLight('#fff5eb', '#68647f', 2.0));
    const sun = new THREE.DirectionalLight('#ffe0bd', 1.85);
    sun.position.set(-14, 16, 18);
    sun.target.position.set(0, 0, 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 14, bottom: -12, near: 1, far: 70 });
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 5;
    sun.shadow.blurSamples = 8;
    this.scene.add(sun, sun.target);
    this.build();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(parent);
    this.resize();
    if (this.still) this.renderer.render(this.scene, this.camera);
    else this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.stopCast?.();
    this.ro.disconnect();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private build(): void {
    const set = new THREE.Group();
    this.scene.add(set);
    const R = rng(7);

    // Suelo: césped, acera, calle de acceso con línea de eje, y plaza ante la entrada.
    const slab = (x0: number, z0: number, x1: number, z1: number, gr: Grad, top = TOP, r = 0.05) => {
      const h = top - BASE;
      block(set, x1 - x0, h, z1 - z0, gr, (x0 + x1) / 2, BASE + h / 2, (z0 + z1) / 2, r, { shadow: false });
    };
    slab(-70, -40, 70, 60, ['#79bb92', '#4f9a79'], TOP - 0.03, 0);
    slab(-40, -2.4, 40, 9, ['#8fd0a0', '#5fae86'], TOP, 0.2);
    slab(-18, -0.6, 18.6, 6.2, ['#dcdaea', '#b3b1c9'], TOP + 0.02, 0.12);
    slab(-70, 9, 70, 16, ['#5d5c70', '#4a4959'], TOP, 0);
    for (let x = -66; x < 66; x += 3)
      block(set, 1.4, 0.012, 0.12, G.yel, x, TOP + 0.006, 12.5, 0, { shadow: false });
    slab(-70, 7.4, 70, 9, ['#d8d6e6', '#b3b1c9'], TOP + 0.02, 0.03);
    // Camino que une la plaza con la acera.
    slab(-2.6, 6.2, 2.6, 7.4, ['#dcdaea', '#b3b1c9'], TOP + 0.02, 0.04);

    // Edificio: cinco plantas en toda la fachada, con el cuerpo central algo adelantado.
    const body = new THREE.Group();
    set.add(body);
    const high = 5 * FLOOR_H;
    const terrace = 11.6;
    const back = new THREE.Group();
    back.position.z = -0.45;
    body.add(back);
    wing(body, -7, 7, 5, 4, WALL, (f, x) => (f === 0 && Math.abs(x) < 2.9) || (f === 1 && Math.abs(x) < 2.6));
    wing(back, -19, -7, 5, 4, WALL_WING);
    const er = (f: number, x: number) => (f < 2 && x > 8 && x < 16.5) || (f === 3 && x > terrace - 0.4);
    wing(back, 7, 18.5, 5, 4, WALL_WING, er);
    for (const x of [-6.95, 6.95]) block(body, 0.24, high, 0.2, G.wh, x, high / 2, 0.04, 0.02);
    // Terraza de la UCI, en la tercera planta: hueco en sombra, barandilla y plantas.
    const ty = 3 * FLOOR_H;
    const tw = 18.5 - terrace;
    const tx = terrace + tw / 2;
    block(back, tw, FLOOR_H - 0.24, 0.06, ['#8d8a94', '#6f7683'], tx, ty + 0.72, 0.02, 0, { shadow: false });
    block(back, tw + 0.1, 0.12, 0.8, G.wh, tx, ty + 0.02, 0.4, 0.02);
    block(back, tw + 0.1, 0.1, 0.8, BAND, tx, ty + FLOOR_H - 0.04, 0.4, 0.02);
    block(back, tw, 0.46, 0.04, ['#c4e0e4', '#9cc5cd'], tx, ty + 0.34, 0.76, 0.01);
    block(back, tw, 0.05, 0.07, G.steel, tx, ty + 0.6, 0.76, 0.01);
    for (let i = 0; i < 4; i++)
      block(
        back,
        0.18,
        FLOOR_H - 0.1,
        0.18,
        G.wh,
        terrace + 0.2 + (i * (tw - 0.4)) / 3,
        ty + 0.72,
        0.66,
        0.02,
      );
    for (let i = 0; i < 5; i++)
      block(back, 0.9, 0.34, 0.3, ['#6db98a', '#4f9377'], terrace + 0.9 + i * 1.3, ty + 0.3, 0.5, 0.1);
    entrance(body);
    // Planta técnica con la cruz y maquinaria en la cubierta.
    block(body, 7.4, 1.1, 2.4, WALL, 0, high + 0.6, -2.4, 0.04);
    block(body, 7.7, 0.12, 2.7, ROOF, 0, high + 1.2, -2.4, 0.03);
    crossSign(body, 0, high + 0.95, -1.0);
    // Cartel horizontal sobre la entrada.
    block(body, 4.4, 0.6, 0.12, BAND, 0, 2.5, 0.1, 0.03);
    block(body, 0.5, 0.14, 0.14, G.wh, 0, 2.5, 0.14, 0.02, { shadow: false });
    block(body, 0.14, 0.5, 0.14, G.wh, 0, 2.5, 0.14, 0.02, { shadow: false });
    for (const [x, z] of [
      [-10, -1.6],
      [-15, -2],
      [10, -1.8],
      [15.5, -1.8],
    ] as const)
      block(body, 1.0, 0.5, 0.8, G.silver, x, high + 0.4, z, 0.04);
    // Urgencias: puertas iluminadas bajo la marquesina roja.
    const ward = new THREE.Group();
    ward.position.set(12.3, 0, -0.45);
    body.add(ward);
    block(ward, 7.4, 1.3, 0.08, ['#ffe9b8', '#ffbf6a'], 0, 0.76, 0.05, 0.02, {
      shadow: false,
      material: LIT,
    });
    for (let i = 0; i < 8; i++) block(ward, 0.06, 1.35, 0.1, G.steel, -3.6 + i * 1.03, 0.76, 0.08, 0);
    block(ward, 8.6, 0.18, 3, G.wh, 0, 1.95, 1.5, 0.05);
    block(ward, 8.65, 0.22, 0.12, G.red, 0, 1.94, 3.0, 0.02);
    block(ward, 5.6, 0.62, 0.16, G.red, 0, 2.3, 2.9, 0.03);
    block(ward, 0.42, 0.13, 0.18, G.wh, -2.2, 2.3, 2.92, 0.01, { shadow: false });
    block(ward, 0.13, 0.42, 0.18, G.wh, -2.2, 2.3, 2.92, 0.01, { shadow: false });
    for (const dx of [-3.9, 3.9]) block(ward, 0.22, 1.9, 0.22, G.silver, dx, 0.95, 2.7, 0.05);
    slab(8, -0.4, 16.8, 6.4, ['#6b6a80', '#58576a'], TOP + 0.03, 0.05);

    // Ambulancia en la plaza, junto a la entrada, y coches aparcados en la calle.
    const ambulanceModel = ambulance(set, 12.6, 4.4, -Math.PI / 2 + 0.12);
    this.emergencyLights.push(...(ambulanceModel.userData.emergencyLights as THREE.Mesh[]));
    car(set, -12, 11, Math.PI, R);
    car(set, 18, 14.2, 0, R);
    car(set, -26, 14.2, 0, R);

    // Jardín: setos, parterres, bancos, farolas y árboles a los lados y detrás.
    hedge(set, -14, 1.2, 6, 0.5);
    for (let i = 0; i < 5; i++) {
      flowerbed(set, -10.5 + i * 1.4, 5.2 + (i % 2) * 0.2, i);
      if (i < 2) flowerbed(set, 4.6 + i * 1.4, 5.8 - (i % 2) * 0.2, i + 2);
    }
    bench(set, -5.6, 5.9, Math.PI);
    bench(set, 3.9, 6.6, Math.PI);
    for (const x of [-16, -9.5, -4.4, 4.4, 17.4]) lampPost(set, x, 7.0);
    for (const [x, z] of [
      [-16, 4.6],
      [-21, 2.5],
      [-27, 5.5],
      [-33, 3],
      [-32, -7],
      [21, 2.2],
      [27, 5.2],
      [33, 3.2],
      [24, -4.5],
      [32, -6],
    ] as const)
      tree(set, x, z, R, 9);

    // Ciudad lejana, en un arco detrás del hospital.
    for (let i = 0; i < 46; i++) {
      const x = -60 + R() * 120;
      const z = -18 - R() * 26;
      house(set, x, z, R);
    }
    for (const [x, z] of [
      [-48, 26],
      [-30, 30],
      [30, 30],
      [48, 26],
    ] as const)
      house(set, x, z, R);

    bake(set);
    bakeLit(set);
    this.stopCast = effect(() => {
      const kit = parts.value;
      if (!kit || this.actors.length) return;
      const add = (role: Uniform, face: number, x: number, z: number, yaw: number, rub = false) => {
        const figure = buildActor(kit, role, face);
        figure.root.scale.setScalar(1.0);
        figure.root.position.set(x, TOP + 0.02, z);
        figure.root.rotation.y = yaw;
        figure.root.traverse((o) => (o.castShadow = true));
        this.scene.add(figure.root);
        this.actors.push({ ...figure, rub, phase: face * 1.7 });
      };
      add('doctor', 2, -2.2, 4.4, 0.55);
      add('nurse', 0, -0.7, 5.0, 0.15, true);
      add('aux', 5, 0.9, 4.9, -0.2);
      add('cleaner', 1, 2.4, 4.5, -0.55);
      if (this.still) this.renderer.render(this.scene, this.camera);
    });
    loadCast();
  }

  private resize(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    const cam = this.camera;
    cam.aspect = aspect;
    // Encuadre: en pantalla ancha, el edificio a la izquierda (la tarjeta ocupa la derecha); en vertical, arriba.
    const wide = aspect >= 1.15;
    const visW = wide ? Math.max(36, 17 * aspect * 1.3) : 21;
    const dist = visW / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * aspect);
    const az = THREE.MathUtils.degToRad(wide ? 13 : 10);
    const el = THREE.MathUtils.degToRad(wide ? 11 : 9);
    const target = new THREE.Vector3(0, 2.4, 1.5);
    cam.position
      .copy(target)
      .add(
        new THREE.Vector3(
          Math.sin(az) * Math.cos(el),
          Math.sin(el),
          Math.cos(az) * Math.cos(el),
        ).multiplyScalar(dist),
      );
    cam.lookAt(target);
    cam.far = dist * 4 + 120;
    const fx = wide ? 0.36 : 0.5;
    const fy = wide ? 0.66 : 0.27;
    cam.setViewOffset(w, h, w / 2 - fx * w, h / 2 - fy * h, w, h);
    cam.updateProjectionMatrix();
    if (this.still) this.renderer.render(this.scene, this.camera);
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const t = now / 1000;
    for (const a of this.actors) {
      a.head.rotation.y = 0.17 * Math.sin(0.82 * t + a.phase);
      a.eyes.scale.y = (t + a.phase) % 3.6 < 0.12 ? 0.15 : 1;
      if (!a.rub) continue;
      // Fricción de manos: las dos manos delante, frotando.
      a.arms.forEach((arm, i) => {
        const side = i ? 1 : -1;
        arm.rotation.set(-0.85 + 0.09 * side * Math.sin(t * 8), -0.58 * side, -side * 0.33);
        a.elbows[i]!.rotation.x = -0.92 - 0.27 * side * Math.sin(t * 8);
      });
    }
    // Destellos alternos de la ambulancia: un detalle pequeño que da vida a la escena de bienvenida.
    const pulse = (Math.sin(t * 11) + 1) * 0.5;
    this.emergencyLights.forEach((mesh, i) => {
      const material = mesh.material as THREE.MeshStandardMaterial;
      const active = i === 0 ? pulse : 1 - pulse;
      material.emissiveIntensity = 0.12 + active * 1.9;
      material.color.setScalar(0.82 + active * 0.18);
    });
    this.renderer.render(this.scene, this.camera);
  };
}
