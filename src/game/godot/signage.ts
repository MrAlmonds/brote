// Rótulos, carteles y pizarra del recorrido a pie. Se dibujan aquí, con el idioma del jugador, y Godot los cuelga en
// las paredes: así no hay textos en el proyecto de Godot ni imágenes que mantener. Todo sale de lo conocido.

import { t } from '../../app/i18n';
import type { ParsedMap, SimView } from '../../engine';
import { bedVisual } from '../logic/bedState';
import { areaKey, floorKey } from '../logic/floors';
import { STATUS_GLYPHS } from '../logic/statusGlyphs';
import { WARD_SIGN } from '../logic/wardSigns';
import { hospital } from '../../scenarios/hospital';

type Pen = CanvasRenderingContext2D;

interface Sign {
  key: string;
  /** Tamaño en píxeles y, en metros, el ancho con el que se cuelga. */
  w: number;
  h: number;
  metres: number;
  back: string;
  draw: (g: Pen, w: number, h: number) => void;
}

export interface SignSheet {
  image: string;
  /** Posición en la lámina (x, y, ancho, alto) y tamaño en metros (ancho, alto). */
  map: Record<string, [number, number, number, number, number, number]>;
}

const INK = '#284052';
const JADE = '#117983';
const PEA = '#94d4ca';
const MILK = '#f7f5ee';
const ORANGE = '#ff7f48';
const UNIT_TONE = WARD_SIGN;

/** La letra de los rótulos de la interfaz (tools/fuente.py). Hay que cargarla antes de dibujar: `signFontReady`. */
const FONT = "Noso, 'Segoe UI', system-ui, Roboto, sans-serif";
export const signFontReady = (): Promise<unknown> => document.fonts.load('800 40px Noso').catch(() => null);
const font = (size: number, weight = 800) => `${weight} ${size}px ${FONT}`;

/** Escribe encogiendo la letra hasta que quepa. */
function write(
  g: Pen,
  text: string,
  x: number,
  y: number,
  max: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  weight = 800,
): void {
  let s = size;
  g.font = font(s, weight);
  while (g.measureText(text).width > max && s > 7) g.font = font(--s, weight);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

/** Texto en varias líneas; devuelve dónde acaba. */
function wrap(
  g: Pen,
  text: string,
  x: number,
  y: number,
  max: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  weight = 700,
): number {
  g.font = font(size, weight);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  let line = '';
  let at = y;
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > max) {
      g.fillText(line, x, at);
      at += size * 1.22;
      line = word;
    } else line = next;
  }
  g.fillText(line, x, at);
  return at + size * 1.22;
}

function round(g: Pen, x: number, y: number, w: number, h: number, r: number, color: string): void {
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

function stroke(g: Pen, d: string, x: number, y: number, scale: number, width: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(d));
  g.restore();
}

function solid(g: Pen, d: string, x: number, y: number, scale: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.fillStyle = color;
  g.fill(new Path2D(d));
  g.restore();
}

const GOWN = 'M8 3.5L3 7.5l2.4 3.6L7.6 9.8V21h8.8V9.8l2.2 1.3L21 7.5l-5-4c-1.2 2.6-6.8 2.6-8 0z';
const GLOVE =
  'M7 21v-5L4.6 11.6a1.3 1.3 0 0 1 2.2-1.3L8 12V5.4a1.2 1.2 0 0 1 2.4 0V10V4a1.2 1.2 0 0 1 2.4 0v6V4.8a1.2 1.2 0 0 1 2.4 0V11 7.6a1.1 1.1 0 0 1 2.2 0V15c0 2-.9 3-1.4 4v2z';
const DROP = 'M12 3s6.4 7 6.4 11.6a6.4 6.4 0 0 1-12.8 0C5.6 10 12 3 12 3z';
const ARROW = 'M12 20V5M5.5 11.5L12 5l6.5 6.5';
const RUNNER = 'M9.5 21l3-5-2.6-3.4 2-5.1 3.6 1.8 2.6-.7M11.9 7.5L8.4 8.7 7 12M12.5 16l3.2 1.4.8 3.6';

/** Bacilo de tebeo: una cápsula con cara de pocos amigos. */
function bug(g: Pen, x: number, y: number, s: number, body: string, dark: string): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate(-0.16);
  g.strokeStyle = dark;
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    const a = -28 + k * 14;
    g.beginPath();
    g.moveTo(a, 20);
    g.quadraticCurveTo(a - 6, 30, a + 2, 36);
    g.moveTo(a, -20);
    g.quadraticCurveTo(a + 7, -29, a - 1, -36);
    g.stroke();
  }
  round(g, -46, -23, 92, 46, 23, dark);
  round(g, -43, -23, 86, 41, 20, body);
  g.globalAlpha = 0.35;
  round(g, -32, -18, 58, 9, 4.5, '#ffffff');
  g.globalAlpha = 1;
  for (const e of [-1, 1]) {
    disc(g, e * 13, -1, 8, '#ffffff');
    disc(g, e * 13 + 2, 1, 4, '#2e2b45');
  }
  g.strokeStyle = '#2e2b45';
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(-23, -13);
  g.lineTo(-7, -7);
  g.moveTo(23, -13);
  g.lineTo(7, -7);
  g.moveTo(-7, 13);
  g.quadraticCurveTo(0, 8, 8, 13);
  g.stroke();
  g.restore();
}

