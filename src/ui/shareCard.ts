// Imagen para compartir el resultado: la placa de la planta, las estrellas y dos placas de cultivo, la de la partida y la
// de la misma planta sin hacer nada, con una colonia por cada adquisición. Se dibuja en el navegador; no se envía nada.

import type { Debrief } from '../engine';
import { GUIDE, WARD_SIGN } from '../game/logic/wardSigns';
import type { Translate } from '../i18n/t';
import { formatNumber } from './format';
import { DISH, LETTERS, STAR } from './Icon';

const W = 1080;
const H = 1350;
/** Mismos colores que los tokens de styles.css. */
const C = {
  back: '#122f40',
  ink: '#132c3b',
  soft: '#4a6270',
  paper: '#ffffff',
  agar: '#132c3b',
  rim: '#ff7f48',
  edge: '#d9541e',
  star: '#ffd25a',
  starEdge: '#cf8a1c',
  off: '#d3dde1',
  germ: '#1f8a5f',
  colony: '#45c08c',
  pale: '#cfe0e5',
};

export interface Colony {
  x: number;
  y: number;
  r: number;
}

/** Reparte `count` colonias por una placa de radio 1 en espiral de girasol: caben todas, sin tocarse. Puro. */
export function colonies(count: number): Colony[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const r = Math.min(0.13, 0.62 / Math.sqrt(Math.max(1, count)));
  return Array.from({ length: count }, (_, i) => {
    const d = count === 1 ? 0 : (0.95 - r) * Math.sqrt((i + 0.5) / count);
    return { x: d * Math.cos(i * golden), y: d * Math.sin(i * golden), r: r * (0.8 + ((i * 7) % 5) * 0.05) };
  });
}

type Pen = CanvasRenderingContext2D;
const font = (size: number, sign = true) =>
  sign ? `800 ${size}px Noso, system-ui, sans-serif` : `600 ${size}px system-ui, sans-serif`;

/** Escribe encogiendo la letra hasta que quepa: los tres idiomas no miden lo mismo. */
function write(
  g: Pen,
  text: string,
  x: number,
  y: number,
  max: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  sign = true,
): void {
  let s = size;
  g.font = font(s, sign);
  while (g.measureText(text).width > max && s > 14) g.font = font(--s, sign);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

function box(g: Pen, x: number, y: number, w: number, h: number, r: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

function disc(g: Pen, x: number, y: number, r: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function shape(g: Pen, d: string, x: number, y: number, k: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.fillStyle = color;
  g.fill(new Path2D(d), 'evenodd');
  g.restore();
}

function logo(g: Pen, x: number, y: number, k: number): void {
  for (const [dy, letters, dish] of [
    [5, '#0c2735', C.edge],
    [0, C.paper, C.rim],
  ] as const) {
    for (const d of LETTERS) shape(g, d, x, y + dy * k, k, letters);
    shape(g, DISH, x, y + dy * k, k, dish);
  }
  for (const [cx, cy, r] of [
    [123, 19.5, 3.2],
    [129.5, 23, 2.2],
    [123.8, 26, 1.8],
  ] as const)
    disc(g, x + cx * k, y + cy * k, r * k, C.germ);
}

function dish(g: Pen, x: number, y: number, r: number, count: number, value: string, label: string): void {
  disc(g, x, y + 10, r, C.edge);
  disc(g, x, y, r, C.rim);
  disc(g, x, y, r * 0.84, C.agar);
  for (const c of colonies(count)) disc(g, x + c.x * r * 0.8, y + c.y * r * 0.8, c.r * r * 0.8, C.colony);
  write(g, value, x, y + r + 72, r * 2, 84, C.ink, 'center');
  write(g, label, x, y + r + 134, r * 2 + 30, 34, C.soft, 'center');
}

/** Dibuja la tarjeta (1080 × 1350) y la devuelve en PNG. `level` es el número de la planta tal como sale en su placa. */
export async function shareCard(
  d: Debrief,
  ward: string,
  level: string,
  t: Translate,
  locale: string,
): Promise<Blob> {
  // Sobre un lienzo la letra no se cambia sola al llegar.
  await document.fonts.load(font(40)).catch(() => null);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('canvas');
  const n = (v: number) => formatNumber(locale, v);
  const r = d.result;
  const tone = WARD_SIGN[ward] ?? C.ink;

  box(g, 0, 0, W, H, 0, C.back);
  for (const [x, y, s] of [
    [90, 210, 54],
    [1010, 90, 78],
    [700, 60, 22],
    [560, 170, 14],
    [40, 1290, 70],
    [1040, 1300, 40],
  ] as const)
    disc(g, x, y, s, '#ffffff12');
  logo(g, 60, 52, 2.6);

  // La tarjeta, coronada por las líneas guía.
  g.save();
  g.beginPath();
  g.roundRect(50, 210, W - 100, 1050, 36);
  g.clip();
  box(g, 50, 210, W - 100, 1050, 0, C.paper);
  GUIDE.forEach((c, i) => box(g, 50, 210 + i * 8, W - 100, 8, 0, c));
  g.restore();

  box(g, 100, 290, 150, 150, 32, tone);
  write(g, level, 175, 371, 120, 118, C.paper, 'center');
  write(g, t(`ui.floors.names.${ward}`), 282, 336, 680, 76, C.ink);
  const day = Math.floor(r.outcome.tick / 24);
  write(g, t(`ui.debrief.outcome.${r.outcome.reason}`, { day }), 282, 406, 680, 34, C.soft, 'left', false);

  for (let i = 0; i < 3; i++) {
    const on = i < r.stars;
    shape(g, STAR, 92 + i * 140, 478 + 10, 4.1, on ? C.starEdge : '#b3c3c8');
    shape(g, STAR, 92 + i * 140, 478, 4.1, on ? C.star : C.off);
  }
  write(g, t('ui.end.score', { score: n(r.score) }), 980, 548, 450, 56, C.ink, 'right');

  box(g, 100, 640, W - 200, 3, 1.5, C.pale);
  const mine = r.player.acquired;
  const none = r.counterfactual.acquired;
  dish(g, 310, 850, 170, mine, n(mine), t('ui.debrief.series.you'));
  dish(g, 770, 850, 170, none, n(none), t('ui.debrief.series.none'));
  write(g, t('ui.debrief.share.dishes'), W / 2, 1210, W - 220, 30, C.soft, 'center', false);
  write(g, t('ui.debrief.share.note'), W / 2, 1306, W - 120, 26, C.pale, 'center', false);

  return new Promise((done, fail) =>
    canvas.toBlob((b) => (b ? done(b) : fail(new Error('png'))), 'image/png'),
  );
}
