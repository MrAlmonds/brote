// Los tres minijuegos del hospital: trazabilidad en la central, limpieza exprés y residuos y muestras.
// Reglas puras (sin lienzo ni DOM): reciben los toques del jugador y avanzan. No tocan la simulación.
//
// Duran un minuto, se encuentran tocando cosas de la planta (nunca se abren solos) y dan como mucho un
// premio por semana de juego, por jugar y no por puntuar: lo reparte el motor, no esto.
//
// Lo que enseñan sí es verdad: el material de un ciclo fallido hay que trazarlo caja por caja; se limpia
// de lo limpio a lo sucio y sin volver atrás; y cada residuo va a su contenedor (el citotóxico no va al
// de biosanitario, y una muestra no es un residuo).

import { Rng } from '../../engine/rng';
import type { MinigameId } from '../../engine/types';

/**
 * Lienzo virtual: todo se dibuja aquí dentro y la vista lo escala. Se adapta a la forma de la pantalla
 * (el móvil en vertical no es el mismo sitio que una pantalla apaisada), así que se fija antes de empezar.
 */
export let W = 1000;
export let H = 700;

/** Fija el lienzo a la forma de la pantalla, entre apaisado y vertical. */
export function setSize(width: number, height: number): void {
  const ratio = Math.min(1.6, Math.max(0.56, width / Math.max(1, height)));
  const area = 1000 * 700;
  W = Math.round(Math.sqrt(area * ratio));
  H = Math.round(Math.sqrt(area / ratio));
}
/** Lo que dura una partida, en segundos. */
export const ROUND_S = 60;

export type Beat =
  | { type: 'good' }
  | { type: 'bad' }
  | { type: 'pick' }
  | { type: 'miss' }
  | { type: 'round' }
  | { type: 'over' };

export interface Common {
  /** Segundos que quedan. */
  left: number;
  score: number;
  hits: number;
  mistakes: number;
  over: boolean;
  beats: Beat[];
}

// ─── Trazabilidad en la central ───────────────────────────────────────────────

export interface Tray {
  id: number;
  /** Etiqueta del lote de la caja. */
  lot: string;
  x: number;
  y: number;
  /** Ya resuelta: retirada (la del lote malo) o dejada pasar. */
  taken: 'pulled' | 'passed' | null;
  /** Destello al tocarla. */
  flash: number;
}

export interface Trace extends Common {
  kind: 'trace';
  /** El lote cuyo control ha salido positivo: hay que retirar sus cajas. */
  target: string;
  /** Segundos hasta que cambie el aviso. */
  swap: number;
  trays: Tray[];
  rng: Rng;
  next: number;
  spawn: number;
}

const LOTS = ['L041', 'L042', 'L043', 'L044', 'L045'];
/** Velocidad de la cinta (unidades por segundo). */
const BELT = 150;
export const TRAY_W = 120;
export const TRAY_H = 78;
/** Las tres alturas de la cinta, repartidas por el alto que haya. */
export const lanes = (): number[] => [0.3, 0.5, 0.7].map((k) => Math.round(H * k));

function newTrace(rng: Rng): Trace {
  return {
    kind: 'trace',
    left: ROUND_S,
    score: 0,
    hits: 0,
    mistakes: 0,
    over: false,
    beats: [],
    target: LOTS[rng.int(LOTS.length)]!,
    swap: 14,
    trays: [],
    rng,
    next: 1,
    spawn: 0.4,
  };
}

function stepTrace(g: Trace, dt: number): void {
  const lane = lanes();
  g.spawn -= dt;
  if (g.spawn <= 0) {
    g.spawn = 0.55 + g.rng.next() * 0.5;
    // Una de cada tres cajas es del lote que se busca: hay que mirar la etiqueta, no el ritmo.
    const lot = g.rng.next() < 0.34 ? g.target : LOTS[g.rng.int(LOTS.length)]!;
    g.trays.push({
      id: g.next++,
      lot,
      x: W + TRAY_W,
      y: lane[g.rng.int(lane.length)]!,
      taken: null,
      flash: 0,
    });
  }
  for (const t of g.trays) {
    t.x -= BELT * dt;
    t.flash = Math.max(0, t.flash - dt * 3);
  }
  // Las cajas que se van: si era del lote malo y nadie la retiró, se ha operado con ella.
  for (const t of g.trays)
    if (t.x < -TRAY_W && t.taken === null) {
      if (t.lot === g.target) {
        g.mistakes++;
        g.score = Math.max(0, g.score - 15);
        g.beats.push({ type: 'miss' });
      }
      t.taken = 'passed';
    }
  g.trays = g.trays.filter((t) => t.x > -TRAY_W * 2);
  g.swap -= dt;
  if (g.swap <= 0) {
    g.swap = 12 + g.rng.next() * 6;
    let lot = g.target;
    while (lot === g.target) lot = LOTS[g.rng.int(LOTS.length)]!;
    g.target = lot;
    g.beats.push({ type: 'round' });
  }
}