function poster(key: string, back: string, draw: Sign['draw']): Sign {
  return { key, w: 236, h: 332, metres: 0.86, back, draw };
}

function posters(unit: string, pathogen: string): Sign[] {
  const p = (k: string) => t(`ui.signs.${k}`);
  return [
    poster('hands', MILK, (g, w) => {
      round(g, 0, 0, w, 66, 0, JADE);
      write(g, p('moments.title'), w / 2, 26, w - 24, 31, '#ffffff', 'center');
      write(g, p('moments.sub'), w / 2, 50, w - 24, 14, '#d7f2ee', 'center', 700);
      // La cama y, alrededor, los cinco momentos.
      round(g, 66, 118, 112, 26, 6, '#7fbfc0');
      round(g, 60, 140, 124, 9, 4, INK);
      round(g, 58, 100, 9, 58, 4, INK);
      round(g, 178, 122, 7, 36, 3, INK);
      round(g, 70, 108, 26, 14, 5, '#ffffff');
      disc(g, 88, 103, 12, '#e5a97e');
      round(g, 104, 110, 66, 14, 6, PEA);
      const at = [
        [36, 118],
        [92, 82],
        [146, 88],
        [203, 118],
        [122, 164],
      ] as const;
      at.forEach(([x, y], k) => {
        disc(g, x, y, 13, ORANGE);
        write(g, String(k + 1), x, y + 1, 20, 17, '#ffffff', 'center');
      });
      for (let k = 0; k < 5; k++) {
        const y = 197 + k * 27;
        disc(g, 22, y, 9.5, ORANGE);
        write(g, String(k + 1), 22, y + 0.5, 16, 12.5, '#ffffff', 'center');
        write(g, p(`moments.${k + 1}`), 38, y, w - 48, 14, INK, 'left', 700);
      }
    }),
    poster('contact', '#ffd565', (g, w, h) => {
      round(g, 0, 0, w, 84, 0, INK);
      wrap(g, p('contact.title'), w / 2, 27, w - 24, 25, '#ffd565', 'center', 800);
      const row = [
        ['gown', GOWN],
        ['gloves', GLOVE],
        ['hands', DROP],
      ] as const;
      row.forEach(([k, d], i) => {
        const x = 42 + i * 76;
        round(g, x - 33, 108, 66, 104, 12, '#fff3c9');
        solid(g, d, x - 25, 118, 2.1, [JADE, '#5755bc', '#2f8fc6'][i]!);
        write(g, p(`contact.${k}`), x, 194, 60, 15, INK, 'center');
      });
      round(g, 14, 232, w - 28, 74, 14, INK);
      wrap(g, p('contact.foot'), w / 2, h - 74, w - 50, 21, '#ffffff', 'center', 800);
    }),
    poster('line', '#e0e7fb', (g, w) => {
      // Gotero, tubo y brazo.
      round(g, 88, 26, 60, 78, 14, '#ffffff');
      round(g, 94, 58, 48, 40, 10, '#8fd0e8');
      round(g, 108, 14, 20, 14, 5, INK);
      g.strokeStyle = '#6aa9c9';
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(118, 104);
      g.bezierCurveTo(118, 142, 190, 116, 176, 150);
      g.stroke();
      round(g, 40, 146, 156, 30, 15, '#e5a97e');
      disc(g, 48, 161, 19, '#e5a97e');
      round(g, 152, 143, 26, 36, 6, '#ffffff');
      disc(g, 176, 152, 6, ORANGE);
      const end = wrap(g, p('line.title'), w / 2, 210, w - 26, 24, '#3c3a8c', 'center', 800);
      wrap(g, p('line.text'), w / 2, end + 8, w - 30, 15.5, INK, 'center', 700);
    }),
    poster('wanted', '#efdcb2', (g, w, h) => {
      g.strokeStyle = '#8a5a34';
      g.lineWidth = 3;
      g.strokeRect(10, 10, w - 20, h - 20);
      write(g, p('wanted.title').toUpperCase(), w / 2, 40, w - 40, 36, '#6d3f1f', 'center', 900);
      round(g, 26, 66, w - 52, 122, 6, '#d9c08c');
      const tone =
        { 'uci-kpc': 0, 'medicina-sarm': 1, 'geriatria-cdiff': 2, 'onco-aspergillus': 2 }[unit] ?? 1;
      bug(
        g,
        w / 2,
        126,
        1.5,
        ['#b58ae0', '#ffb84d', '#8fcf6a'][tone]!,
        ['#6b45a0', '#b86a12', '#3f7f36'][tone]!,
      );
      write(g, pathogen, w / 2, 210, w - 40, 27, '#6d3f1f', 'center', 900);
      const end = wrap(g, p(`wanted.last.${unit}`), w / 2, 236, w - 46, 14, '#6d3f1f', 'center', 700);
      wrap(g, p('wanted.reward'), w / 2, Math.max(end + 6, h - 46), w - 46, 15.5, '#a03d1c', 'center', 800);
    }),
    poster('fever', '#ffe3dc', (g, w) => {
      disc(g, w / 2, 92, 58, '#ffc3b3');
      // Termómetro con cara de pena.
      round(g, 100, 34, 36, 92, 18, '#ffffff');
      disc(g, 118, 132, 26, '#ffffff');
      disc(g, 118, 132, 19, '#e8503a');
      round(g, 111, 60, 14, 66, 7, '#e8503a');
      for (let k = 0; k < 4; k++) round(g, 128, 50 + k * 14, 14, 4, 2, INK);
      disc(g, 111, 130, 3, '#ffffff');
      disc(g, 125, 130, 3, '#ffffff');
      const end = wrap(g, p('fever.title'), w / 2, 198, w - 26, 27, '#b4302c', 'center', 800);
      wrap(g, p('fever.text'), w / 2, end + 6, w - 32, 17, INK, 'center', 700);
    }),
  ];
}

