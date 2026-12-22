// La película del brote sobre un canvas: el plano a oscuras, los portadores encendidos y cada contagio
// viajando hasta su cama, con una cámara que se acerca a las escenas. Solo pinta: qué se ve en cada momento
// lo decide src/game/logic/film.ts.

import type { BedId, FilmCarrier } from '../../engine';
import {
  alongPath,
  cometProgress,
  COMET_TICKS,
  filmFrame,
  filmPath,
  glideView,
  inScene,
  pathLength,
  sceneBeds,
  sceneView,
  TRIM,
  wideView,
  type FilmBeat,
  type FilmIndex,
  type FilmMap,
  type FilmView,
  type Playhead,
} from '../../game/logic/film';
import type { Point } from '../../game/logic/pathfinding';
import { STATUS_GLYPHS } from '../../game/logic/statusGlyphs';
import { iconLine, type IconName } from '../Icon';

/** Validados para daltonismo sobre el fondo oscuro de la película, todos contra todos. */
export const FILM_COLORS = {
  carrier: '#ea7324',
  infected: '#d9376a',
  /** Lo que el equipo sabía. */
  known: '#28a9c2',
  /** La partida sin intervenir. */
  none: '#b7cbd0',
} as const;

const INK = {
  wall: '#0a2730',
  floor: '#17434f',
  corridor: '#123843',
  edge: 'rgba(150, 214, 224, 0.16)',
  shade: 'rgba(4, 20, 26, 0.35)',
  bed: '#25616f',
  sheet: '#2f7686',
  pillow: '#8fc0c8',
  fixture: '#2b6b7a',
  clean: '#86b4bc',
  glow: '#ff9a4d',
  spark: '#fff3e4',
  chip: '#f5fafa',
  chipInk: '#12343d',
};

interface Line {
  path: Path2D;
  length: number;
}

export interface FilmStage {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  m: FilmMap;
  ix: FilmIndex;
  /** Ancho entre alto del encuadre. */
  ratio: number;
  /** Dónde está la cámara (null: aún no se ha pintado nada). */
  view: FilmView | null;
  /** El plano sin gente, ya dibujado desde ese encuadre. */
  still: HTMLCanvasElement;
  stillKey: string;
  /** Velo del foco de cada escena. */
  veil: HTMLCanvasElement;
  lines: WeakMap<readonly Point[], Line>;
  width: number;
  height: number;
  /** Píxeles por baldosa. */
  k: number;
}

export function filmStage(
  canvas: HTMLCanvasElement,
  m: FilmMap,
  ix: FilmIndex,
  ratio: number,
): FilmStage | null {
  const g = canvas.getContext('2d');
  if (!g) return null;
  return {
    canvas,
    g,
    m,
    ix,
    ratio,
    view: null,
    still: document.createElement('canvas'),
    stillKey: '',
    veil: document.createElement('canvas'),
    lines: new WeakMap(),
    width: 0,
    height: 0,
    k: 0,
  };
}

const px = (s: FilmStage, x: number) => (x - s.view!.x) * s.k + s.width / 2;
const py = (s: FilmStage, y: number) => (y - s.view!.y) * s.k + s.height / 2;

