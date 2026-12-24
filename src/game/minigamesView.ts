// Dibuja los tres minijuegos en un lienzo. Solo lee el estado de logic/minigames.ts: ni reglas ni DOM.
// Mismo lenguaje que el diorama: petróleo y marfil, cantos inferiores y nada que parpadee sin motivo.

import {
  BINS,
  BIN_OF,
  H,
  lanes,
  ROUND_S,
  TRAY_H,
  TRAY_W,
  W,
  binBox,
  type BinId,
  type Clean,
  type Game,
  type ItemKey,
  type Spot,
  type Trace,
  type Waste,
} from './logic/minigames';

const INK = '#123038';
const MILK = '#f6f1e6';
const TEAL = '#2b6b7d';
const GOOD = '#2f9e6e';
const BAD = '#d2553f';
const WARN = '#e6a23c';

const BIN_COLOR: Record<BinId, string> = {
  general: '#5c6b70',
  bio: '#d2553f',
  cyto: '#7b5ea7',
  lab: '#2b6b7d',
};

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size = 24): void {
  c.font = `600 ${size}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}

/** El fondo común: suelo de sala y una banda de rótulo arriba. */
function floor(c: CanvasRenderingContext2D, tint: string): void {
  c.fillStyle = tint;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(18,48,56,0.05)';
  for (let x = 0; x < W; x += 100) c.fillRect(x, 0, 50, H);
}

// ─── Trazabilidad ─────────────────────────────────────────────────────────────

function drawTrace(c: CanvasRenderingContext2D, g: Trace): void {
  floor(c, '#e7eef0');
  // La cinta.
  for (const y of lanes()) {
    c.fillStyle = '#cfdde1';
    round(c, 0, y - TRAY_H / 2 - 16, W, TRAY_H + 32, 10);
    c.fill();
    c.fillStyle = '#b6c9ce';
    const phase = ((ROUND_S - g.left) * 150) % 40;
    for (let x = -phase; x < W; x += 40) c.fillRect(x, y - TRAY_H / 2 - 16, 6, 6);
  }
  for (const t of g.trays) {
    const bad = t.lot === g.target;
    c.save();
    c.translate(t.x, t.y);
    if (t.taken === 'pulled') c.globalAlpha = 0.35;
    c.fillStyle = 'rgba(18,48,56,0.18)';
    round(c, -TRAY_W / 2 + 4, -TRAY_H / 2 + 8, TRAY_W, TRAY_H, 10);
    c.fill();
    c.fillStyle = t.flash > 0 ? (bad ? GOOD : BAD) : '#dfe9ec';
    round(c, -TRAY_W / 2, -TRAY_H / 2, TRAY_W, TRAY_H, 10);
    c.fill();
    c.strokeStyle = TEAL;
    c.lineWidth = 3;
    c.stroke();
    // Papel de empaquetado y su indicador.
    c.fillStyle = MILK;
    round(c, -TRAY_W / 2 + 10, -TRAY_H / 2 + 10, TRAY_W - 20, 26, 6);
    c.fill();
    c.fillStyle = bad && t.taken ? BAD : '#8aa3ab';
    c.fillRect(-TRAY_W / 2 + 16, -TRAY_H / 2 + 16, 18, 14);
    c.fillStyle = INK;
    label(c, t.lot, 0, 14, 26);
    c.restore();
  }
}

// ─── Limpieza exprés ──────────────────────────────────────────────────────────

const CLEAN_SHAPE: Record<Spot['key'], string> = {
  rail: 'M -40 -6 h 80 v 12 h -80 z',
  table: 'M -42 -24 h 84 v 20 h -84 z M -34 -4 h 10 v 30 h -10 z M 24 -4 h 10 v 30 h -10 z',
  pump: 'M -16 -34 h 32 v 60 h -32 z M -4 -44 h 8 v 10 h -8 z',
  bed: 'M -46 -16 h 92 v 26 h -92 z M -46 -24 h 16 v 10 h -16 z',
  button: 'M -22 -22 h 44 v 44 h -44 z',
  sink: 'M -38 -10 h 76 v 28 h -76 z M -4 -34 h 8 v 24 h -8 z',
  toilet: 'M -26 -18 h 52 v 26 h -52 z M -14 8 h 28 v 18 h -28 z',
};

function drawClean(c: CanvasRenderingContext2D, g: Clean, labels: (k: Spot['key']) => string): void {
  c.save();
  if (g.shake > 0) c.translate((Math.random() - 0.5) * 12 * g.shake, 0);
  floor(c, '#eef1e9');
  for (const s of g.spots) {
    c.save();
    c.translate(s.x, s.y);
    const next = !s.done && s.order === g.next;
    c.fillStyle = s.done ? 'rgba(47,158,110,0.18)' : next ? 'rgba(43,107,125,0.14)' : 'rgba(18,48,56,0.06)';
    c.beginPath();
    c.arc(0, 0, s.r + (s.flash > 0 ? 10 : 0), 0, Math.PI * 2);
    c.fill();
    if (next) {
      c.strokeStyle = TEAL;
      c.lineWidth = 4;
      c.setLineDash([10, 8]);
      c.stroke();
      c.setLineDash([]);
    }
    c.fillStyle = s.done ? GOOD : s.flash > 0 ? BAD : INK;
    c.save();
    c.scale(s.r / 52, s.r / 52);
    c.fill(new Path2D(CLEAN_SHAPE[s.key]));
    c.restore();
    c.fillStyle = INK;
    label(c, labels(s.key), 0, s.r + 24, 22);
    if (s.done) {
      c.strokeStyle = GOOD;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(-18, 2);
      c.lineTo(-4, 16);
      c.lineTo(20, -14);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

// ─── Residuos y muestras ──────────────────────────────────────────────────────

const ITEM_SHAPE: Record<ItemKey, (c: CanvasRenderingContext2D) => void> = {
  paper: (c) => {
    c.fillStyle = MILK;
    round(c, -44, -56, 88, 112, 8);
    c.fill();
    c.fillStyle = '#b6c9ce';
    for (let i = 0; i < 5; i++) c.fillRect(-30, -36 + i * 18, 60, 6);
  },
  cup: (c) => {
    c.fillStyle = '#e8e2d4';
    c.beginPath();
    c.moveTo(-34, -46);
    c.lineTo(34, -46);
    c.lineTo(24, 52);
    c.lineTo(-24, 52);
    c.closePath();
    c.fill();
  },
  wrapper: (c) => {
    c.fillStyle = '#9fb7bd';
    round(c, -50, -34, 100, 68, 14);
    c.fill();
    c.fillStyle = MILK;
    round(c, -30, -16, 60, 32, 8);
    c.fill();
  },
  glove: (c) => {
    c.fillStyle = '#7fd0e0';
    round(c, -34, -20, 68, 72, 14);
    c.fill();
    for (let i = 0; i < 4; i++) {
      round(c, -34 + i * 18, -54, 14, 40, 7);
      c.fill();
    }
  },
  gauze: (c) => {
    c.fillStyle = MILK;
    round(c, -46, -40, 92, 80, 10);
    c.fill();
    c.fillStyle = '#d7504a';
    c.beginPath();
    c.arc(6, 2, 20, 0, Math.PI * 2);
    c.fill();
  },
  needle: (c) => {
    c.fillStyle = '#dfe9ec';
    round(c, -50, -14, 72, 28, 8);
    c.fill();
    c.fillStyle = '#8aa3ab';
    c.fillRect(22, -4, 44, 8);
  },
  chemo: (c) => {
    c.fillStyle = '#c9b6e8';
    round(c, -28, -50, 56, 100, 12);
    c.fill();
    c.fillStyle = '#7b5ea7';
    label(c, '☣', 0, 0, 46);
  },
  chemoBag: (c) => {
    c.fillStyle = '#d9c9f0';
    round(c, -40, -52, 80, 96, 22);
    c.fill();
    c.fillStyle = '#7b5ea7';
    c.fillRect(-6, 44, 12, 22);
    label(c, '☣', 0, -6, 40);
  },
  swab: (c) => {
    c.fillStyle = '#cfe3ea';
    round(c, -16, -56, 32, 112, 14);
    c.fill();
    c.fillStyle = '#2b6b7d';
    round(c, -16, -56, 32, 22, 10);
    c.fill();
  },
  blood: (c) => {
    c.fillStyle = '#e2ecef';
    round(c, -18, -56, 36, 112, 16);
    c.fill();
    c.fillStyle = '#b23b2e';
    round(c, -18, 0, 36, 56, 16);
    c.fill();
    c.fillStyle = '#7b2f24';
    round(c, -18, -58, 36, 20, 8);
    c.fill();
  },
};

function drawWaste(
  c: CanvasRenderingContext2D,
  g: Waste,
  names: { bin: (b: BinId) => string; item: (i: ItemKey) => string },
): void {
  floor(c, '#eceff0');
  // La pieza que se tiene en la mano, con su cuenta atrás.
  c.save();
  c.translate(W / 2, H * 0.22);
  c.scale(Math.min(W, H) / 560, Math.min(W, H) / 560);
  ITEM_SHAPE[g.item](c);
  c.restore();
  c.fillStyle = INK;
  label(c, names.item(g.item), W / 2, H * 0.36, 30);
  const frac = Math.max(0, g.fuse / 5);
  c.fillStyle = 'rgba(18,48,56,0.12)';
  round(c, W / 2 - 150, H * 0.41, 300, 16, 8);
  c.fill();
  c.fillStyle = frac < 0.3 ? BAD : TEAL;
  round(c, W / 2 - 150, H * 0.41, 300 * frac, 16, 8);
  c.fill();

  for (const bin of BINS) {
    const b = binBox(bin);
    const lit = g.flash?.bin === bin ? g.flash : null;
    c.fillStyle = 'rgba(18,48,56,0.16)';
    round(c, b.x + 5, b.y + 9, b.w, b.h, 16);
    c.fill();
    c.fillStyle = lit ? (lit.good ? GOOD : BAD) : BIN_COLOR[bin];
    round(c, b.x, b.y, b.w, b.h, 16);
    c.fill();
    // Tapa y pedal, para que se lea como un contenedor.
    c.fillStyle = 'rgba(255,255,255,0.22)';
    round(c, b.x - 6, b.y - 18, b.w + 12, 26, 10);
    c.fill();
    c.fillStyle = MILK;
    const words = names.bin(bin).split(' ');
    words.forEach((word, i) =>
      label(c, word, b.x + b.w / 2, b.y + b.h / 2 - ((words.length - 1) * 30) / 2 + i * 30, 26),
    );
  }
  // Pista discreta: dónde iría la pieza, solo cuando queda poco tiempo.
  if (g.fuse < 1.6) {
    const b = binBox(BIN_OF[g.item]);
    c.strokeStyle = WARN;
    c.lineWidth = 5;
    c.setLineDash([12, 10]);
    round(c, b.x - 8, b.y - 24, b.w + 16, b.h + 32, 18);
    c.stroke();
    c.setLineDash([]);
  }
}

export interface Names {
  spot: (k: Spot['key']) => string;
  bin: (b: BinId) => string;
  item: (i: ItemKey) => string;
}

/** Dibuja el juego en el lienzo, que ya viene escalado a W×H. */
export function drawMinigame(c: CanvasRenderingContext2D, g: Game, names: Names): void {
  c.clearRect(0, 0, W, H);
  if (g.kind === 'trace') drawTrace(c, g);
  else if (g.kind === 'clean') drawClean(c, g, names.spot);
  else drawWaste(c, g, names);
}

/** Ajusta el lienzo al tamaño de la pantalla y deja el contexto en coordenadas del juego. */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const c = canvas.getContext('2d');
  if (!c) return null;
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(box.width * dpr);
  canvas.height = Math.round(box.height * dpr);
  const k = Math.min(box.width / W, box.height / H);
  c.setTransform(k * dpr, 0, 0, k * dpr, ((box.width - W * k) / 2) * dpr, ((box.height - H * k) / 2) * dpr);
  return c;
}

/** Pasa un toque de la pantalla a coordenadas del juego. */
export function toGame(canvas: HTMLCanvasElement, cx: number, cy: number): { x: number; y: number } {
  const box = canvas.getBoundingClientRect();
  const k = Math.min(box.width / W, box.height / H);
  return {
    x: (cx - box.left - (box.width - W * k) / 2) / k,
    y: (cy - box.top - (box.height - H * k) / 2) / k,
  };
}
