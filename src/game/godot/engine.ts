// El motor de Godot, uno solo para toda la web. Se descarga y se pone en marcha de fondo desde la portada, y el
// mismo lienzo pasa de la portada a la partida y vuelve. Aquí se decide también a qué resolución dibuja.

import { effect, signal } from '@preact/signals';
import { graphics, pixelStep } from '../../app/settings';
import type { ShaderPack } from './shaderPack';
import { isLite } from './common';
import { warmShaders } from './shaders';

export interface Host {
  /** Mensajes pendientes de leer: Godot la vacía en cada fotograma. */
  queue: unknown[];
  ready: boolean;
  pick: (bed: string) => void;
  /** Godot avisa cuando la planta (o la calle) ya está dibujada. */
  shown: () => void;
  /** En el recorrido: algo que suena (pasos, una puerta), de qué lado y con qué fuerza. */
  cue: (kind: string, pan: number, force: number) => void;
  /** En el recorrido: lo que se tiene delante y cuánto se oyen el monitor y el respirador más cercanos. */
  sense: (aim: string, beepPan: number, beep: number, ventPan: number, vent: number) => void;
  /** Con la linterna UV encendida: una marca ha entrado en el haz. */
  found: (point: string) => void;
  /** A pie se ha cruzado una puerta: `in` es de la calle al vestíbulo y `out`, al revés. */
  door: (way: string, which: string) => void;
}

export type Listeners = Partial<Pick<Host, 'pick' | 'cue' | 'sense' | 'found' | 'door'>>;
const nothing = (): void => undefined;

interface GodotEngine {
  init(basePath: string): Promise<void>;
  preloadFile(file: string, path: string): Promise<void>;
  start(override: object): Promise<void>;
}

declare global {
  interface Window {
    higieaHost?: Host;
    Engine?: new (config: object) => GodotEngine;
  }
}

/** Tamaño y huella de cada fichero de public/godot; `packed` si la compilación los ha comprimido (tools/pwa.ts). */
declare const __GODOT__: {
  packed: boolean;
  js: { v: string };
  wasm: { size: number; v: string };
  pck: { size: number; v: string };
  shaders: { v: string };
};

export type EngineState = 'idle' | 'loading' | 'ready' | 'failed' | 'lost';
export const engineState = signal<EngineState>('idle');
/** Parte descargada, de 0 a 1. */
export const engineProgress = signal(0);
/** La escena pedida ya se ve. */
export const sceneShown = signal(false);

let canvas: HTMLCanvasElement | null = null;
let host: Host | null = null;
let owner: object | null = null;
let waiting: (() => void)[] = [];

let webgl2: boolean | null = null;
export function hasWebGL2(): boolean {
  if (webgl2 !== null) return webgl2;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return (webgl2 = gl !== null);
  } catch {
    return (webgl2 = false);
  }
}

/** Se resuelve cuando Godot haya dibujado lo último que se le ha pedido. */
export function nextShown(): Promise<void> {
  return new Promise((resolve) => waiting.push(resolve));
}

/**
 * Una vista (la portada o la planta) se queda con el lienzo. La primera vez arranca la descarga. Los mensajes que
 * la vista anterior dejara sin leer se descartan. `playing`: es la partida, no la portada.
 */
export function attach(view: object, parent: HTMLElement, on: Listeners = {}, playing = true): Host {
  const h = (host ??= create());
  if (playing) allowShaders(1);
  owner = view;
  h.pick = on.pick ?? nothing;
  h.cue = on.cue ?? nothing;
  h.sense = on.sense ?? nothing;
  h.found = on.found ?? nothing;
  h.door = on.door ?? nothing;
  h.queue.length = 0;
  h.queue.push({ type: 'sleep', on: false });
  sceneShown.value = false;
  parent.append(canvas!);
  return h;
}

/**
 * Suelta el lienzo y deja a Godot en reposo: sin dibujar no gasta batería. Si otra vista ya se lo ha quedado (al
 * empezar la partida, la planta se monta antes de que se desmonte la portada), no hace nada.
 */
export function detach(view: object): void {
  if (owner !== view) return;
  owner = null;
  canvas?.remove();
  host?.queue.push({ type: 'sleep', on: true });
  sceneShown.value = false;
}

