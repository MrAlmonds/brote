// Los personajes del juego (los mismos que dibuja Godot) para generar los retratos (tools/retratos.cjs): se cargan
// sus piezas y se montan igual que en `actor()` de planta.gd. Solo en desarrollo: el modelo no va en la web.

import { signal } from '@preact/signals';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Torso y mangas de cada uniforme. */
export const UNIFORM = { nurse: 0, doctor: 1, aux: 2, cleaner: 3 } as const;
export type Uniform = keyof typeof UNIFORM;

/** Piezas cargadas, o null mientras llegan (o si no se pueden cargar). */
export const parts = signal<Map<string, THREE.Object3D> | null>(null);

let loading = false;
export function loadCast(): void {
  if (loading) return;
  loading = true;
  new GLTFLoader().load(
    new URL(`${import.meta.env.BASE_URL}godot/assets/Clinica.glb`, document.baseURI).href,
    (gltf) => {
      const found = new Map<string, THREE.Object3D>();
      for (const o of gltf.scene.children) found.set(o.name, o);
      parts.value = found;
    },
    undefined,
    (err) => console.error('NOSO: no se han podido cargar los personajes', err),
  );
}

/** Color del pelo de cada cabeza (`HAIR` en godot/fuentes/taller.py). */
const HAIR = ['4a2f3f', '5a3a2a', '2c2430', 'b9562c', '2b2632', 'b3a9a2'];

/** Tiñe el pelo y las cejas de una cabeza ya montada, sin tocar las demás. */
export function dyeHair(head: THREE.Object3D, face: number, color: string): void {
  head.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material as THREE.MeshStandardMaterial;
    if (mat.name !== `T_${HAIR[face % 6]}`) return;
    const dyed = mat.clone();
    dyed.color.set(`#${color}`);
    o.material = dyed;
  });
}

export interface Actor {
  root: THREE.Group;
  head: THREE.Object3D;
  eyes: THREE.Object3D;
  arms: THREE.Group[];
  elbows: THREE.Group[];
}

export function buildActor(kit: Map<string, THREE.Object3D>, role: Uniform, face: number): Actor {
  const add = (parent: THREE.Object3D, key: string, x = 0, y = 0, z = 0) => {
    const piece = kit.get(key)?.clone(true) ?? new THREE.Group();
    piece.position.set(x, y, z);
    piece.rotation.set(0, 0, 0);
    piece.scale.setScalar(1);
    parent.add(piece);
    return piece;
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  add(body, `Torso${UNIFORM[role]}`);
  const head = add(body, `Cabeza${face % 6}`, 0, 0.955, 0);
  const eyes = add(head, `Ojos${face % 6}`, 0, -0.016, 0);
  const arms: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.209, 0.677, 0);
    body.add(arm);
    add(arm, `Brazo${UNIFORM[role]}`);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.149, 0);
    arm.add(elbow);
    add(elbow, `Mano${face % 6}`);
    arm.rotation.z = side * 0.116;
    arm.rotation.x = -0.095;
    elbow.rotation.x = -0.157;
    arms.push(arm);
    elbows.push(elbow);
    add(root, 'Pierna', side * 0.097, 0.355, 0);
  }
  return { root, head, eyes, arms, elbows };
}