/** Ajusta los lienzos al hueco que tienen y coloca la cámara. Falso si aún no hay sitio. */
function fit(s: FilmStage, target: FilmView, ms: number): boolean {
  const width = Math.round(s.canvas.clientWidth);
  if (width < 10) return false;
  const height = Math.round(width / s.ratio);
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  if (s.canvas.width !== Math.round(width * dpr) || s.height !== height) {
    s.width = width;
    s.height = height;
    for (const c of [s.canvas, s.veil, s.still]) {
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
      c.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    s.stillKey = '';
  }
  s.view = s.view ? glideView(s.view, target, ms) : target;
  s.k = width / s.view.w;
  const key = `${s.view.x}|${s.view.y}|${s.view.w}`;
  if (key !== s.stillKey) {
    s.stillKey = key;
    drawStill(s, s.still.getContext('2d')!);
  }
  return true;
}

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

function drawStill(s: FilmStage, g: CanvasRenderingContext2D): void {
  const { k, m } = s;
  const { map, layout } = m;
  const edge = { x: map.width - 0.5 - TRIM, y: map.height - 0.5 - TRIM };
  g.clearRect(0, 0, s.width, s.height);
  const [left, top] = [px(s, TRIM - 0.5), py(s, TRIM - 0.5)];
  rounded(g, left, top, px(s, edge.x) - left, py(s, edge.y) - top, 0.7 * k);
  g.fillStyle = INK.wall;
  g.fill();
  const grow = 0.38;
  for (const r of map.rooms) {
    const [x0, y0] = [r.rect.x - 0.5 - grow, r.rect.y - 0.5 - grow];
    const x1 = Math.min(r.rect.x + r.rect.w - 0.5 + grow, edge.x - 0.12);
    const y1 = Math.min(r.rect.y + r.rect.h - 0.5 + grow, edge.y - 0.12);
    const box = [px(s, x0), py(s, y0), (x1 - x0) * k, (y1 - y0) * k, 0.42 * k] as const;
    rounded(g, ...box);
    g.fillStyle = r.kind === 'corridor' ? INK.corridor : INK.floor;
    g.fill();
    // Sombra del muro de arriba: la sala queda hundida, como en la maqueta.
    g.save();
    g.clip();
    g.fillStyle = INK.shade;
    g.fillRect(box[0], box[1], box[2], 0.2 * k);
    g.restore();
    rounded(g, ...box);
    g.lineWidth = 1;
    g.strokeStyle = INK.edge;
    g.stroke();
  }
  map.tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (tile === 'door') {
        g.fillStyle = INK.floor;
        g.fillRect(px(s, x - 0.42), py(s, y - 0.7), 0.84 * k, 1.4 * k);
      } else if (tile === 'nurse' || tile === 'storage') {
        rounded(g, px(s, x - 0.5), py(s, y - 0.32), 1.02 * k, 0.64 * k, 0.12 * k);
        g.fillStyle = INK.fixture;
        g.fill();
      } else if (tile === 'sink') {
        g.beginPath();
        g.arc(px(s, x), py(s, y - 0.12), 0.24 * k, 0, 2 * Math.PI);
        g.fillStyle = INK.fixture;
        g.fill();
        g.lineWidth = Math.max(1, 0.07 * k);
        g.strokeStyle = INK.pillow;
        g.stroke();
      }
    }),
  );
  for (const b of layout.beds) {
    const up = b.headDown ? -1 : 1;
    const head = b.headDown ? b.y - 0.72 : b.y - 0.78;
    rounded(g, px(s, b.x - 0.46), py(s, head), 0.92 * k, 1.5 * k, 0.2 * k);
    g.fillStyle = INK.bed;
    g.fill();
    rounded(g, px(s, b.x - 0.38), py(s, head + 0.08), 0.76 * k, 1.34 * k, 0.16 * k);
    g.fillStyle = INK.sheet;
    g.fill();
    rounded(g, px(s, b.x - 0.27), py(s, b.y - 0.62 * up) - 0.13 * k, 0.54 * k, 0.26 * k, 0.1 * k);
    g.fillStyle = INK.pillow;
    g.globalAlpha = 0.7;
    g.fill();
    g.globalAlpha = 1;
  }
}

/** Cómo viaja cada contagio. */
export const VIA_ICON: Partial<Record<FilmCarrier['route'], IconName>> = {
  hands: 'hand',
  sink: 'drain',
  environment: 'beds',
  equipment: 'device',
  import: 'transfer',
  scripted: 'transfer',
};

function strokeIcon(g: CanvasRenderingContext2D, d: string, x: number, y: number, size: number, w = 2.2) {
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 24, size / 24);
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(new Path2D(d));
  g.restore();
}

/** Dibuja un recorrido hasta la fracción `until`. El trazo se prepara una vez por recorrido. */
function trail(s: FilmStage, path: readonly Point[], until: number, alpha: number, width: number): void {
  if (path.length < 2 || until <= 0) return;
  let line = s.lines.get(path);
  if (!line) {
    const p = new Path2D();
    path.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
    line = { path: p, length: pathLength(path) };
    s.lines.set(path, line);
  }
  const { g } = s;
  g.save();
  g.translate(px(s, 0), py(s, 0));
  g.scale(s.k, s.k);
  g.globalAlpha = alpha;
  g.lineWidth = width / s.k;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = INK.glow;
  if (until < 1) g.setLineDash([line.length * until, line.length * 2]);
  g.stroke(line.path);
  g.restore();
}

/** Horas que tarda en apagarse el rastro de un contagio. */
const TRAIL_TICKS = 24 * 9;
const isArrival = (c: FilmCarrier) => c.route === 'import' || c.route === 'scripted';

export interface FilmShot {
  head: Playhead;
  beats: readonly FilmBeat[];
  scenes: ReadonlyMap<FilmCarrier, number>;
  /** Cuánto dura la escena en curso (para encender y apagar el foco). */
  hold: number;
  /** Cuánto se ven todos los contagios a la vez, de 0 a 1 (portada y final). */
  network: number;
  /** La cámara se acerca a las escenas. */
  close: boolean;
  /** Reloj para los latidos (0 = quietos). */
  pulse: number;
}