/** Cuadros de la casa: mar, montaña y bosque, en capas planas. */
function paintings(): Sign[] {
  const art = (key: string, back: string, draw: Sign['draw']): Sign => ({
    key,
    w: 288,
    h: 184,
    metres: 1.34,
    back,
    draw,
  });
  const wave = (g: Pen, y: number, lift: number, step: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, y);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x / step + y) * lift);
    g.lineTo(w, h);
    g.fill();
  };
  const ridge = (g: Pen, points: number[], h: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    for (let k = 0; k < points.length; k += 2) g.lineTo(points[k]!, points[k + 1]!);
    g.lineTo(288, h);
    g.fill();
  };
  return [
    art('sea', '#ffd9a8', (g, w, h) => {
      disc(g, 206, 62, 30, '#ff9a5c');
      wave(g, 92, 3, 26, w, h, '#4fb0b8');
      wave(g, 116, 5, 22, w, h, '#2f8f9c');
      wave(g, 144, 6, 18, w, h, JADE);
      solid(g, 'M0 0l0 -34 22 34z', 78, 98, 1, '#ffffff');
      round(g, 62, 98, 44, 9, 4, '#c9604a');
    }),
    art('peaks', '#cfe6ee', (g, _w, h) => {
      disc(g, 60, 46, 18, '#ffffff');
      ridge(g, [0, 104, 58, 58, 104, 96, 168, 34, 232, 92, 288, 60], h, '#8fa9c4');
      ridge(g, [0, 134, 74, 86, 128, 126, 206, 74, 288, 128], h, '#5b7f9e');
      ridge(g, [0, 160, 96, 126, 180, 156, 288, 134], h, '#3b6b64');
      solid(g, 'M0 0l-15 18 9-3 6 8 7-8 8 4z', 168, 34, 1, '#ffffff');
    }),
    art('woods', '#f7e6b8', (g, w, h) => {
      ridge(g, [0, 128, 90, 110, 200, 126, 288, 108], h, '#a9cf8c');
      for (let k = 0; k < 9; k++) {
        const x = 18 + k * 32;
        const y = 128 + (k % 3) * 12;
        const s = 0.9 + (k % 2) * 0.35;
        round(g, x - 3, y, 6, 26, 2, '#8a5a34');
        solid(
          g,
          'M0-58l20 34h-9l16 28h-54l16-28h-9z',
          x,
          y + 6,
          s,
          ['#2f8f6a', '#1f7a63', '#5aa86a', '#e58a3c'][k % 4]!,
        );
      }
      round(g, 0, h - 16, w, 16, 0, '#6fae6a');
    }),
    art('lemons', '#dfeee9', (g, w, h) => {
      round(g, 0, 126, w, h - 126, 0, '#5e9aa0');
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(150, 138, 96, 20, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c3dcd9';
      g.beginPath();
      g.ellipse(150, 136, 74, 13, 0, 0, Math.PI * 2);
      g.fill();
      for (const [x, y, turn, c] of [
        [112, 112, -0.3, '#f2b632'],
        [186, 114, 0.35, '#f2b632'],
        [148, 98, 0.05, '#ffcf4d'],
      ] as const) {
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(0, 0, 33, 25, 0, 0, Math.PI * 2);
        g.ellipse(33, 0, 8, 7, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.45;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(-8, -11, 13, 5, -0.2, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      solid(g, 'M0 0c10-26 34-32 52-26c-6 20-28 32-52 26z', 152, 78, 1, '#3f8a5a');
      solid(g, 'M0 0c-6-22-24-32-42-30c2 20 20 34 42 30z', 148, 78, 1, '#5aa86a');
    }),
    art('balloons', '#ffe7cf', (g, _w, h) => {
      ridge(g, [0, 150, 80, 132, 170, 152, 288, 128], h, '#7fb8a4');
      ridge(g, [0, 172, 110, 154, 220, 170, 288, 156], h, '#3f8a83');
      const balloon = (x: number, y: number, k: number, a: string, b: string) => {
        solid(
          g,
          'M0-34c22 0 32 16 32 31c0 18-20 30-24 40h-16c-4-10-24-22-24-40c0-15 10-31 32-31z',
          x,
          y,
          k,
          a,
        );
        solid(g, 'M0-34c10 0 13 16 13 31c0 18-8 30-9 40h-8c-1-10-9-22-9-40c0-15 3-31 13-31z', x, y, k, b);
        round(g, x - 7 * k, y + 45 * k, 14 * k, 11 * k, 2, '#8a5a34');
      };
      balloon(84, 66, 1.05, '#e0614c', '#ffd565');
      balloon(196, 50, 0.72, '#2f8f9c', '#bfe6e0');
      balloon(244, 98, 0.45, '#8a6cc4', '#ffc3b3');
    }),
    art('rooftop', '#2d3f63', (g, w, h) => {
      disc(g, 218, 48, 26, '#ffe9b0');
      disc(g, 208, 42, 24, '#2d3f63');
      for (let k = 0; k < 16; k++)
        disc(g, (k * 61.7) % w, 10 + ((k * 37.1) % 80), 1.4 + (k % 3) * 0.6, '#ffffff');
      for (let k = 0; k < 7; k++) {
        const tall = 46 + ((k * 29) % 40);
        round(g, k * 44 - 6, h - tall - 20, 42, tall + 20, 0, ['#3f5a86', '#4c6b9a', '#384f78'][k % 3]!);
        for (let n = 0; n < 4; n++)
          round(
            g,
            k * 44 + 3 + (n % 2) * 15,
            h - tall - 8 + Math.floor(n / 2) * 20,
            8,
            11,
            1,
            (k + n) % 3 ? '#ffd565' : '#2d3f63',
          );
      }
      ridge(g, [0, 168, 96, 136, 192, 168, 288, 160], h, '#c9604a');
      // Un gato sentado en el tejado.
      solid(g, 'M-13 0c-3-20 2-30 6-36l-2-13 8 6h7l8-6-2 14c5 8 6 20 3 35z', 98, 140, 1, '#1d2740');
      stroke(g, 'M14 0c16 0 18-10 12-18', 98, 138, 1, 5, '#1d2740');
    }),
    art('shapes', '#f3ead8', (g) => {
      disc(g, 92, 92, 56, '#e9a03f');
      round(g, 120, 34, 74, 118, 37, '#2f8f9c');
      g.globalAlpha = 0.85;
      disc(g, 206, 118, 42, '#c9604a');
      g.globalAlpha = 1;
      round(g, 36, 134, 118, 16, 8, INK);
      for (let k = 0; k < 5; k++) round(g, 216 + k * 10, 26, 4, 44, 2, INK);
      disc(g, 157, 70, 14, '#f3ead8');
    }),
    art('lighthouse', '#bfe3ea', (g, w, h) => {
      disc(g, 70, 44, 17, '#fff3c9');
      wave(g, 122, 3, 24, w, h, '#4fa3bd');
      wave(g, 146, 5, 19, w, h, '#2f7f9c');
      ridge(g, [0, 184, 150, 184, 184, 128, 236, 118, 288, 140], h, '#6d8f5a');
      solid(g, 'M-17 0l5-84h24l5 84z', 222, 122, 1, '#ffffff');
      solid(g, 'M-15.6-22l1.3-20h28.6l1.3 20zM-13.4-58l1.2-18h24.4l1.2 18z', 222, 122, 1, '#d9534a');
      round(g, 210, 22, 24, 17, 2, '#ffd565');
      solid(g, 'M-16 0l16-15 16 15z', 222, 23, 1, INK);
      solid(g, 'M0 0l-104-16v34z', 210, 30, 1, 'rgba(255,240,180,0.55)');
      solid(g, 'M0 0l0-26 18 26z', 74, 128, 1, '#ffffff');
      round(g, 62, 128, 34, 7, 3, '#c9604a');
    }),
  ];
}

function noticeBoard(): Sign {
  const p = (k: string) => t(`ui.signs.board.${k}`);
  return {
    key: 'notices',
    w: 452,
    h: 268,
    metres: 1.9,
    back: '#c99a62',
    draw: (g, w, h) => {
      for (let k = 0; k < 260; k++) {
        g.fillStyle = k % 2 ? 'rgba(120,76,36,0.22)' : 'rgba(255,226,180,0.25)';
        g.fillRect((k * 97.3) % w, (k * 53.7) % h, 3, 2);
      }
      const note = (x: number, y: number, nw: number, nh: number, turn: number, paper: string) => {
        g.save();
        g.translate(x + nw / 2, y + nh / 2);
        g.rotate(turn);
        g.translate(-nw / 2, -nh / 2);
        round(g, 3, 5, nw, nh, 3, 'rgba(60,36,16,0.35)');
        round(g, 0, 0, nw, nh, 3, paper);
      };
      const pin = (x: number, color: string) => {
        disc(g, x, 7, 6, 'rgba(40,24,10,0.35)');
        disc(g, x, 5, 5.5, color);
        g.restore();
      };
      note(20, 24, 168, 122, -0.03, '#ffffff');
      write(g, p('shifts'), 12, 24, 140, 18, INK);
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 7; c++)
          round(g, 12 + c * 21, 42 + r * 18, 18, 14, 3, ['#9fd6cf', '#ffd565', '#c9c5e0'][(r * 2 + c) % 3]!);
      pin(84, '#c9413d');
      note(208, 20, 104, 104, 0.05, '#ffe98a');
      wrap(g, p('mug'), 52, 30, 88, 14.5, INK, 'center', 700);
      pin(52, '#5070c6');
      note(332, 26, 102, 128, -0.05, '#ffd2c4');
      wrap(g, p('menu'), 51, 26, 92, 13.5, INK, 'center', 700);
      disc(g, 51, 106, 16, '#ffffff');
      disc(g, 51, 106, 10, '#f5b941');
      pin(51, '#1f8a5f');
      note(34, 164, 128, 84, 0.04, '#c9efe6');
      wrap(g, p('course'), 64, 25, 116, 13.5, INK, 'center', 700);
      pin(64, '#ff7f48');
      note(192, 146, 118, 100, -0.02, '#ffffff');
      round(g, 8, 14, 102, 62, 3, '#8fd0d6');
      for (let k = 0; k < 4; k++) {
        disc(g, 24 + k * 23, 48, 9, ['#8a5a3c', '#f0c39c', '#c98a5c', '#e5a97e'][k]!);
        round(g, 14 + k * 23, 57, 20, 19, 7, [JADE, '#8a5cc0', '#ffffff', JADE][k]!);
      }
      write(g, p('photo'), 59, 87, 100, 13, INK, 'center', 700);
      pin(59, '#c9413d');
      note(330, 172, 100, 76, 0.03, '#e0ddf0');
      wrap(g, p('plant'), 50, 26, 84, 14, INK, 'center', 700);
      pin(50, '#f5b941');
    },
  };
}

/** Dibujos y notas de pacientes y familias. */
function thanksBoard(): Sign {
  const p = (k: string) => t(`ui.signs.thanks.${k}`);
  return {
    key: 'thanks',
    w: 452,
    h: 268,
    metres: 1.9,
    back: '#e6f1ee',
    draw: (g, w) => {
      const card = (
        x: number,
        y: number,
        cw: number,
        ch: number,
        turn: number,
        paper: string,
        draw: () => void,
      ) => {
        g.save();
        g.translate(x + cw / 2, y + ch / 2);
        g.rotate(turn);
        g.translate(-cw / 2, -ch / 2);
        round(g, 3, 4, cw, ch, 4, 'rgba(40,64,82,0.22)');
        round(g, 0, 0, cw, ch, 4, paper);
        draw();
        round(g, cw / 2 - 15, -6, 30, 12, 1, 'rgba(255,213,101,0.85)');
        g.restore();
      };
      write(g, p('title'), w / 2, 27, w - 40, 34, JADE, 'center', 900);
      card(18, 56, 128, 92, -0.04, '#ffffff', () => {
        // Casa, sol y familia, de mano infantil.
        disc(g, 106, 20, 11, '#ffc83d');
        round(g, 16, 44, 40, 34, 2, '#ff9a5c');
        solid(g, 'M0 0l26-22 26 22z', 10, 46, 1, '#d9534a');
        round(g, 31, 58, 11, 20, 1, '#8a5a34');
        for (let k = 0; k < 3; k++) {
          disc(g, 72 + k * 17, 54 + (k % 2) * 7, 6, ['#f0c39c', '#8a5a3c', '#e5a97e'][k]!);
          stroke(
            g,
            'M0 0v14M-6 5h12M0 14l-4 8M0 14l4 8',
            72 + k * 17,
            60 + (k % 2) * 7,
            0.8,
            2.6,
            ['#5070c6', '#1f8a5f', '#c9413d'][k]!,
          );
        }
      });
      card(162, 52, 132, 86, 0.03, '#ffe98a', () => {
        wrap(g, p('a'), 66, 28, 116, 15.5, INK, 'center', 700);
      });
      card(308, 58, 126, 92, -0.03, '#ffffff', () => {
        solid(
          g,
          'M0 14c-24-18-34-30-26-42c7-9 20-7 26 4c6-11 19-13 26-4c8 12-2 24-26 42z',
          63,
          56,
          1.15,
          '#ef6a6a',
        );
      });
      card(18, 160, 148, 94, 0.035, '#c9efe6', () => {
        wrap(g, p('b'), 74, 24, 134, 14, INK, 'center', 700);
      });
      card(182, 158, 104, 94, -0.05, '#ffffff', () => {
        // Un superhéroe con bata.
        solid(g, 'M0 0l-24 44h48z', 52, 34, 1, '#d9534a');
        round(g, 40, 38, 24, 34, 6, '#4fb9b3');
        disc(g, 52, 28, 13, '#c98a5c');
        round(g, 40, 22, 24, 7, 3, INK);
        round(g, 42, 70, 8, 13, 3, INK);
        round(g, 54, 70, 8, 13, 3, INK);
      });
      card(304, 170, 130, 80, 0.03, '#ffd2c4', () => {
        wrap(g, p('c'), 65, 25, 112, 15, INK, 'center', 700);
      });
    },
  };
}

/** Hoja plastificada de cada habitación, para pacientes y visitas. */
function roomSheet(): Sign {
  const p = (k: string) => t(`ui.signs.today.${k}`);
  return {
    key: 'today',
    w: 300,
    h: 220,
    metres: 1,
    back: '#fbfcfd',
    draw: (g, w) => {
      round(g, 0, 0, w, 48, 0, JADE);
      write(g, p('title'), w / 2, 25, w - 30, 25, '#ffffff', 'center');
      const row = (y: number, color: string, glyph: string, text: string) => {
        disc(g, 34, y, 20, color);
        solid(g, glyph, 34 - 14.4, y - 14.4, 1.2, '#ffffff');
        const max = w - 78;
        g.font = font(17, 700);
        const long = g.measureText(text).width > max;
        wrap(g, text, 64, long ? y - 9 : y + 1, max, 17, INK, 'left', 700);
      };
      row(
        80,
        '#d9534a',
        'M12 3a6 6 0 0 0-6 6v5l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19h4a2 2 0 0 1-4 0z',
        p('bell'),
      );
      row(132, '#2f8fc6', DROP, p('visits'));
      row(184, '#5755bc', GLOVE, p('ask'));
    },
  };
}

/** Lo que dan en la tele: el tiempo. */
function television(): Sign {
  return {
    key: 'tv',
    w: 280,
    h: 160,
    metres: 1.18,
    back: '#3f7fc4',
    draw: (g, w, h) => {
      round(g, 0, 0, w, h, 0, '#5b9bd8');
      solid(g, 'M0 0l40-22 52 6 30 28-14 40-44 26-58-10-22-34z', 56, 56, 1.15, '#8fcf8a');
      disc(g, 88, 62, 13, '#ffd23f');
      for (const [x, y] of [
        [148, 88],
        [116, 110],
      ] as const) {
        disc(g, x - 12, y, 9, '#ffffff');
        disc(g, x, y - 6, 12, '#ffffff');
        disc(g, x + 13, y, 9, '#ffffff');
        round(g, x - 14, y, 29, 9, 4, '#ffffff');
      }
      // La presentadora.
      round(g, 212, 78, 52, 90, 18, '#c9413d');
      disc(g, 238, 56, 23, '#5a3a2a');
      disc(g, 238, 60, 18, '#e5a97e');
      stroke(g, 'M0 0l-26-14', 216, 100, 1, 9, '#c9413d');
      round(g, 0, h - 22, w, 22, 0, INK);
      for (let k = 0; k < 5; k++) round(g, 14 + k * 54, h - 14, 34, 6, 3, k % 2 ? '#ffd565' : '#8fd0e8');
    },
  };
}

/** Número de cada cama, sobre el cabecero. */
function bedPlates(unit: string, rooms: ParsedMap['rooms']): Sign[] {
  const tone = UNIT_TONE[unit] ?? JADE;
  return rooms
    .flatMap((r) => r.bedIds)
    .map((id) => ({
      key: `bed:${id}`,
      w: 124,
      h: 56,
      metres: 0.52,
      back: '#ffffff',
      draw: (g: Pen, w: number, h: number) => {
        round(g, 0, 0, 12, h, 0, tone);
        write(g, id, w / 2 + 6, h / 2 + 2, w - 26, 38, INK, 'center', 900);
      },
    }));
}

function clockFace(): Sign {
  return {
    key: 'clock',
    w: 132,
    h: 132,
    metres: 0.56,
    back: '',
    draw: (g) => {
      disc(g, 66, 66, 65, INK);
      disc(g, 66, 66, 57, '#ffffff');
      for (let k = 0; k < 60; k++) {
        g.save();
        g.translate(66, 66);
        g.rotate((k * Math.PI) / 30);
        if (k % 5 === 0) round(g, -2, -53, 4, 11, 1.5, INK);
        else round(g, -0.7, -53, 1.4, 5, 0.7, '#8fa0a8');
        g.restore();
      }
    },
  };
}

/** Letrero de salida (figura propia). */
function wayOut(): Sign {
  return {
    key: 'exit',
    w: 200,
    h: 84,
    metres: 0.8,
    back: '#1f8a5f',
    draw: (g) => {
      disc(g, 54, 16, 8, '#ffffff');
      stroke(g, RUNNER, 14, 2, 3.3, 2.6, '#ffffff');
      round(g, 92, 10, 32, 64, 3, '#ffffff');
      round(g, 98, 16, 20, 58, 0, '#1f8a5f');
      g.save();
      g.translate(196, 6);
      g.rotate(Math.PI / 2);
      stroke(g, ARROW, 0, 0, 2.9, 3, '#ffffff');
      g.restore();
    },
  };
}

function extinguisher(): Sign {
  return {
    key: 'fire',
    w: 80,
    h: 80,
    metres: 0.3,
    back: '#c9413d',
    draw: (g) => {
      round(g, 27, 28, 24, 42, 8, '#ffffff');
      round(g, 33, 16, 12, 12, 3, '#ffffff');
      stroke(g, 'M4 6l10-3M14 3c6 0 8 3 8 9', 26, 8, 1.7, 2.4, '#ffffff');
      round(g, 31, 42, 16, 12, 2, '#c9413d');
    },
  };
}

/** Número de habitación, camas y qué es. */
function roomPlates(unit: string, rooms: ParsedMap['rooms']): { signs: Sign[]; ward: string[] } {
  const tone = UNIT_TONE[unit] ?? JADE;
  const signs: Sign[] = [];
  const ward: string[] = [];
  let n = 0;
  let theatres = 0;
  let stores = 0;
  for (const r of rooms) {
    if (r.kind === 'corridor') continue;
    let number = '';
    let title = '';
    let sub = '';
    if (r.kind === 'operating') {
      number = `Q${++theatres}`;
      title = t('ui.signs.or');
      sub = t('ui.signs.restricted');
    } else if (unit === 'uci-kpc' && r.kind === 'bay') {
      number = 'A';
      title = t('ui.signs.bay');
      sub = `${r.bedIds[0]} – ${r.bedIds.at(-1)}`;
    } else if (r.bedIds.length) {
      number = String(++n);
      ward.push(r.id);
      title = t(unit === 'uci-kpc' ? 'ui.signs.box' : 'ui.signs.room');
      sub = r.bedIds.length > 2 ? `${r.bedIds[0]} – ${r.bedIds.at(-1)}` : r.bedIds.join(' · ');
    } else {
      stores++;
      title = t('ui.signs.store');
      sub = stores > 1 ? String(stores) : t('ui.signs.staffOnly');
    }
    signs.push({
      key: `room:${r.id}`,
      w: 188,
      h: 92,
      metres: 0.68,
      back: INK,
      draw: (g, w, h) => {
        round(g, 0, 0, h - 6, h, 0, tone);
        round(g, h - 6, 0, 4, h, 0, PEA);
        if (number)
          write(
            g,
            number,
            (h - 6) / 2,
            h / 2 + 3,
            h - 22,
            number.length > 1 ? 46 : 62,
            '#ffffff',
            'center',
            900,
          );
        else {
          round(g, 18, 26, 50, 42, 5, '#ffffff');
          round(g, 18, 40, 50, 4, 0, tone);
          round(g, 38, 26, 10, 22, 0, tone);
        }
        write(g, title, h + 8, 30, w - h - 16, 19, PEA, 'left', 700);
        write(g, sub, h + 8, 60, w - h - 16, 27, '#ffffff');
      },
    });
  }
  return { signs, ward };
}

/** Rótulo grande del vestíbulo: en qué planta se está. */
function floorSign(unit: string, level: string, area?: string): Sign {
  return {
    key: 'level',
    w: 460,
    h: 212,
    metres: 2.5,
    back: UNIT_TONE[unit] ?? JADE,
    draw: (g, w, h) => {
      round(g, 0, h - 14, w, 14, 0, PEA);
      write(g, level, 88, h / 2 - 2, 130, 170, '#ffffff', 'center', 900);
      round(g, 172, 38, 4, h - 90, 2, PEA);
      // Las zonas comunes dicen qué son; las plantas, además, que ahí está el control.
      const name = area ?? t(`ui.floors.names.${unit}`);
      // Primero se mide fuera de la lámina, para centrar el bloque tenga las líneas que tenga.
      const tall = wrap(g, name, -9999, 0, w - 210, 44, '#ffffff', 'left', 800);
      const top = (h - 14 - tall - 24) / 2 + 26;
      const end = wrap(g, name, 194, top, w - 210, 44, '#ffffff', 'left', 800);
      if (!area) write(g, t('ui.signs.desk'), 194, end - 10, w - 210, 22, '#e6f5f2', 'left', 700);
    },
  };
}

/** Lo que va pintado en el suelo del pasillo, para leerlo desde arriba: el número de la planta y su nombre. */
function floorPaint(unit: string, level: string, area?: string): Sign {
  const tone = UNIT_TONE[unit] ?? JADE;
  return {
    key: 'ground',
    w: 460,
    h: 150,
    metres: 7.2,
    back: '',
    draw: (g, w, h) => {
      round(g, 0, 0, h, h, 26, tone);
      write(g, level, h / 2, h / 2 + 5, h - 30, 128, '#ffffff', 'center', 900);
      // En una línea si es una palabra; si son más, una debajo de otra.
      const words = (area ?? t(`ui.floors.names.${unit}`)).split(' ');
      const size = words.length > 1 ? 62 : 78;
      const step = Math.min(size * 1.05, h / words.length);
      words.forEach((word, i) => {
        const y = h / 2 + 4 + (i - (words.length - 1) / 2) * step;
        write(g, word, h + 22, y, w - h - 26, size, tone, 'left', 900);
      });
    },
  };
}

/** Directorio junto a los ascensores: todas las plantas, con su número y su color, y en cuál se está. */
function directory(level: string): Sign {
  const floors = [...hospital.floors].sort((a, b) => b.level - a.level);
  const row = 46;
  return {
    key: 'directory',
    w: 330,
    h: 16 + floors.length * row,
    metres: 1.7,
    back: '#ffffff',
    draw: (g, w) => {
      floors.forEach((f, i) => {
        const y = 8 + i * row;
        const key = floorKey(f.level);
        const tone = (f.unitId && UNIT_TONE[f.unitId]) || '#5a7381';
        const here = key === level;
        if (here) round(g, 0, y, w, row, 0, tone);
        round(g, 10, y + 5, 36, 36, 7, here ? '#ffffff' : tone);
        write(g, key, 28, y + 24, 30, 30, here ? tone : '#ffffff', 'center', 900);
        const name = f.unitId ? t(`ui.floors.names.${f.unitId}`) : t(`ui.floors.areas.${areaKey(f.level)}`);
        write(g, name, 58, y + 24, w - 68, 26, here ? '#ffffff' : INK);
      });
    },
  };
}

/** Letreros colgados del techo: lo que hay siguiendo recto por cada lado. */
function overhead(unit: string, count: number): Sign[] {
  const hang = (key: string, main: string, second: string): Sign => ({
    key,
    w: 500,
    h: 76,
    metres: 2.9,
    back: JADE,
    draw: (g, w, h) => {
      disc(g, 42, h / 2, 27, '#ffffff');
      stroke(g, ARROW, 42 - 12 * 1.75, h / 2 - 12.5 * 1.75, 1.75, 3.4, JADE);
      g.font = font(33);
      const second_w = second ? 190 : 0;
      write(g, main, 86, h / 2 + 1, w - 100 - second_w, 33, '#ffffff');
      if (second) {
        round(g, w - second_w - 6, 14, 3, h - 28, 1.5, PEA);
        write(g, second, w - second_w + 10, h / 2 + 1, second_w - 24, 22, '#d7f2ee', 'left', 700);
      }
    },
  });
  const rooms = t(unit === 'uci-kpc' ? 'ui.signs.boxes' : 'ui.signs.rooms', { from: 1, to: count });
  return [
    hang('hang:lifts', t('ui.signs.lifts'), t('ui.signs.exit')),
    hang('hang:desk', t('ui.signs.desk'), rooms),
  ];
}

const GAP = 8;
const WIDTH = 1024;

/** Coloca los rótulos en una sola lámina, por estantes de alto decreciente. */
function pack(signs: Sign[]): SignSheet {
  const map: SignSheet['map'] = {};
  const list = [...signs].sort((a, b) => b.h - a.h);
  const placed: [Sign, number, number][] = [];
  let x = GAP;
  let y = GAP;
  let shelf = 0;
  for (const s of list) {
    if (x + s.w + GAP > WIDTH) {
      x = GAP;
      y += shelf + GAP * 2;
      shelf = 0;
    }
    placed.push([s, x, y]);
    shelf = Math.max(shelf, s.h);
    x += s.w + GAP * 2;
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = Math.ceil((y + shelf + GAP) / 64) * 64;
  const g = canvas.getContext('2d')!;
  for (const [s, sx, sy] of placed) {
    // El fondo se sale un poco para que, de lejos, no se cuele el color del vecino.
    if (s.back) {
      g.fillStyle = s.back;
      g.fillRect(sx - GAP + 1, sy - GAP + 1, s.w + GAP * 2 - 2, s.h + GAP * 2 - 2);
    }
    g.save();
    g.beginPath();
    g.rect(sx, sy, s.w, s.h);
    g.clip();
    g.translate(sx, sy);
    s.draw(g, s.w, s.h);
    g.restore();
    map[s.key] = [
      sx / WIDTH,
      sy / canvas.height,
      s.w / WIDTH,
      s.h / canvas.height,
      s.metres,
      (s.metres * s.h) / s.w,
    ];
  }
  return { image: canvas.toDataURL().split(',')[1]!, map };
}

/** Todos los rótulos fijos de una planta. */
export function signSheet(
  unit: string,
  rooms: ParsedMap['rooms'],
  pathogen: string,
  level: string,
  area?: string,
): SignSheet {
  const plates = roomPlates(unit, rooms);
  return pack([
    ...plates.signs,
    ...overhead(unit, plates.ward.length),
    floorSign(unit, level, area),
    floorPaint(unit, level, area),
    directory(level),
    ...posters(unit, pathogen),
    ...paintings(),
    noticeBoard(),
    thanksBoard(),
    roomSheet(),
    television(),
    ...bedPlates(unit, rooms),
    clockFace(),
    wayOut(),
    extinguisher(),
  ]);
}

/** Pizarra del control: cada cama con su estado conocido, igual que en la leyenda. Se rehace cuando cambia algo. */
export function bedBoard(v: SimView, pathogen: string, title: string): { key: string; image: () => string } {
  const rows = v.beds.map((b) => {
    const visual = bedVisual(b, pathogen);
    return {
      id: b.id,
      state: b.patient ? visual.state : b.open ? 'empty' : 'closed',
      pending: visual.pending,
      contact: b.patient?.precautions.contact ?? false,
    };
  });
  const day = t('ui.signs.beds.day', { day: v.day + 1 });
  const key = JSON.stringify([rows, day, title]);
  const image = () => {
    const c = document.createElement('canvas');
    c.width = 704;
    c.height = 420;
    const g = c.getContext('2d')!;
    round(g, 0, 0, 704, 420, 0, '#fbfcfd');
    round(g, 0, 0, 704, 62, 0, JADE);
    write(g, title, 24, 33, 460, 32, '#ffffff');
    write(g, day, 680, 33, 180, 30, '#ffd565', 'right');
    const cols = rows.length > 18 ? 6 : rows.length > 12 ? 5 : 4;
    const lines = Math.ceil(rows.length / cols);
    const cw = 672 / cols;
    const ch = Math.min(108, 340 / lines);
    rows.forEach((r, i) => {
      const x = 16 + (i % cols) * cw;
      const y = 72 + Math.floor(i / cols) * ch;
      round(g, x + 4, y + 4, cw - 8, ch - 8, 10, r.state === 'empty' ? '#eef2f4' : '#e3f1f0');
      const glyph = STATUS_GLYPHS[r.state as keyof typeof STATUS_GLYPHS];
      const rad = Math.min(20, ch * 0.27);
      disc(g, x + 14 + rad, y + ch / 2, rad, glyph.color);
      stroke(
        g,
        glyph.d,
        x + 14 + rad - (12 * rad) / 14,
        y + ch / 2 - (12 * rad) / 14,
        rad / 14,
        glyph.width,
        '#ffffff',
      );
      // La bata y el tubo van debajo del número.
      const size = Math.min(32, ch * 0.4);
      const flags = r.contact || r.pending;
      const left = x + 21 + rad * 2;
      const mid = y + ch / 2;
      write(g, r.id, left, mid + 1 - (flags ? size * 0.42 : 0), cw - 34 - rad * 2, size, INK);
      const icon = size / 26;
      if (r.contact) solid(g, GOWN, left - 2, mid + size * 0.06, icon, '#d99a1c');
      if (r.pending)
        stroke(
          g,
          STATUS_GLYPHS.pending.d,
          left - 2 + (r.contact ? 25 * icon : 0),
          mid + size * 0.06,
          icon,
          2.8,
          STATUS_GLYPHS.pending.color,
        );
    });
    return c.toDataURL().split(',')[1]!;
  };
  return { key, image };
}
