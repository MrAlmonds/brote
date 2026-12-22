// Chapas de estado dibujadas en un lienzo, con los mismos símbolos que la leyenda. Las usa la vista de la planta.

import { STATUS_GLYPHS, type StatusKind } from './logic/statusGlyphs';

export type IconKind = Extract<
  StatusKind,
  'unknown' | 'negative' | 'colonized' | 'infected' | 'pending' | 'missed' | 'closed' | 'watched' | 'act'
>;

/** Chapa redonda con borde blanco. El símbolo, no solo el color, distingue el estado. */
export function drawIcon(kind: IconKind): HTMLCanvasElement {
  const glyph = STATUS_GLYPHS[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  const disc = (y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(80, y, r, 0, Math.PI * 2);
    g.fill();
  };
  disc(88, 70, 'rgba(38,35,58,0.45)');
  disc(82, 70, '#c9c5e0');
  disc(76, 70, '#ffffff');
  disc(76, 59, glyph.color);
  g.save();
  g.beginPath();
  g.arc(80, 76, 59, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(0, 0, 160, 66);
  g.restore();
  g.translate(80 - 12 * 4.5, 76 - 12 * 4.5);
  g.scale(4.5, 4.5);
  g.strokeStyle = glyph.ink ?? '#ffffff';
  g.lineWidth = glyph.width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(new Path2D(glyph.d));
  return c;
}