function create(): Host {
  const el = document.createElement('canvas');
  el.id = 'godot-canvas';
  canvas = el;
  const h: Host = {
    queue: [],
    ready: false,
    pick: nothing,
    cue: nothing,
    sense: nothing,
    found: nothing,
    door: nothing,
    shown: () => {
      sceneShown.value = true;
      allowShaders(2);
      const done = waiting;
      waiting = [];
      for (const f of done) f();
    },
  };
  window.higieaHost = h;
  // Al volver de segundo plano, algunos móviles pierden el contexto gráfico. Godot sacaría un alert(): se avisa mejor.
  el.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    engineState.value = 'lost';
  });
  // Godot escucha en la ventana los movimientos de cualquier dedo y los toma por el ratón: el del mando de andar le
  // giraba la vista a quien miraba con el otro. Los dedos ya le llegan por los eventos táctiles del lienzo.
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') e.stopPropagation();
  });
  new ResizeObserver(fit).observe(el);
  effect(() => {
    void graphics.value;
    fit();
  });
  engineState.value = 'loading';
  start(el).then(
    () => (engineState.value = 'ready'),
    (err: unknown) => {
      console.error('NOSO: Godot no ha arrancado', err);
      engineState.value = 'failed';
    },
  );
  return h;
}

/** Intentos de descarga que hace Godot antes de rendirse. */
const DOWNLOAD_TRIES = 4;
/** Desde que empiezan a llegar los dos ficheros hasta que el motor está en marcha. */
const START_LIMIT_MS = 180_000;

const folder = (): string => new URL(`${import.meta.env.BASE_URL}godot/`, document.baseURI).href;

type EngineFile = 'wasm' | 'pck';
/** Descargas adelantadas; cada una se usa una vez. Los reintentos ya van por su cuenta. */
const early: Partial<Record<EngineFile, Promise<Response>>> = {};
/** Hasta dónde se adelantan los sombreados: lo que se va a ver ahora y, con ello ya a la vista, lo siguiente. */
let allowShaders: (turn: 0 | 1 | 2) => void = nothing;
let shaderList: Promise<ShaderPack | null> | null = null;

/** Empieza a bajar lo que pesa en cuanto se ve el menú, sin esperar a que se monte la portada. */
export function prefetchEngine(): void {
  if (shaderList) return;
  const base = folder();
  // Sin la lista de sombreados se arranca igual, más despacio.
  shaderList = shaderFile(base).catch(() => null);
  for (const file of ['wasm', 'pck'] as const) {
    early[file] = fetch(fileUrl(base, file), { priority: 'low' });
    // Si falla, lo ve quien la usa.
    early[file].catch(nothing);
  }
}

async function shaderFile(base: string): Promise<ShaderPack | null> {
  const { v } = __GODOT__.shaders;
  const packed = unzips();
  // Es pequeño y hace falta antes que lo demás.
  const r = await fetch(`${base}index.shaders.${packed ? 'bin' : 'json'}?v=${v}`, { priority: 'high' });
  if (!r.ok) return null;
  const text = packed ? new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))) : r;
  return (await text.json()) as ShaderPack;
}

const unzips = (): boolean => __GODOT__.packed && typeof DecompressionStream === 'function';
const fileUrl = (base: string, file: EngineFile): string =>
  `${base}index.${file}${file === 'wasm' && unzips() ? '.bin' : ''}?v=${__GODOT__[file].v}`;

async function start(el: HTMLCanvasElement): Promise<void> {
  const base = folder();
  prefetchEngine();
  allowShaders = warmShaders(el, shaderList!, isLite());
  await addScript(`${base}index.js?v=${__GODOT__.js.v}`);
  // Si una descarga falla del todo o el motor no llega a compilarse, Godot no avisa: su promesa se queda a medias.
  let giveUp: (err: unknown) => void = () => undefined;
  const broken = new Promise<never>((_, reject) => (giveUp = reject));
  const restore = serveFiles(base, giveUp);
  try {
    const engine = new window.Engine!({
      canvas: el,
      executable: 'index',
      // El tamaño del lienzo lo pone fit().
      canvasResizePolicy: 0,
      focusCanvas: false,
      fileSizes: { [`${base}index.wasm`]: __GODOT__.wasm.size, [`${base}index.pck`]: __GODOT__.pck.size },
      onProgress: (now: number, total: number) =>
        (engineProgress.value = total ? Math.min(1, now / total) : 0),
    });
    const booted = (async () => {
      await Promise.all([engine.init(`${base}index`), engine.preloadFile(`${base}index.pck`, 'index.pck')]);
      engineProgress.value = 1;
      // El sonido lo pone la web: Godot no abre su propia salida de audio.
      await engine.start({ args: ['--main-pack', 'index.pck', '--audio-driver', 'Dummy'] });
    })();
    await Promise.race([booted, broken]);
  } finally {
    restore();
  }
}

function addScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(src));
    document.head.append(script);
  });
}

/**
 * Godot pide `index.wasm` e `index.pck` con fetch(). Mientras arranca se le entregan los ficheros con su huella en
 * la dirección (así la caché nunca mezcla versiones) y, si están, comprimidos: el motor baja de 13,7 a 4 MB aunque el
 * servidor no comprima. Se descomprimen al vuelo y el navegador los compila mientras llegan.
 */
function serveFiles(base: string, giveUp: (err: unknown) => void): () => void {
  const original = window.fetch;
  const failures = { wasm: 0, pck: 0 };
  let arrived = 0;
  const get = async (file: EngineFile): Promise<Response> => {
    const ahead = early[file];
    delete early[file];
    const r = await (ahead ?? original.call(window, fileUrl(base, file)));
    if (!r.ok) throw new Error(`${r.status} ${file}`);
    return r;
  };
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const file = url === `${base}index.wasm` ? 'wasm' : url === `${base}index.pck` ? 'pck' : null;
    if (!file) return original.call(window, input, init);
    try {
      let r = await get(file);
      if (file === 'wasm' && unzips()) {
        const unzip = new DecompressionStream('gzip');
        // Si se corta a mitad de descarga, tampoco se enteraría nadie.
        r.body!.pipeTo(unzip.writable).catch(giveUp);
        r = new Response(unzip.readable, { headers: { 'content-type': 'application/wasm' } });
      }
      if (++arrived === 2) setTimeout(() => giveUp(new Error('Godot no arranca')), START_LIMIT_MS);
      return r;
    } catch (err) {
      if (++failures[file] >= DOWNLOAD_TRIES) giveUp(err);
      throw err;
    }
  };
  return () => (window.fetch = original);
}

// ── Resolución ───────────────────────────────────────────────────────────────
// Los móviles tienen hasta tres píxeles por punto; más allá de dos no se nota y cuesta el doble. En automático se
// baja un escalón si no llega a unos 40 fotogramas por segundo.
const CAP = { high: 3, medium: 1.5, low: 1 } as const;
const STEPS = [1, 1.25, 1.5, 2] as const;

function density(): number {
  const g = graphics.value;
  const cap = g === 'auto' ? STEPS[pixelStep.value ?? STEPS.length - 1]! : CAP[g];
  return Math.min(window.devicePixelRatio || 1, cap);
}

function fit(): void {
  if (!canvas?.clientWidth) return;
  const k = density();
  const w = Math.max(1, Math.round(canvas.clientWidth * k));
  const h = Math.max(1, Math.round(canvas.clientHeight * k));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

const WINDOW = 75;
const SLOW_MS = 25;
const FAST_MS = 17.4;
let frames = 0;
let total = 0;
let quiet = 0;
let before: { step: number; mean: number } | null = null;
let settled = false;
let raised = false;

/** Tras montar una escena hay tirones que no dicen nada del aparato: no se miden. */
export function skipFrames(seconds = 3): void {
  quiet = performance.now() + seconds * 1000;
  frames = total = 0;
}

/** Mide cada fotograma y ajusta la resolución. */
export function sampleFrame(ms: number): void {
  if (settled || graphics.value !== 'auto' || document.hidden || ms > 300 || performance.now() < quiet)
    return;
  total += ms;
  if (++frames < WINDOW) return;
  const mean = total / frames;
  frames = total = 0;
  const step = pixelStep.value ?? STEPS.length - 1;
  // Bajar no ha servido: el límite no son los píxeles (ahorro de batería, por ejemplo). Se deshace y no se insiste.
  if (before && mean > before.mean * 0.92) {
    pixelStep.value = before.step;
    settled = true;
    fit();
    return;
  }
  before = null;
  // Si va sobrado y otro día hubo que bajar, se prueba una vez a recuperar un escalón.
  if (mean < FAST_MS && step < STEPS.length - 1 && !raised) {
    raised = true;
    pixelStep.value = step + 1;
    skipFrames(1);
    fit();
    return;
  }
  // Solo cuentan los escalones por debajo de lo que da la pantalla.
  let next = step;
  while (next > 0 && STEPS[next]! >= density()) next--;
  if (mean < SLOW_MS || next === step) return;
  before = { step, mean };
  pixelStep.value = next;
  skipFrames(1);
  fit();
}
