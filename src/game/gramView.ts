// «Tinción de Gram»: dibujo y mandos. Las reglas están en logic/gram.ts. Las grampositivas se tiñen de violeta y son
// redondas; las gramnegativas, de rosa y alargadas: se distinguen por la forma, no solo por el color.

import { fit, type Cabinet, type Cue, type Frame, type Reading } from './cabinet';
import { disc, face, pill, Sparks, TAU } from './germArt';
import {
  GRAM_DEBUT,
  gramLesson,
  gramMult,
  gramOf,
  LIMIT,
  newGram,
  NORMAL,
  SHIP_R,
  stepGram,
  VESSEL_H,
  VESSEL_W,
  type Bug,
  type Gram,
  type GramState,
} from './logic/gram';

const DYE: Record<Gram, [fill: string, light: string, dark: string]> = {
  pos: ['#9a72ee', '#cdb6ff', '#4a2a94'],
  neg: ['#f2789c', '#ffb9cb', '#992750'],
};
const YEAST: [string, string, string] = ['#f3ead2', '#ffffff', '#9a8a62'];
const RESIST = '#ffb13b';
/** Lo que hay que dejar libre arriba y abajo para el marcador y los botones. */
const TOP = 76;
const BOTTOM = 84;
const WAYS: Record<string, readonly [number, number]> = {
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  arrowup: [0, -1],
  arrowdown: [0, 1],
  arrowleft: [-1, 0],
  arrowright: [1, 0],
};