function tapTrace(g: Trace, x: number, y: number): void {
  const hit = g.trays.find(
    (t) =>
      t.taken === null &&
      Math.abs(x - t.x) < TRAY_W / 2 + 10 &&
      Math.abs(y - t.y) < TRAY_H / 2 + 10 &&
      t.x < W,
  );
  if (!hit) return;
  hit.flash = 1;
  if (hit.lot === g.target) {
    hit.taken = 'pulled';
    g.hits++;
    g.score += 25;
    g.beats.push({ type: 'good' });
  } else {
    // Retirar una caja buena también cuesta: el quirófano se queda sin material.
    hit.taken = 'pulled';
    g.mistakes++;
    g.score = Math.max(0, g.score - 10);
    g.beats.push({ type: 'bad' });
  }
}

// ─── Limpieza exprés ──────────────────────────────────────────────────────────

export interface Spot {
  id: number;
  x: number;
  y: number;
  r: number;
  /** Orden en que toca limpiarlo: 0 es lo más limpio. */
  order: number;
  done: boolean;
  flash: number;
  /** Nombre del punto, para rotularlo. */
  key: SpotKey;
}

export type SpotKey = 'rail' | 'table' | 'pump' | 'bed' | 'button' | 'sink' | 'toilet';
/** De lo limpio a lo sucio: el orden correcto de la bayeta. */
const CLEAN_ORDER: SpotKey[] = ['rail', 'table', 'pump', 'button', 'bed', 'sink', 'toilet'];

export interface Clean extends Common {
  kind: 'clean';
  spots: Spot[];
  /** Cuál toca ahora. */
  next: number;
  room: number;
  rng: Rng;
  shake: number;
}

function layout(g: Clean): void {
  const n = Math.min(CLEAN_ORDER.length, 4 + g.room);
  const keys = CLEAN_ORDER.slice(0, n);
  const spots: Spot[] = [];
  const cols = Math.ceil(n / 2);
  const rowsTotal = Math.ceil(n / cols);
  keys.forEach((key, i) => {
    // Rejilla barajada: el orden correcto nunca es el de izquierda a derecha.
    const slot = spots.length;
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    spots.push({
      id: slot,
      x: W * 0.16 + col * ((W * 0.68) / Math.max(1, cols - 1 || 1)),
      y: H / 2 + (row - (rowsTotal - 1) / 2) * H * 0.3,
      r: Math.round(Math.min(W, H) * 0.09),
      order: i,
      done: false,
      flash: 0,
      key,
    });
  });
  // Se barajan las posiciones, no el orden de limpieza.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = g.rng.int(i + 1);
    const a = spots[i]!;
    const b = spots[j]!;
    [a.x, b.x] = [b.x, a.x];
    [a.y, b.y] = [b.y, a.y];
  }
  g.spots = spots;
  g.next = 0;
}

function newClean(rng: Rng): Clean {
  const g: Clean = {
    kind: 'clean',
    left: ROUND_S,
    score: 0,
    hits: 0,
    mistakes: 0,
    over: false,
    beats: [],
    spots: [],
    next: 0,
    room: 1,
    rng,
    shake: 0,
  };
  layout(g);
  return g;
}

function stepClean(g: Clean, dt: number): void {
  g.shake = Math.max(0, g.shake - dt * 3);
  for (const s of g.spots) s.flash = Math.max(0, s.flash - dt * 3);
}

function tapClean(g: Clean, x: number, y: number): void {
  const hit = g.spots.find((s) => !s.done && Math.hypot(x - s.x, y - s.y) < s.r + 14);
  if (!hit) return;
  hit.flash = 1;
  if (hit.order === g.next) {
    hit.done = true;
    g.next++;
    g.hits++;
    g.score += 20;
    g.beats.push({ type: 'good' });
    if (g.spots.every((s) => s.done)) {
      g.score += 40;
      g.room++;
      g.beats.push({ type: 'round' });
      layout(g);
    }
  } else {
    // Volver atrás o saltarse un punto: la bayeta lleva lo sucio a lo limpio.
    g.mistakes++;
    g.score = Math.max(0, g.score - 15);
    g.shake = 1;
    g.beats.push({ type: 'bad' });
  }
}

// ─── Residuos y muestras ──────────────────────────────────────────────────────

export type BinId = 'general' | 'bio' | 'cyto' | 'lab';
export type ItemKey =
  'paper' | 'cup' | 'wrapper' | 'glove' | 'gauze' | 'needle' | 'chemo' | 'chemoBag' | 'swab' | 'blood';

/** A qué contenedor va cada cosa. Esto no es diseño de juego: es la clasificación de verdad. */
export const BIN_OF: Record<ItemKey, BinId> = {
  paper: 'general',
  cup: 'general',
  wrapper: 'general',
  glove: 'bio',
  gauze: 'bio',
  needle: 'bio',
  chemo: 'cyto',
  chemoBag: 'cyto',
  swab: 'lab',
  blood: 'lab',
};
export const BINS: BinId[] = ['general', 'bio', 'cyto', 'lab'];
const ITEMS = Object.keys(BIN_OF) as ItemKey[];

