// Lo que comparten los juegos del ordenador al dibujar: círculos, cápsulas, caras y chispas.

export const TAU = Math.PI * 2;
export type Ink = CanvasRenderingContext2D;

export function disc(c: Ink, x: number, y: number, r: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
export function pill(c: Ink, w: number, h: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(-w, -h, w * 2, h * 2, Math.min(w, h));
  c.fill();
}
/** Ojos ovalados oscuros; el ceño, solo si va a por alguien. */
export function face(c: Ink, k: number, mood: 'cross' | 'calm' | 'sick' = 'cross'): void {
  c.fillStyle = c.strokeStyle = '#231b33';
  c.lineWidth = 2.2 * k;
  c.lineCap = 'round';
  for (const e of [-1, 1]) {
    c.beginPath();
    if (mood === 'sick') {
      c.moveTo(e * 7.5 * k, -2 * k);
      c.lineTo(e * 2.5 * k, 3 * k);
      c.moveTo(e * 2.5 * k, -2 * k);
      c.lineTo(e * 7.5 * k, 3 * k);
      c.stroke();
      continue;
    }
    c.ellipse(e * 5 * k, k, 2.3 * k, 3.4 * k, 0, 0, TAU);
    c.fill();
    if (mood === 'calm') continue;
    c.beginPath();
    c.moveTo(e * 8.4 * k, -6.4 * k);
    c.lineTo(e * 2.4 * k, -3.8 * k);
    c.stroke();
  }
}
/** Un fago: cabeza hexagonal, cola y patas. */
export function phage(c: Ink, x: number, y: number, k: number, color: string, turn = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = c.strokeStyle = color;
  c.beginPath();
  for (let i = 0; i < 6; i++)
    c.lineTo(Math.sin((i * TAU) / 6) * 8 * k, -5 * k - Math.cos((i * TAU) / 6) * 8 * k);
  c.fill();
  c.lineWidth = 2.4 * k;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 9 * k);
  for (const e of [-1, 1]) {
    c.moveTo(0, 8 * k);
    c.lineTo(e * 7 * k, 5 * k);
    c.lineTo(e * 9 * k, 13 * k);
  }
  c.stroke();
  c.restore();
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
  text: string;
}
/** Chispas y puntos que saltan. */
export class Sparks {
  private bits: Bit[] = [];
  constructor(private readonly calm: boolean) {}
  burst(x: number, y: number, color: string, count: number, speed = 180): void {
    for (let i = 0; i < (this.calm ? count / 3 : count); i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.4 + Math.random());
      const life = 0.25 + Math.random() * 0.35;
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        r: 2 + Math.random() * 3.5,
        color,
        text: '',
      });
    }
    if (this.bits.length > 320) this.bits.splice(0, this.bits.length - 320);
  }
  text(x: number, y: number, text: string, size = 17, color = '#ffffff'): void {
    this.bits.push({ x, y, vx: 0, vy: -46, life: 0.8, max: 0.8, r: size, color, text });
  }
  draw(c: Ink, dt: number): void {
    for (const b of this.bits) {
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      c.globalAlpha = Math.max(0, b.life / b.max);
      if (b.text) {
        c.fillStyle = b.color;
        c.font = `800 ${b.r}px Noso, system-ui, sans-serif`;
        c.textAlign = 'center';
        c.fillText(b.text, b.x, b.y);
      } else disc(c, b.x, b.y, b.r, b.color);
    }
    c.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.life > 0);
  }
}
