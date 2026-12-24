// Dibuja «Zona de inhibición» en un lienzo: la placa, las bacterias (con cara, como todo el mundo aquí) y los
// destellos. Solo lee el estado de logic/arcade.ts. Lo resistente se distingue por la forma (un aro de puntas), no
// solo por el color.

import {
  DISC_R,
  DISH_R,
  ZONE_R,
  type Arcade,
  type Beat,
  type Drop,
  type Germ,
  type Kind,
} from './logic/arcade';

const TAU = Math.PI * 2;
const COLOR: Record<Kind, [fill: string, light: string, dark: string]> = {
  coccus: ['#f5b941', '#ffdf8a', '#a86a10'],
  rod: ['#ef6a86', '#ffa9b9', '#96284a'],
  cdiff: ['#a884f0', '#d2bcff', '#54349c'],
  spore: ['#e9e2ff', '#ffffff', '#7a62b8'],
  runner: ['#3fcf9b', '#a4f2d3', '#0f6f55'],
  biofilm: ['#5d8f4e', '#a5cf82', '#28482a'],
};
const RESIST = '#ff5a3c';
const DROP: Record<Drop, string> = { dose: '#ff7f48', gloves: '#6fb6ff', phage: '#b6ff5c' };

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
  text?: string;
}
export interface Stick {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export class ArcadeView {
  private bits: Bit[] = [];
  private pili: { x: number; y: number; tx: number; ty: number; life: number }[] = [];
  private shake = 0;
  private flash = 0;
  private camX = 0;
  private camY = 0;
  private scale = 1;
  private w = 0;
  private h = 0;
  /** Motas del agar, siempre las mismas. */
  private readonly specks = Array.from({ length: 90 }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / 90) * DISH_R * 0.96;
    const a = i * 2.39996;
    return [Math.cos(a) * r, Math.sin(a) * r, 2 + ((i * 7) % 5)] as const;
  });
  private readonly c: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly calm: boolean,
    private readonly number: (n: number) => string,
  ) {
    this.c = canvas.getContext('2d')!;
  }

  resize(): void {
    const box = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = box.width;
    this.h = box.height;
    this.canvas.width = Math.round(box.width * dpr);
    this.canvas.height = Math.round(box.height * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.scale = Math.max(Math.min(this.w, this.h) / 680, 0.62);
  }

  /** De un punto de la pantalla a la placa. */
  toDish(x: number, y: number): [number, number] {
    return [(x - this.w / 2) / this.scale + this.camX, (y - this.h / 2) / this.scale + this.camY];
  }

  react(beats: readonly Beat[]): void {
    for (const b of beats) {
      if (b.type === 'pop') {
        const n = b.kind === 'biofilm' ? 46 : 9;
        for (let i = 0; i < (this.calm ? n / 3 : n); i++) this.burst(b.x, b.y, COLOR[b.kind][i % 2]!, 190);
        this.bits.push({
          x: b.x,
          y: b.y - 14,
          vx: 0,
          vy: -46,
          life: 0.8,
          max: 0.8,
          r: b.points >= 100 ? 24 : 17,
          color: b.resistant ? '#ffb39f' : '#ffffff',
          text: this.number(b.points),
        });
        if (b.kind === 'biofilm') this.shake = 0.6;
      } else if (b.type === 'hit') this.burst(b.x, b.y, '#ffffff', 90);
      else if (b.type === 'nope') this.burst(b.x, b.y, '#8fa6b4', 120);
      else if (b.type === 'plasmid') this.pili.push({ ...b, life: 0.7 });
      else if (b.type === 'zone') this.shake = 0.25;
      else if (b.type === 'hurt' || b.type === 'block') {
        this.shake = 0.45;
        this.flash = b.type === 'hurt' ? 0.4 : 0;
        for (let i = 0; i < 14; i++) this.burst(b.x, b.y, b.type === 'hurt' ? RESIST : DROP.gloves, 260);
      }
    }
    if (this.bits.length > 320) this.bits.splice(0, this.bits.length - 320);
  }

  private burst(x: number, y: number, color: string, speed: number): void {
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
      r: 2 + Math.random() * 4,
      color,
    });
  }

  private disc(x: number, y: number, r: number, fill: string): void {
    this.c.fillStyle = fill;
    this.c.beginPath();
    this.c.arc(x, y, r, 0, TAU);
    this.c.fill();
  }

  draw(s: Arcade, dt: number, sticks: readonly (Stick | null)[]): void {
    const c = this.c;
    const ease = Math.min(1, dt * 6);
    // La cámara sigue al disco y se adelanta un poco a donde apunta.
    this.camX += (s.x + Math.cos(s.a) * 40 - this.camX) * ease;
    this.camY += (s.y + Math.sin(s.a) * 40 - this.camY) * ease;
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    const q = this.calm ? 0 : this.shake * 22;
    c.fillStyle = '#0c2029';
    c.fillRect(0, 0, this.w, this.h);
    c.save();
    c.translate(this.w / 2 + (Math.random() - 0.5) * q, this.h / 2 + (Math.random() - 0.5) * q);
    c.scale(this.scale, this.scale);
    c.translate(-this.camX, -this.camY);
    this.dish();
    if (s.zone) this.zone(s.zone);
    for (const p of s.pickups) this.pickup(p.x, p.y, p.kind, p.life, s.t);
    c.lineCap = 'round';
    for (const p of this.pili) {
      p.life -= dt;
      c.globalAlpha = Math.max(0, p.life / 0.7);
      c.strokeStyle = RESIST;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.tx, p.ty);
      c.stroke();
    }
    c.globalAlpha = 1;
    this.pili = this.pili.filter((p) => p.life > 0);
    for (const g of s.germs) this.germ(g, s);
    for (const p of s.shots) {
      if (p.kind === 'soap') {
        c.globalAlpha = Math.min(1, p.life * 5);
        this.disc(p.x, p.y, 10, '#d9f4ff66');
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.stroke();
        this.disc(p.x - 3, p.y - 3, 2.4, '#ffffff');
        c.globalAlpha = 1;
      } else {
        const v = Math.hypot(p.vx, p.vy);
        c.strokeStyle = p.kind === 'gel' ? '#7fe3ff' : DROP.phage;
        c.lineWidth = p.kind === 'gel' ? 7 : 5;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - (p.vx / v) * 15, p.y - (p.vy / v) * 15);
        c.stroke();
      }
    }
    if (!s.over) this.player(s);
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
      } else this.disc(b.x, b.y, b.r, b.color);
    }
    c.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.life > 0);
    c.restore();
    this.arrows(s);
    if (this.flash > 0) {
      c.fillStyle = `rgba(240,70,50,${this.flash * 0.6})`;
      c.fillRect(0, 0, this.w, this.h);
    }
    for (const k of sticks)
      if (k) {
        c.strokeStyle = '#ffffff66';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(k.x, k.y, 48, 0, TAU);
        c.stroke();
        this.disc(k.x + k.dx * 48, k.y + k.dy * 48, 21, '#ffffffaa');
      }
  }

  private dish(): void {
    const c = this.c;
    this.disc(0, 12, DISH_R + 34, '#07151c');
    this.disc(0, 0, DISH_R + 34, '#9fd3da');
    this.disc(0, 0, DISH_R + 24, '#d5f0f0');
    this.disc(0, 0, DISH_R + 14, '#5b9aa6');
    const agar = c.createRadialGradient(-160, -200, 60, 0, 0, DISH_R);
    agar.addColorStop(0, '#24505c');
    agar.addColorStop(1, '#153642');
    c.fillStyle = agar;
    c.beginPath();
    c.arc(0, 0, DISH_R, 0, TAU);
    c.fill();
    for (const [x, y, r] of this.specks) this.disc(x, y, r, '#ffffff0d');
    // Los cuatro cuadrantes marcados en la base, como en una placa de verdad.
    c.strokeStyle = '#ffffff14';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-DISH_R, 0);
    c.lineTo(DISH_R, 0);
    c.moveTo(0, -DISH_R);
    c.lineTo(0, DISH_R);
    c.stroke();
    c.strokeStyle = '#ffffff40';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, DISH_R + 24, 3.6, 4.5);
    c.stroke();
  }

  private zone(z: NonNullable<Arcade['zone']>): void {
    const c = this.c;
    const k = Math.min(1, z.t / 0.55);
    c.globalAlpha = z.t < 0.55 ? 1 : Math.max(0, 1 - (z.t - 0.55) / 0.9);
    this.disc(z.x, z.y, ZONE_R * k, '#ffcf9a38');
    c.strokeStyle = '#ffb272';
    c.lineWidth = 9;
    c.stroke();
    c.globalAlpha = 1;
  }

  private pickup(x: number, y: number, kind: Drop, life: number, t: number): void {
    const c = this.c;
    if (life < 3 && Math.floor(life * 6) % 2) return;
    const r = 20 + (this.calm ? 0 : Math.sin(t * 5) * 2);
    this.disc(x, y, r + 6, `${DROP[kind]}40`);
    this.disc(x, y, r, '#ffffff');
    c.fillStyle = c.strokeStyle = kind === 'phage' ? '#3d7a12' : kind === 'gloves' ? '#245fae' : '#cf5526';
    c.lineWidth = 3;
    if (kind === 'dose') {
      c.save();
      c.translate(x, y);
      c.rotate(0.7);
      c.beginPath();
      c.roundRect(-12, -6, 24, 12, 6);
      c.stroke();
      c.fillRect(0, -6, 6, 12);
      c.restore();
    } else if (kind === 'gloves') {
      c.beginPath();
      c.roundRect(x - 8, y - 2, 16, 13, 4);
      c.fill();
      for (let i = 0; i < 4; i++) c.fillRect(x - 8 + i * 4.3, y - 11 + (i % 3 ? 0 : 3), 3.2, 12);
    } else this.phage(x, y - 2, 0.9);
  }

  private phage(x: number, y: number, k: number): void {
    const c = this.c;
    c.beginPath();
    for (let i = 0; i < 6; i++)
      c.lineTo(x + Math.sin((i * TAU) / 6) * 8 * k, y - 5 * k - Math.cos((i * TAU) / 6) * 8 * k);
    c.fill();
    c.lineWidth = 2.4 * k;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y + 9 * k);
    for (const e of [-1, 1]) {
      c.moveTo(x, y + 8 * k);
      c.lineTo(x + e * 7 * k, y + 5 * k);
      c.lineTo(x + e * 9 * k, y + 13 * k);
    }
    c.stroke();
  }

  private germ(g: Germ, s: Arcade): void {
    const c = this.c;
    const [fill, light, dark] = COLOR[g.kind];
    const body = g.hit > 0 ? (g.kind === 'biofilm' ? '#7fae69' : '#ffffff') : fill;
    const wob = this.calm ? 0 : Math.sin(s.t * 6 + g.seed) * 0.06;
    c.save();
    c.translate(g.x, g.y);
    if (g.resistant) {
      c.strokeStyle = RESIST;
      c.lineWidth = 3.5;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + s.t * 0.7;
        c.moveTo(Math.cos(a) * (g.r + 6), Math.sin(a) * (g.r + 6));
        c.lineTo(Math.cos(a) * (g.r + 14), Math.sin(a) * (g.r + 14));
      }
      c.stroke();
      c.beginPath();
      c.arc(0, 0, g.r + 6, 0, TAU);
      c.stroke();
    }
    if (g.kind === 'coccus' || g.kind === 'spore') {
      c.scale(1 + wob, 1 - wob);
      this.disc(0, 2, g.r + 3, dark);
      this.disc(0, 0, g.r, body);
      if (g.kind === 'spore') {
        c.strokeStyle = dark;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, g.r - 4, 0, TAU);
        c.stroke();
        // Se va llenando: cuando se cierra el aro, germina.
        c.strokeStyle = '#ffffff';
        c.beginPath();
        c.arc(0, 0, g.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, 1 - g.split / 9));
        c.stroke();
        c.restore();
        return;
      }
      this.disc(-g.r * 0.35, -g.r * 0.45, g.r * 0.26, light);
    } else if (g.kind === 'biofilm') {
      for (const [k, col] of [
        [1, dark],
        [0.92, body],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i * TAU) / 40;
          const r = g.r * k * (1 + Math.sin(a * 5 + s.t * 1.4) * 0.06 + Math.sin(a * 3 - s.t) * 0.05);
          c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.fill();
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        this.disc(Math.cos(a) * g.r * 0.62, Math.sin(a) * g.r * 0.62, 6 + (i % 3) * 4, light);
      }
      c.lineWidth = 8;
      c.strokeStyle = '#ffffff30';
      c.beginPath();
      c.arc(0, 0, g.r + 16, 0, TAU);
      c.stroke();
      c.strokeStyle = '#b6ff5c';
      c.beginPath();
      c.arc(0, 0, g.r + 16, -Math.PI / 2, -Math.PI / 2 + (TAU * g.hp) / g.max);
      c.stroke();
    } else {
      // Bacilos: cápsula hacia donde van, con sus flagelos detrás.
      c.save();
      c.rotate(g.a);
      const L = g.r * 1.55;
      const W = g.r * (0.82 + wob);
      c.strokeStyle = fill;
      c.lineWidth = 3;
      const tails = g.kind === 'runner' ? [0] : [-0.45, 0.45];
      for (const e of tails) {
        c.beginPath();
        c.moveTo(-L + 4, e * W);
        for (let i = 1; i <= 7; i++)
          c.lineTo(-L - i * (g.kind === 'runner' ? 6 : 3.5), e * W + Math.sin(i * 1.2 - s.t * 16) * 5);
        c.stroke();
      }
      c.fillStyle = dark;
      c.beginPath();
      c.roundRect(-L - 3, -W - 2, L * 2 + 6, W * 2 + 6, W + 3);
      c.fill();
      c.fillStyle = body;
      c.beginPath();
      c.roundRect(-L, -W, L * 2, W * 2, W);
      c.fill();
      c.fillStyle = light;
      c.beginPath();
      c.roundRect(-L * 0.6, -W * 0.7, L * 0.8, W * 0.34, 3);
      c.fill();
      if (g.kind === 'cdiff') this.disc(-L * 0.62, 0, W * 0.55, '#e9e2ff');
      c.restore();
    }
    this.face(g, s);
    c.restore();
  }

  /** Ojos ovalados oscuros y ceño: miran al disco. */
  private face(g: Germ, s: Arcade): void {
    const c = this.c;
    const k = g.kind === 'biofilm' ? 2.6 : g.r / 18;
    const a = Math.atan2(s.y - g.y, s.x - g.x);
    const ox =
      Math.cos(a) * 3 * k + (g.kind === 'coccus' || g.kind === 'biofilm' ? 0 : Math.cos(g.a) * g.r * 0.7);
    const oy =
      Math.sin(a) * 2.5 * k + (g.kind === 'coccus' || g.kind === 'biofilm' ? 0 : Math.sin(g.a) * g.r * 0.7);
    c.fillStyle = c.strokeStyle = '#231b33';
    c.lineWidth = 2.2 * k;
    c.lineCap = 'round';
    for (const e of [-1, 1]) {
      c.beginPath();
      c.ellipse(ox + e * 5 * k, oy + 1 * k, 2.3 * k, 3.4 * k, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(ox + e * 8.4 * k, oy - 6.4 * k);
      c.lineTo(ox + e * 2.4 * k, oy - 3.8 * k);
      c.stroke();
    }
  }

  /** El disco de antibiograma: blanco, con su boquilla. */
  private player(s: Arcade): void {
    const c = this.c;
    if (s.safe > 0 && Math.floor(s.safe * 9) % 2) return;
    c.save();
    c.translate(s.x, s.y);
    if (s.phage > 0)
      for (let i = 0; i < 3; i++) {
        const a = s.t * 2.4 + (i * TAU) / 3;
        c.fillStyle = c.strokeStyle = DROP.phage;
        this.phage(Math.cos(a) * 42, Math.sin(a) * 42, 0.8);
      }
    c.save();
    c.rotate(s.a);
    c.fillStyle = '#ff7f48';
    c.beginPath();
    c.roundRect(8, -7, 24, 14, 5);
    c.fill();
    c.restore();
    this.disc(0, 4, DISC_R + 1, '#0b1c24');
    this.disc(0, 0, DISC_R, '#f7f5fd');
    this.disc(0, 0, DISC_R - 5, '#e0ddf0');
    c.fillStyle = '#ff7f48';
    c.fillRect(-9, -3, 18, 6);
    c.fillRect(-3, -9, 6, 18);
    if (s.gloves) {
      c.strokeStyle = DROP.gloves;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, DISC_R + 9, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  /** Flechas en el borde hacia las que no caben en la pantalla. */
  private arrows(s: Arcade): void {
    const c = this.c;
    const near = s.germs
      .map((g) => [g, (g.x - this.camX) * this.scale, (g.y - this.camY) * this.scale] as const)
      .filter(([g, x, y]) => Math.abs(x) > this.w / 2 + g.r || Math.abs(y) > this.h / 2 + g.r)
      .slice(0, 12);
    for (const [g, x, y] of near) {
      const k = Math.min((this.w / 2 - 18) / Math.abs(x || 1), (this.h / 2 - 18) / Math.abs(y || 1));
      c.save();
      c.translate(this.w / 2 + x * k, this.h / 2 + y * k);
      c.rotate(Math.atan2(y, x));
      c.fillStyle = COLOR[g.kind][0];
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(-6, 8);
      c.lineTo(-6, -8);
      c.fill();
      c.restore();
    }
  }
}