export interface Waste extends Common {
  kind: 'waste';
  /** Lo que hay ahora en la mano. */
  item: ItemKey;
  /** Segundos para decidir con esta pieza. */
  fuse: number;
  /** Lo que se tardó en pensarlo, para la animación. */
  flash: { bin: BinId; good: boolean; life: number } | null;
  rng: Rng;
  /** Rachas: dos seguidas bien suben la puntuación. */
  streak: number;
}

const FUSE_S = 5;

function newWaste(rng: Rng): Waste {
  return {
    kind: 'waste',
    left: ROUND_S,
    score: 0,
    hits: 0,
    mistakes: 0,
    over: false,
    beats: [],
    item: ITEMS[rng.int(ITEMS.length)]!,
    fuse: FUSE_S,
    flash: null,
    rng,
    streak: 0,
  };
}

function nextItem(g: Waste): void {
  let item = g.item;
  while (item === g.item) item = ITEMS[g.rng.int(ITEMS.length)]!;
  g.item = item;
  g.fuse = FUSE_S;
}

function stepWaste(g: Waste, dt: number): void {
  if (g.flash) {
    g.flash.life -= dt * 2.5;
    if (g.flash.life <= 0) g.flash = null;
  }
  g.fuse -= dt;
  if (g.fuse <= 0) {
    g.mistakes++;
    g.streak = 0;
    g.score = Math.max(0, g.score - 5);
    g.beats.push({ type: 'miss' });
    nextItem(g);
  }
}

/** Soltar la pieza en un contenedor. */
export function dropIn(g: Waste, bin: BinId): void {
  const good = BIN_OF[g.item] === bin;
  g.flash = { bin, good, life: 1 };
  if (good) {
    g.hits++;
    g.streak++;
    g.score += 20 + Math.min(20, (g.streak - 1) * 5);
    g.beats.push({ type: 'good' });
  } else {
    g.mistakes++;
    g.streak = 0;
    g.score = Math.max(0, g.score - 15);
    g.beats.push({ type: 'bad' });
  }
  nextItem(g);
}

// ─── Lo común ─────────────────────────────────────────────────────────────────

export type Game = Trace | Clean | Waste;

export function newGame(id: MinigameId, seed: number): Game {
  const rng = Rng.from(seed, 'minigame');
  if (id === 'trace') return newTrace(rng);
  if (id === 'clean') return newClean(rng);
  return newWaste(rng);
}

/** Avanza el juego `dt` segundos. Devuelve los sonidos de lo que ha pasado. */
export function step(g: Game, dt: number): Beat[] {
  g.beats = [];
  if (g.over) return g.beats;
  g.left = Math.max(0, g.left - dt);
  if (g.kind === 'trace') stepTrace(g, dt);
  else if (g.kind === 'clean') stepClean(g, dt);
  else stepWaste(g, dt);
  if (g.left <= 0) {
    g.over = true;
    g.beats.push({ type: 'over' });
  }
  return g.beats;
}

/** Un toque en el lienzo, en coordenadas del juego. */
export function tap(g: Game, x: number, y: number): Beat[] {
  g.beats = [];
  if (g.over) return g.beats;
  if (g.kind === 'trace') tapTrace(g, x, y);
  else if (g.kind === 'clean') tapClean(g, x, y);
  else {
    const bin = binAt(x, y);
    if (bin) dropIn(g, bin);
  }
  return g.beats;
}

/** Dónde está cada contenedor en el lienzo (lo usan las reglas y el dibujo). */
export function binBox(bin: BinId): { x: number; y: number; w: number; h: number } {
  const i = BINS.indexOf(bin);
  const cols = H > W ? 2 : BINS.length;
  const rows = BINS.length / cols;
  const w = Math.round((W * 0.84) / cols - 16);
  const h = Math.round(H * (rows > 1 ? 0.16 : 0.27));
  const gapX = (W - cols * w) / (cols + 1);
  const col = i % cols;
  const row = Math.floor(i / cols);
  // Se deja sitio abajo para el rótulo de lo que hay que hacer.
  const top = H - rows * (h + 24) - H * 0.07;
  return { x: gapX + col * (w + gapX), y: top + row * (h + 24), w, h };
}

function binAt(x: number, y: number): BinId | null {
  for (const bin of BINS) {
    const b = binBox(bin);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return bin;
  }
  return null;
}

/** Qué tal ha ido: sirve para el texto del final (el premio no depende de esto). */
export function verdict(g: Game): 'great' | 'ok' | 'poor' {
  const total = g.hits + g.mistakes;
  if (total === 0) return 'poor';
  const rate = g.hits / total;
  return rate >= 0.85 ? 'great' : rate >= 0.6 ? 'ok' : 'poor';
}