/** Pinta un fotograma; devuelve si la cámara sigue moviéndose. */
export function paintFilm(s: FilmStage, shot: FilmShot, ms: number): boolean {
  const { m, ix } = s;
  const { head, beats, scenes, hold, network, close } = shot;
  const beat = inScene(head) ? beats[head.beat] : undefined;
  const target = close ? sceneView(m, beat, s.ratio) : wideView(m, s.ratio);
  if (!fit(s, target, ms)) return false;
  const { g, k } = s;
  const focus = sceneBeds(beat);
  g.clearRect(0, 0, s.width, s.height);
  g.drawImage(s.still, 0, 0, s.width, s.height);

  // Rastros: el camino de cada contagio, que se apaga con los días.
  const thick = Math.max(1.3, Math.min(3, 0.1 * k));
  for (const c of ix.reel.carriers) {
    if (c.tick - COMET_TICKS > head.tick) break;
    const own = beat !== undefined && scenes.get(c) === head.beat;
    if (own || isArrival(c)) continue;
    const age = Math.max(0, head.tick - c.tick);
    const fading = age < TRAIL_TICKS ? 0.5 * (1 - age / TRAIL_TICKS) : 0;
    const alpha = Math.max(fading, 0.42 * network);
    if (alpha > 0.01) trail(s, filmPath(m, c), cometProgress(c, head, scenes), alpha, thick);
  }

  if (focus.length > 0) drawVeil(s, focus, Math.min(1, head.shown / 350, (hold - head.shown) / 350));
  if (beat && (beat.kind === 'spread' || beat.kind === 'arrival')) {
    const path = filmPath(m, beat.carrier);
    trail(s, path, 1, 0.25, thick * 1.4);
    trail(s, path, cometProgress(beat.carrier, head, scenes), 0.95, thick * 1.9);
  }

  drawPatients(s, shot);
  for (const id of focus) label(s, id);

  // Contagios en camino: una chispa con el icono de la vía por la que viaja.
  for (const c of ix.reel.carriers) {
    if (c.tick - COMET_TICKS > head.tick) break;
    const f = cometProgress(c, head, scenes);
    if (f <= 0 || f >= 1) continue;
    const own = beat !== undefined && scenes.get(c) === head.beat;
    const path = filmPath(m, c);
    const at = alongPath(path, f) ?? m.layout.bedById.get(c.bedId);
    if (!at) continue;
    spark(s, px(s, at.x), py(s, at.y), path.length < 2 ? f : 1, own ? 1 : 0.6);
    if (own) viaChip(s, px(s, at.x), py(s, at.y), VIA_ICON[c.route] ?? 'hand');
  }

  // Un positivo: una onda que sale de la cama.
  if (beat?.kind === 'known') {
    const at = m.layout.bedById.get(beat.carrier.bedId);
    const f = Math.min(1, head.shown / 1100);
    if (at && f < 1) {
      g.globalAlpha = 1 - f;
      ring(g, px(s, at.x), py(s, at.y), dotSize(k) + 2 + f * 2.4 * k, 3);
      g.globalAlpha = 1;
    }
  }
  return s.view !== target;
}

const dotSize = (k: number) => Math.max(4.6, Math.min(15, 0.46 * k));

/** Los limpios, discretos; los portadores, encendidos; y con aro los que el equipo conocía. */
function drawPatients(s: FilmStage, { head, scenes, pulse }: FilmShot): void {
  const { g, k, m, ix } = s;
  const r = dotSize(k);
  for (const b of filmFrame(ix, Math.min(head.tick, ix.reel.endTick - 1))) {
    const at = m.layout.bedById.get(b.bedId);
    if (!at) continue;
    const [x, y] = [px(s, at.x), py(s, at.y)];
    const landed = !b.carrier || cometProgress(b.carrier, head, scenes) >= 1;
    g.globalAlpha = Math.max(0.15, Math.min(1, (head.tick - b.from + 3) / 6, (b.to - head.tick) / 5));
    if (b.look === 'clean' || !landed) {
      g.beginPath();
      g.arc(x, y, r * 0.56, 0, 2 * Math.PI);
      g.fillStyle = INK.clean;
      g.fill();
      if (b.known) ring(g, x, y, r * 0.56 + 2.2, 1.6);
      continue;
    }
    const color = b.look === 'infected' ? FILM_COLORS.infected : FILM_COLORS.carrier;
    // Lo que nadie sabe late.
    const beatOf = b.known || !pulse ? 0 : 0.5 + 0.5 * Math.sin(pulse / 260 + at.x);
    const halo = g.createRadialGradient(x, y, r * 0.6, x, y, r * (2 + 0.6 * beatOf));
    halo.addColorStop(0, `${color}aa`);
    halo.addColorStop(1, `${color}00`);
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y, r * 2.6, 0, 2 * Math.PI);
    g.fill();
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = color;
    g.fill();
    if (b.known) ring(g, x, y, r + 2.4, Math.max(1.8, Math.min(3.4, 0.11 * k)));
    const glyph = STATUS_GLYPHS[b.look === 'infected' ? 'infected' : 'colonized'];
    g.strokeStyle = '#ffffff';
    strokeIcon(g, glyph.d, x, y, r * 1.9, glyph.width);
  }
  g.globalAlpha = 1;
}

function ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, w: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.lineWidth = w;
  g.strokeStyle = FILM_COLORS.known;
  g.stroke();
}

/** Oscurece la planta salvo las camas de la escena. */
function drawVeil(s: FilmStage, beds: readonly BedId[], strength: number): void {
  if (strength <= 0) return;
  const v = s.veil.getContext('2d')!;
  v.clearRect(0, 0, s.width, s.height);
  v.globalCompositeOperation = 'source-over';
  const [left, top] = [px(s, TRIM - 0.5), py(s, TRIM - 0.5)];
  const { width, height } = s.m.map;
  rounded(v, left, top, px(s, width - 0.5 - TRIM) - left, py(s, height - 0.5 - TRIM) - top, 0.7 * s.k);
  v.fillStyle = `rgba(4, 18, 24, ${0.55 * strength})`;
  v.fill();
  v.globalCompositeOperation = 'destination-out';
  for (const id of beds) {
    const b = s.m.layout.bedById.get(id);
    if (!b) continue;
    const [x, y, r] = [px(s, b.x), py(s, b.y), Math.max(26, 3.1 * s.k)];
    const hole = v.createRadialGradient(x, y, r * 0.35, x, y, r);
    hole.addColorStop(0, 'rgba(0, 0, 0, 1)');
    hole.addColorStop(1, 'rgba(0, 0, 0, 0)');
    v.fillStyle = hole;
    v.beginPath();
    v.arc(x, y, r, 0, 2 * Math.PI);
    v.fill();
  }
  s.g.drawImage(s.veil, 0, 0, s.width, s.height);
}

function spark(s: FilmStage, x: number, y: number, grow: number, alpha: number): void {
  const { g, k } = s;
  const r = Math.max(7, Math.min(24, 0.85 * k)) * (0.7 + 0.3 * grow);
  const glow = g.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, INK.spark);
  glow.addColorStop(0.28, INK.glow);
  glow.addColorStop(1, 'rgba(255, 154, 77, 0)');
  g.globalAlpha = alpha;
  g.fillStyle = glow;
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fill();
  g.globalAlpha = 1;
}

/** Chapa con el icono de la vía (manos, desagüe, superficies…), encima de la chispa. */
function viaChip(s: FilmStage, x: number, y: number, icon: IconName): void {
  const { g } = s;
  const r = Math.max(12, Math.min(18, 0.62 * s.k));
  const cy = Math.max(r + 2, y - r * 2);
  const cx = Math.max(r + 2, Math.min(s.width - r - 2, x));
  g.beginPath();
  g.arc(cx, cy, r, 0, 2 * Math.PI);
  g.fillStyle = INK.chip;
  g.fill();
  g.strokeStyle = INK.chipInk;
  strokeIcon(g, iconLine(icon), cx, cy, r * 1.35, 2.3);
}

/** Rótulo de la cama, hacia el lado de los pies para no tapar al paciente. */
function label(s: FilmStage, id: BedId): void {
  const { g, k } = s;
  const b = s.m.layout.bedById.get(id);
  if (!b) return;
  const size = Math.max(11, Math.min(15, 0.56 * k));
  g.font = `800 ${size}px system-ui, sans-serif`;
  const w = g.measureText(id).width + size * 0.9;
  const h = size * 1.55;
  const gap = dotSize(k) + 6;
  const x = Math.max(2, Math.min(s.width - w - 2, px(s, b.x) - w / 2));
  const y = Math.max(2, Math.min(s.height - h - 2, b.headDown ? py(s, b.y) - gap - h : py(s, b.y) + gap));
  rounded(g, x, y, w, h, h / 2);
  g.fillStyle = INK.chip;
  g.fill();
  g.fillStyle = INK.chipInk;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(id, x + w / 2, y + h / 2 + 0.5);
}
