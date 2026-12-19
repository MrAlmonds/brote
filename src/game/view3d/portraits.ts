// Retratos 3D de los personajes del escenario: bustos con el mismo kit y la misma cabeza que el
// personal de la planta. Se dibujan una vez fuera de pantalla y la interfaz los usa como imagen.

import * as THREE from 'three';
import { Chibi, type CharacterLook } from './characters';
import { G, disposeTree, type Grad } from './kit';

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

/** Busto: la misma cabeza que el personal (HEAD_SCALE), hombros y accesorios de la mano. */
export function buildBust(look: CharacterLook): THREE.Group {
  const actor = new Chibi('doctor', 1, look);
  actor.update('stand', 0, 0, 1, true);
  const g = new THREE.Group();
  actor.root.scale.setScalar(1.48);
  actor.root.position.y = -0.582 * 1.48;
  g.add(actor.root);
  return g;
}

const SIZE = 256;
let cache: Map<string, string> | null = null;

/** Dibuja todos los retratos de una vez (un solo contexto WebGL, que se libera al acabar). */
function renderAll(): Map<string, string> {
  const out = new Map<string, string>();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  cam.position.set(0.4, 0.28, 1.9);
  cam.lookAt(0, -0.08, 0);
  for (const [id, look] of Object.entries(PORTRAIT_LOOKS)) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(look.backdrop);
    scene.add(new THREE.HemisphereLight('#ffffff', '#a39ec0', 2.1));
    const sun = new THREE.DirectionalLight('#fff4ea', 1.6);
    sun.position.set(-1.5, 2.4, 2.6);
    scene.add(sun);
    scene.add(buildBust(look));
    renderer.render(scene, cam);
    out.set(id, renderer.domElement.toDataURL('image/png'));
    disposeTree(scene);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/** Imagen (data URL) del retrato de un personaje, o null si no hay WebGL. */
export function portraitUrl(id: string): string | null {
  if (!cache) {
    try {
      cache = renderAll();
    } catch {
      cache = new Map();
    }
  }
  return cache.get(id) ?? null;
}