export class GramCabinet implements Cabinet {
  private s: GramState = newGram(1);
  private weapon: Gram = 'pos';
  private readonly keys = new Set<string>();
  private to: [number, number] | null = null;
  /** Con el dedo se arrastra: la nave no salta debajo de él, que la taparía. */
  private grip: [number, number] | null = null;
  private reserve = false;
  private readonly c: CanvasRenderingContext2D;
  private readonly sparks: Sparks;
  private w = 0;
  private h = 0;
  private scale = 1;
  private shake = 0;
  private flash = 0;
  private flow = 0;
  private warned = new Set<string>();
  /** Glóbulos rojos que pasan por el fondo. */
  private readonly cells = Array.from({ length: 26 }, (_, i) => ({
    x: (i * i * 97 + i * 31) % VESSEL_W,
    y: (i * 331) % (VESSEL_H + 120),
    r: 11 + ((i * 7) % 12),
    v: 60 + ((i * 53) % 70),
  }));

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly calm: boolean,
    private readonly number: (n: number, digits?: number) => string,
  ) {
    this.c = canvas.getContext('2d')!;
    this.sparks = new Sparks(calm);
    this.resize();
  }

  resize(): void {
    [this.w, this.h] = fit(this.canvas, this.c);
    const tall = this.h > 480;
    this.scale = Math.min(this.w / VESSEL_W, (this.h - (tall ? TOP + BOTTOM : 0)) / VESSEL_H);
  }
  private get left(): number {
    return (this.w - VESSEL_W * this.scale) / 2;
  }
  private get top(): number {
    const spare = this.h - VESSEL_H * this.scale;
    return this.h > 480 ? TOP + (spare - TOP - BOTTOM) / 2 : spare / 2;
  }

  reset(seed: number): void {
    this.s = newGram(seed);
    this.weapon = 'pos';
    this.warned.clear();
    this.release();
  }
  release(): void {
    this.keys.clear();
    this.to = this.grip = null;
    this.reserve = false;
  }
  key(key: string, down: boolean, repeat: boolean): boolean {
    if (key in WAYS) {
      if (down) {
        this.keys.add(key);
        this.to = null;
      } else this.keys.delete(key);
      return true;
    }
    if (!down) return false;
    if (key === ' ') {
      if (!repeat) this.reserve = true;
    } else if (key === '1') this.weapon = 'pos';
    else if (key === '2') this.weapon = 'neg';
    else if (key === 'q' || key === 'shift') {
      if (!repeat) this.swap();
    } else return false;
    return true;
  }
  private swap(): void {
    this.weapon = this.weapon === 'pos' ? 'neg' : 'pos';
  }
  pointer(type: 'down' | 'move' | 'up', x: number, y: number, touch: boolean): void {
    const px = (x - this.left) / this.scale;
    const py = (y - this.top) / this.scale;
    if (!touch) {
      if (type === 'down') this.swap();
      if (type !== 'up') this.to = [px, py];
      return;
    }
    if (type === 'down') this.grip = [this.s.x - px * 1.25, this.s.y - py * 1.25];
    if (type === 'up') this.grip = this.to = null;
    else if (this.grip) this.to = [this.grip[0] + px * 1.25, this.grip[1] + py * 1.25];
  }
  use(tool: string): void {
    if (tool === 'reserve') this.reserve = true;
    else this.weapon = tool === 'neg' ? 'neg' : 'pos';
  }
  read(): Reading {
    const s = this.s;
    return {
      score: s.score,
      stage: Math.max(1, s.wave),
      mult: gramMult(s),
      gauge: {
        share: (s.temp - NORMAL) / (LIMIT - NORMAL),
        danger: s.temp >= 39,
        params: { value: this.number(s.temp, 1) },
      },
      ammo: s.reserve,
      weapon: this.weapon,
    };
  }
  lesson(): string {
    return gramLesson(this.s);
  }
  facts(): Record<string, string | number> {
    return { wasted: this.s.wasted };
  }

  private once(key: string): string | null {
    if (this.warned.has(key)) return null;
    this.warned.add(key);
    return key;
  }

  frame(dt: number, playing: boolean): Frame {
    const cues: Cue[] = [];
    let tip: string | null = null;
    if (playing) {
      let [mx, my] = [0, 0];
      for (const k of this.keys) {
        mx += WAYS[k]![0];
        my += WAYS[k]![1];
      }
      const misses = this.s.misses;
      const beats = stepGram(this.s, { mx, my, to: this.to, weapon: this.weapon, reserve: this.reserve }, dt);
      this.reserve = false;
      for (const b of beats) {
        if (b.type === 'shot') cues.push('shot');
        else if (b.type === 'pop') {
          const big = b.kind === 'line';
          const dye = DYE[b.kind === 'staph' || b.kind === 'entero' ? 'pos' : 'neg'];
          this.sparks.burst(b.x, b.y, dye[0], big ? 40 : 7);
          this.sparks.burst(b.x, b.y, dye[1], big ? 20 : 4);
          this.sparks.text(b.x, b.y - 14, this.number(b.points), big ? 28 : 16);
          if (big) this.shake = 0.6;
          cues.push(big ? 'boom' : 'pop');
        } else if (b.type === 'hit') {
          this.sparks.burst(b.x, b.y, '#ffffff', 2, 90);
          cues.push('hit');
        } else if (b.type === 'nope') {
          this.sparks.burst(b.x, b.y, '#a9b9c6', 2, 110);
          cues.push('nope');
        } else if (b.type === 'leak' || b.type === 'hurt') {
          this.shake = 0.35;
          this.flash = 0.35;
          this.sparks.burst(b.x, b.y, RESIST, 12, 240);
          tip = this.once(b.type) ?? tip;
          cues.push('hurt');
        } else if (b.type === 'reserve') {
          this.shake = 0.3;
          tip = b.needed ? tip : 'wasted';
          cues.push('surge');
        } else if (b.type === 'pickup') {
          tip = `got.${b.kind}`;
          cues.push('gain');
        } else if (b.type === 'wave') {
          const debut = GRAM_DEBUT[b.wave];
          if (debut) tip = `new.${debut}`;
          cues.push('stage');
        } else cues.push('over');
      }
      if (misses < 12 && this.s.misses >= 12) tip = this.once('wrong') ?? tip;
      if (this.s.bugs.some((b) => b.kind === 'entero' && b.resistant && b.y > 0))
        tip = this.once('vre') ?? tip;
    }
    this.draw(dt);
    return { cues, tip, over: this.s.over };
  }

  private draw(dt: number): void {
    const { c, s } = this;
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    if (!this.calm) this.flow += dt;
    c.fillStyle = '#3b0f1c';
    c.fillRect(0, 0, this.w, this.h);
    c.save();
    const q = this.calm ? 0 : this.shake * 18;
    c.translate(this.left + (Math.random() - 0.5) * q, this.top + (Math.random() - 0.5) * q);
    c.scale(this.scale, this.scale);
    this.vessel();
    for (const t of s.toxins) {
      disc(c, t.x, t.y, 9, '#2f5d1d');
      disc(c, t.x, t.y, 6, '#c8ff6e');
    }
    for (const b of s.bugs) this.bug(b);
    for (const p of s.bolts) {
      const [fill, light] = DYE[p.gram];
      c.strokeStyle = s.culture > 0 ? '#ffffff' : light;
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x, p.y + 12);
      c.stroke();
      disc(c, p.x, p.y, 4, fill);
    }
    for (const p of s.pickups) this.pickup(p.x, p.y, p.kind);
    if (s.surge) {
      const g = c.createLinearGradient(0, s.surge.y, 0, s.surge.y + 130);
      g.addColorStop(0, '#ffe2a6');
      g.addColorStop(1, '#ffb13b00');
      c.fillStyle = g;
      c.fillRect(0, s.surge.y, VESSEL_W, 130);
    }
    if (!s.over) this.ship();
    this.sparks.draw(c, dt);
    c.restore();
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,120,60,${this.flash * 0.6})`;
      c.fillRect(0, 0, this.w, this.h);
    }
  }

  /** El vaso: ocupa toda la altura de la pantalla, con la pared ondulada y los glóbulos pasando. */
  private vessel(): void {
    const c = this.c;
    const y0 = -this.top / this.scale - 20;
    const y1 = y0 + this.h / this.scale + 40;
    const edge = (side: number, out: number) => {
      for (let i = 0; i <= 24; i++) {
        const y = side < 0 ? y0 + ((y1 - y0) * i) / 24 : y1 - ((y1 - y0) * i) / 24;
        const wave = Math.sin(y * 0.016 + this.flow * 0.8 + side) * 7;
        c.lineTo(side < 0 ? -10 - out + wave : VESSEL_W + 10 + out + wave, y);
      }
    };
    for (const [out, fill] of [
      [46, '#6b1f31'],
      [26, '#a13a4a'],
      [8, '#d5655f'],
      [0, '#7a1f30'],
    ] as const) {
      c.fillStyle = fill;
      c.beginPath();
      edge(-1, out);
      edge(1, out);
      c.fill();
    }
    const lane = c.createLinearGradient(0, 0, VESSEL_W, 0);
    lane.addColorStop(0, '#5a142400');
    lane.addColorStop(0.5, '#93293bcc');
    lane.addColorStop(1, '#5a142400');
    c.fillStyle = lane;
    c.fillRect(0, y0, VESSEL_W, y1 - y0);
    const span = y1 - y0 + 60;
    for (const k of this.cells) {
      const y = y0 - 30 + ((k.y + this.flow * k.v) % span);
      disc(c, 20 + (k.x * (VESSEL_W - 40)) / VESSEL_W, y, k.r, '#b13b49');
      disc(c, 20 + (k.x * (VESSEL_W - 40)) / VESSEL_W, y, k.r * 0.55, '#8f2c3c');
    }
    // Por debajo de esta línea ya se han escapado.
    c.strokeStyle = '#ffd3a655';
    c.lineWidth = 3;
    c.setLineDash([12, 12]);
    c.beginPath();
    c.moveTo(0, VESSEL_H);
    c.lineTo(VESSEL_W, VESSEL_H);
    c.stroke();
    c.setLineDash([]);
  }

  private bug(b: Bug): void {
    const { c, s } = this;
    const gram = gramOf(b);
    const [fill, light, dark] = gram ? DYE[gram] : YEAST;
    const body = b.hit > 0 ? '#ffffff' : fill;
    c.save();
    c.translate(b.x, b.y);
    if (b.resistant) {
      c.strokeStyle = RESIST;
      c.lineWidth = 4;
      c.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12 + (this.calm ? 0 : s.t * 0.6);
        c.moveTo(Math.cos(a) * (b.r + 9), Math.sin(a) * (b.r + 9));
        c.lineTo(Math.cos(a) * (b.r + 17), Math.sin(a) * (b.r + 17));
      }
      c.stroke();
    }
    if (b.kind === 'line') this.catheter(b, body, light, dark);
    else if (b.kind === 'staph') {
      // Racimo.
      const spots = [
        [-10, -8],
        [10, -8],
        [0, 9],
        [-15, 7],
        [15, 7],
      ] as const;
      for (const [x, y] of spots) disc(c, x, y + 1, 12.5, dark);
      for (const [x, y] of spots) disc(c, x, y, 10, body);
      disc(c, -13, -12, 3, light);
    } else if (b.kind === 'entero') {
      // Parejas en cadena.
      for (const x of [-10, 10]) disc(c, x, 1, 14.5, dark);
      for (const x of [-10, 10]) disc(c, x, 0, 12, body);
      disc(c, -14, -5, 3, light);
    } else if (b.kind === 'yeast') {
      c.rotate(Math.sin(b.t + b.seed) * 0.3);
      disc(c, 0, 0, 25, dark);
      disc(c, 17, -19, 13, dark);
      disc(c, 0, 0, 22, body);
      disc(c, 17, -19, 10, body);
      disc(c, -9, -9, 5, light);
      face(c, 1.2, 'calm');
      c.restore();
      return;
    } else {
      // Bacilos, de cabeza hacia abajo.
      const long = b.kind === 'kleb' ? 25 : 21;
      const wide = b.kind === 'kleb' ? 17 : b.kind === 'pseudo' ? 10.5 : 13;
      if (b.kind === 'kleb') {
        // Su cápsula, gruesa.
        c.save();
        c.rotate(Math.PI / 2);
        pill(c, long + 11, wide + 10, '#ffd9e566');
        c.restore();
      } else {
        c.strokeStyle = light;
        c.lineWidth = 3;
        for (const e of b.kind === 'pseudo' ? [0] : [-6, 6]) {
          c.beginPath();
          c.moveTo(e, -long + 2);
          for (let i = 1; i <= 6; i++) c.lineTo(e + Math.sin(i * 1.2 - s.t * 14) * 4, -long - i * 4);
          c.stroke();
        }
      }
      c.rotate(Math.PI / 2);
      pill(c, long + 3, wide + 3, dark);
      pill(c, long, wide, body);
      c.translate(-long * 0.35, -wide * 0.5);
      pill(c, long * 0.4, 2.6, light);
      c.translate(long * 0.35, wide * 0.5);
      c.rotate(-Math.PI / 2);
      c.translate(0, long * 0.35);
    }
    face(c, b.kind === 'line' ? 2.4 : b.kind === 'kleb' ? 1.1 : 0.85);
    c.restore();
  }

  /** El catéter con su biopelícula: cambia de color según a quién le toque asomar. */
  private catheter(b: Bug, body: string, light: string, dark: string): void {
    const c = this.c;
    for (const [w, fill] of [
      [17, '#5f7f8c'],
      [13, '#dff3f4'],
      [5, '#a9cdd3'],
    ] as const) {
      c.fillStyle = fill;
      c.fillRect(-w, -700, w * 2, 690);
    }
    for (const [k, fill] of [
      [1, dark],
      [0.92, body],
    ] as const) {
      c.fillStyle = fill;
      c.beginPath();
      for (let i = 0; i <= 44; i++) {
        const a = (i * TAU) / 44;
        const r = b.r * k * (1 + Math.sin(a * 6 + b.t * 1.5) * 0.06);
        c.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.85);
      }
      c.fill();
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const [x, y] = [Math.cos(a) * b.r * 0.85, Math.sin(a) * b.r * 0.55];
      if (gramOf(b) === 'pos') disc(c, x, y, 7 + (i % 3) * 2, light);
      else {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        pill(c, 13, 5, light);
        c.restore();
      }
    }
    c.fillStyle = '#ffffff33';
    c.fillRect(-90, -100, 180, 9);
    c.fillStyle = RESIST;
    c.fillRect(-90, -100, 180 * Math.max(0, b.hp / b.max), 9);
  }

  private pickup(x: number, y: number, kind: 'culture' | 'reserve'): void {
    const c = this.c;
    disc(c, x, y, 26, '#ffffff40');
    disc(c, x, y, 20, '#ffffff');
    if (kind === 'culture') {
      // Frasco de hemocultivo.
      c.fillStyle = '#8c2438';
      c.beginPath();
      c.roundRect(x - 7, y - 5, 14, 17, 4);
      c.fill();
      c.fillRect(x - 3.5, y - 10, 7, 6);
      c.fillStyle = '#2d6fb0';
      c.fillRect(x - 5, y - 13, 10, 4);
    } else {
      c.save();
      c.translate(x, y);
      c.rotate(0.7);
      pill(c, 13, 6.5, '#b26a00');
      c.fillStyle = RESIST;
      c.fillRect(0, -6.5, 6, 13);
      c.restore();
    }
  }

  /** La nave es una jeringa: la punta, del color de lo que lleva. */
  private ship(): void {
    const { c, s } = this;
    if (s.safe > 0 && Math.floor(s.safe * 9) % 2) return;
    const [fill, light, dark] = DYE[this.weapon];
    c.save();
    c.translate(s.x, s.y);
    if (s.culture > 0) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 2, 36, -Math.PI / 2, -Math.PI / 2 + (TAU * s.culture) / 9);
      c.stroke();
    }
    c.fillStyle = '#e8eef2';
    for (const e of [-1, 1]) c.fillRect(e * 9 - 1.6, -34, 3.2, 16);
    c.fillStyle = '#173340';
    c.beginPath();
    c.roundRect(-SHIP_R, -20, SHIP_R * 2, 42, 9);
    c.fill();
    c.fillStyle = '#f7f5fd';
    c.beginPath();
    c.roundRect(-SHIP_R + 3, -17, SHIP_R * 2 - 6, 36, 7);
    c.fill();
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(-SHIP_R + 7, -12, SHIP_R * 2 - 14, 26, 5);
    c.fill();
    c.fillStyle = light;
    c.fillRect(-SHIP_R + 9, -10, 4, 20);
    // + o −, para no depender del color.
    c.fillStyle = dark;
    c.fillRect(-6, -1, 12, 4);
    if (this.weapon === 'pos') c.fillRect(-2, -5, 4, 12);
    c.fillStyle = '#ff7f48';
    c.fillRect(-13, 24, 26, 5);
    c.restore();
  }
}
