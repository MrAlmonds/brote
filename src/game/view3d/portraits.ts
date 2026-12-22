// Retratos 3D de los personajes del escenario: bustos con el mismo kit y la misma cabeza que el
// personal de la planta. No va en la web publicada: `tools/retratos.cjs` los dibuja con esto y guarda las
// imágenes que usa la interfaz (src/assets/retratos).

import { effect } from '@preact/signals';
import * as THREE from 'three';
import { buildActor, dyeHair, loadCast, parts, type Uniform } from './cast';
import type { CharacterLook } from './characters';
import { G, type Grad } from './kit';

export interface PortraitLook extends CharacterLook {
  /** Fondo de la tarjeta (color plano). */
  backdrop: string;
}

const NAVY: Grad = ['#5a62a8', '#3d3f78'];
const GREY: Grad = ['#d9d8e6', '#a9a8c0'];

/** Aspecto de cada personaje del escenario UCI–KPC. */
export const PORTRAIT_LOOKS: Record<string, PortraitLook> = {
  director: {
    skin: G.skin,
    hair: G.yel,
    style: 'bun',
    top: NAVY,
    glasses: G.red,
    lanyard: G.ora,
    backdrop: '#c4cdf5',
  },
  surgeon: {
    skin: G.skinD,
    hair: G.ink,
    style: 'short',
    top: G.sky,
    headwear: 'scrubCap',
    headColor: G.blu,
    backdrop: '#ffd9b8',
  },
  supervisor: {
    skin: G.skinL,
    hair: G.ink,
    style: 'long',
    top: G.pur,
    headwear: 'nurseCap',
    backdrop: '#f4d9f2',
  },
  journalist: {
    skin: G.skinD,
    hair: G.ink,
    style: 'quiff',
    top: G.yel,
    tie: G.red,
    microphone: true,
    smile: true,
    backdrop: '#cfe9da',
  },
  microbiologist: {
    skin: G.skin,
    hair: GREY,
    style: 'bob',
    top: G.grn,
    coat: true,
    glasses: G.blu,
    smile: true,
    backdrop: '#ffe7ad',
  },
  pharmacist: {
    skin: G.skinL,
    hair: G.brn,
    style: 'bun',
    top: G.sky,
    coat: true,
    glasses: G.ink,
    backdrop: '#cdeef3',
  },
  chief: {
    skin: G.skin,
    hair: GREY,
    style: 'short',
    top: NAVY,
    coat: true,
    tie: G.blu,
    backdrop: '#e3dcd2',
  },
  mentor: {
    skin: G.skinD,
    hair: G.brn,
    style: 'bob',
    top: G.grn,
    headwear: 'nurseCap',
    smile: true,
    backdrop: '#d6d3ec',
  },
};

/** Qué uniforme y qué cara del juego corresponde a cada personaje y, si comparte peinado con otro, qué pelo lleva. */
const CAST_OF: Record<string, [Uniform, number, string?]> = {
  director: ['doctor', 0],
  surgeon: ['nurse', 4],
  supervisor: ['aux', 0, '8a4a32'],
  journalist: ['cleaner', 1],
  microbiologist: ['doctor', 3],
  pharmacist: ['doctor', 2],
  chief: ['doctor', 1, 'a9a3a0'],
  mentor: ['nurse', 5],
};

const SIZE = 320;

/** Dibuja todos los retratos de una vez (un solo contexto WebGL, que se libera al acabar). */
function renderAll(kit: Map<string, THREE.Object3D>): Record<string, string> {
  const out: Record<string, string> = {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE * 2, SIZE * 2, false);
  // Se dibuja al doble y se reduce: bordes limpios también en las gafas y el pelo.
  const small = document.createElement('canvas');
  small.width = small.height = SIZE;
  const g = small.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  cam.position.set(0.45, 1.12, 2.35);
  cam.lookAt(0, 0.88, 0);
  for (const [id, look] of Object.entries(PORTRAIT_LOOKS)) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(look.backdrop);
    scene.add(new THREE.HemisphereLight('#ffffff', '#a39ec0', 2.1));
    const sun = new THREE.DirectionalLight('#fff4ea', 1.6);
    sun.position.set(-1.5, 2.4, 2.6);
    scene.add(sun);
    const [role, face, hair] = CAST_OF[id] ?? ['nurse', 0];
    const actor = buildActor(kit, role, face);
    if (hair) dyeHair(actor.head, face, hair);
    scene.add(actor.root);
    renderer.render(scene, cam);
    g.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
    out[id] = small.toDataURL('image/webp', 0.9);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/** Imágenes (data URL en WebP) de todos los personajes. */
export function drawPortraits(): Promise<Record<string, string>> {
  return new Promise((resolve) => {
    loadCast();
    const stop = effect(() => {
      const kit = parts.value;
      if (!kit) return;
      queueMicrotask(() => stop());
      resolve(renderAll(kit));
    });
  });
}
