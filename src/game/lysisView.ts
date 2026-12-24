// «Lisis»: dibujo y mandos. Las reglas están en logic/lysis.ts. Cada especie tiene su forma además de su color, la
// pala lleva dibujada la del fago elegido y a la que ha perdido el receptor se le ve: gris, lisa y con borde discontinuo.

import { fit, type Cabinet, type Cue, type Frame, type Reading } from './cabinet';
import { disc, face, phage, pill, Sparks, TAU } from './germArt';
import {
  BALL_R,
  COCKTAIL_S,
  FIELD_H,
  FIELD_W,
  HOSTS,
  hostsOf,
  LATENT_S,
  LINE_Y,
  lysisLesson,
  lysisMult,
  newLysis,
  PAD_H,
  PAD_Y,
  padHalf,
  plateOf,
  remaining,
  stepLysis,
  type Cell,
  type Film,
  type Host,
  type LysisDrop,
  type LysisState,
} from './logic/lysis';

type Tint = readonly [fill: string, light: string, dark: string];
const COLOR: Record<Host, Tint> = {
  coccus: ['#f5b941', '#ffdf8a', '#a86a10'],
  rod: ['#ef6a86', '#ffb3c1', '#96284a'],
  runner: ['#3fcf9b', '#a4f2d3', '#0f6f55'],
};
const BALD: Tint = ['#8fa3ae', '#c3d0d6', '#4a5c66'];
/** Lo que hay que dejar libre arriba y abajo para el marcador y los botones. */
const TOP = 76;
const BOTTOM = 84;
const LEFT = ['a', 'arrowleft'];
const RIGHT = ['d', 'arrowright'];
const TRAIL = 9;

export class LysisCabinet implements Cabinet {
  private s: LysisState = newLysis(1);
  private host: Host = 'coccus';
  private readonly keys = new Set<string>();
  private to: number | null = null;
  /** Con el dedo se arrastra: la pala no salta debajo de él. */
  private grip: number | null = null;
  private launch = false;
  private readonly c: CanvasRenderingContext2D;
  private readonly sparks: Sparks;
  private w = 0;
  private h = 0;
  private scale = 1;
  private shake = 0;
  private flash = 0;
  private bump = 0;
  private rings: { x: number; y: number; life: number; color: string }[] = [];
  /** Por dónde han pasado los fagos. */
  private trail: [x: number, y: number][] = [];
  private warned = new Set<string>();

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
    const bars = this.h > 480 ? TOP + BOTTOM : 12;
    this.scale = Math.min((this.w - 20) / FIELD_W, (this.h - bars) / FIELD_H);
  }
  private get left(): number {
    return (this.w - FIELD_W * this.scale) / 2;
  }
  private get top(): number {
    const spare = this.h - FIELD_H * this.scale;
    return this.h > 480 ? TOP + (spare - TOP - BOTTOM) / 2 : spare / 2;
  }

  reset(seed: number): void {
    this.s = newLysis(seed);
    this.host = 'coccus';
    this.warned.clear();
    this.rings = [];
    this.trail = [];
    this.release();
  }
  release(): void {
    this.keys.clear();
    this.to = this.grip = null;
    this.launch = false;
  }
  /** El siguiente fago; si el de la pala aún espera, lo lanza. */
  private act(): void {
    if (this.s.held !== null) {
      this.launch = true;
      return;
    }
    const list = hostsOf(this.s.plate);
    this.host = list[(list.indexOf(this.host) + 1) % list.length]!;
  }
  key(key: string, down: boolean, repeat: boolean): boolean {
    if (LEFT.includes(key) || RIGHT.includes(key)) {
      if (down) {
        this.keys.add(key);
        this.to = null;
      } else this.keys.delete(key);
      return true;
    }
    if (!down) return false;
    const pick = HOSTS[Number(key) - 1];
    if (pick) this.use(pick);
    else if (key === ' ' || key === 'enter' || key === 'q' || key === 'arrowup' || key === 'w') {
      if (!repeat) this.act();
    } else return false;
    return true;
  }
  pointer(type: 'down' | 'move' | 'up', x: number, _y: number, touch: boolean): void {
    const px = (x - this.left) / this.scale;
    if (!touch) {
      if (type === 'down') this.act();
      if (type !== 'up') this.to = px;
      return;
    }
    if (type === 'down') this.grip = this.s.x - px * 1.3;
    if (type === 'up') {
      // Al soltar el dedo sale el fago: así da tiempo a colocarse.
      this.launch = this.s.held !== null;
      this.grip = this.to = null;
    } else if (this.grip !== null) this.to = this.grip + px * 1.3;
  }
  use(tool: string): void {
    const pick = HOSTS.find((k) => k === tool);
    if (pick && hostsOf(this.s.plate).includes(pick)) this.host = pick;
  }
  read(): Reading {
    const s = this.s;
    const left = remaining(s);
    return {
      score: s.score,
      stage: s.plate,
      mult: lysisMult(s),
      gauge: {
        share: 1 - left / s.total,
        danger: s.cells.some((c) => !c.bald && c.orbit === null && c.y > LINE_Y - 90),
        params: { value: left },
      },
      ammo: s.lives,
      weapon: this.host,
      tools: hostsOf(s.plate),
    };
  }
  lesson(): string {
    return lysisLesson(this.s);
  }
  facts(): Record<string, string | number> {
    return { n: this.s.longest };
  }
  private once(key: string): string | null {
    if (this.warned.has(key)) return null;
    this.warned.add(key);
    return key;
  }

  frame(dt: number, playing: boolean): Frame {
    const { s } = this;
    const cues: Cue[] = [];
    let tip: string | null = null;
    if (playing) {
      if (s.t === 0) tip = 'first';
      let mx = 0;
      for (const k of this.keys) mx += LEFT.includes(k) ? -1 : 1;
      const beats = stepLysis(s, { mx, to: this.to, host: this.host, launch: this.launch }, dt);
      this.launch = false;
      this.host = s.host;
      for (const b of beats) {
        if (b.type === 'launch') cues.push('shot');
        else if (b.type === 'pad') {
          this.bump = 0.14;
          cues.push('hit');
        } else if (b.type === 'swap') cues.push('swap');
        else if (b.type === 'infect') cues.push('infect');
        else if (b.type === 'burst') {
          const [fill, light] = COLOR[b.kind];
          this.sparks.burst(b.x, b.y, fill, 8);
          this.sparks.burst(b.x, b.y, light, 4);
          this.sparks.text(b.x, b.y - 12, this.number(b.points), 14 + Math.min(12, b.link * 1.5));
          this.rings.push({ x: b.x, y: b.y, life: 0.35, color: light });
          cues.push({ chain: b.link });
        } else if (b.type === 'nope') {
          this.sparks.burst(b.x, b.y, '#a9b9c6', 3, 110);
          if (s.wrong === 1) tip = this.once('host') ?? tip;
          if (s.slips === 1) tip = this.once('bald') ?? tip;
          cues.push('nope');
        } else if (b.type === 'strip') {
          this.sparks.burst(b.x, b.y, '#d5f0f0', 7, 130);
          tip = this.once('coat') ?? tip;
          cues.push('strip');
        } else if (b.type === 'film') {
          this.sparks.burst(b.x, b.y, '#ffffff', 10, 260);
          this.shake = 0.18;
          cues.push('pop');
        } else if (b.type === 'filmDown') {
          for (const k of HOSTS) this.sparks.burst(b.x, b.y, COLOR[k][0], 18, 340);
          this.sparks.text(b.x, b.y, this.number(b.points), 30);
          this.shake = 0.6;
          cues.push('boom');
        } else if (b.type === 'pickup') {
          tip = `got.${b.kind}`;
          cues.push('gain');
        } else if (b.type === 'lost') {
          this.flash = this.shake = 0.35;
          tip = this.once(b.why) ?? tip;
          cues.push('hurt');
        } else if (b.type === 'clear') {
          this.sparks.text(FIELD_W / 2, FIELD_H / 2, this.number(100 * s.plate), 30);
          cues.push('gain');
        } else if (b.type === 'plate') {
          const now = plateOf(b.plate);
          if (now.film) tip = 'film';
          else if (now.kinds > plateOf(b.plate - 1).kinds) tip = `kinds.${now.kinds}`;
          else if (now.creep > 0) tip = this.once('creep');
          cues.push('stage');
        } else cues.push('over');
      }
    }
    this.draw(dt, playing);
    return { cues, tip, over: s.over };
  }

  private draw(dt: number, playing: boolean): void {
    const { c, s } = this;
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.bump = Math.max(0, this.bump - dt);
    c.fillStyle = '#0c2029';
    c.fillRect(0, 0, this.w, this.h);
    c.save();
    const q = this.calm ? 0 : this.shake * 18;
    c.translate(this.left + (Math.random() - 0.5) * q, this.top + (Math.random() - 0.5) * q);
    c.scale(this.scale, this.scale);
    this.dish();
    for (const r of this.rings) {
      r.life -= dt;
      c.globalAlpha = Math.max(0, r.life / 0.35);
      c.strokeStyle = r.color;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(r.x, r.y, 18 + (0.35 - Math.max(0, r.life)) * 90, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    this.rings = this.rings.filter((r) => r.life > 0);
    if (s.film) this.film(s.film);
    for (const cell of s.cells) this.cell(cell);
    for (const v of s.virions)
      phage(c, v.x, v.y, 0.6, COLOR[v.kind][1], Math.atan2(v.vy, v.vx) - Math.PI / 2);
    for (const d of s.drops) this.drop(d.x, d.y, d.kind);
    if (!s.over) {
      this.pad();
      this.balls(playing);
    }
    this.sparks.draw(c, dt);
    c.restore();
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,120,60,${this.flash * 0.6})`;
      c.fillRect(0, 0, this.w, this.h);
    }
  }

  /** La placa: agar con su cuadrícula y la línea que la colonia no puede cruzar. */
  private dish(): void {
    const { c } = this;
    c.fillStyle = '#9fd3da';
    c.beginPath();
    c.roundRect(-9, -9, FIELD_W + 18, FIELD_H + 18, 26);
    c.fill();
    const agar = c.createLinearGradient(0, 0, 0, FIELD_H);
    agar.addColorStop(0, '#2a5a66');
    agar.addColorStop(1, '#122e39');
    c.fillStyle = agar;
    c.beginPath();
    c.roundRect(-2, -2, FIELD_W + 4, FIELD_H + 4, 20);
    c.fill();
    c.strokeStyle = '#ffffff0f';
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 65; x < FIELD_W; x += 65) {
      c.moveTo(x, 0);
      c.lineTo(x, FIELD_H);
    }
    for (let y = 76; y < FIELD_H; y += 76) {
      c.moveTo(0, y);
      c.lineTo(FIELD_W, y);
    }
    c.stroke();
    if (plateOf(this.s.plate).creep === 0 || this.s.film) return;
    c.strokeStyle = '#ff7f4899';
    c.lineWidth = 3;
    c.setLineDash([12, 12]);
    c.beginPath();
    c.moveTo(6, LINE_Y + 20);
    c.lineTo(FIELD_W - 6, LINE_Y + 20);
    c.stroke();
    c.setLineDash([]);
  }

  private balls(playing: boolean): void {
    const { c, s } = this;
    const light = s.cocktail > 0 ? '#ffffff' : COLOR[s.host][1];
    if (playing && !this.calm && s.held === null) {
      for (const b of s.balls) this.trail.push([b.x, b.y]);
      const keep = TRAIL * s.balls.length;
      if (this.trail.length > keep) this.trail.splice(0, this.trail.length - keep);
    } else if (s.held !== null) this.trail = [];
    this.trail.forEach(([x, y], i) => {
      c.globalAlpha = (i / this.trail.length) * 0.35;
      disc(c, x, y, BALL_R * (0.4 + (0.6 * i) / this.trail.length), light);
    });
    c.globalAlpha = 1;
    for (const b of s.balls) {
      disc(c, b.x, b.y, BALL_R + 5, `${light}33`);
      const turn = s.held === null ? Math.atan2(b.vy, b.vx) + Math.PI / 2 : 0;
      phage(c, b.x, b.y, 1.15, light, turn);
    }
  }

  /** La pala: un portaobjetos con el fago elegido, en color y en forma. */
  private pad(): void {
    const { c, s } = this;
    const [fill, light, dark] = COLOR[s.host];
    const half = padHalf(s);
    c.save();
    c.translate(s.x, PAD_Y + (this.bump > 0 ? 4 : 0));
    c.fillStyle = '#07151c';
    c.beginPath();
    c.roundRect(-half, 3, half * 2, PAD_H + 2, 9);
    c.fill();
    c.fillStyle = '#f7f5fd';
    c.beginPath();
    c.roundRect(-half, 0, half * 2, PAD_H, 9);
    c.fill();
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(-half + 4, 3, half * 2 - 8, PAD_H - 6, 6);
    c.fill();
    if (s.cocktail > 0) {
      // El cóctel lleva de todas, y se va gastando.
      const wide = (half * 2 - 8) / 3;
      HOSTS.forEach((k, i) => {
        c.fillStyle = COLOR[k][0];
        c.fillRect(-half + 4 + wide * i, 3, wide, PAD_H - 6);
      });
      c.fillStyle = '#ffffff';
      c.fillRect(-half + 4, PAD_H + 6, ((half * 2 - 8) * s.cocktail) / COCKTAIL_S, 4);
    } else {
      c.translate(0, PAD_H / 2);
      disc(c, 0, 0, 15, dark);
      c.scale(0.55, 0.55);
      this.body(s.host, COLOR[s.host], light, 0);
    }
    c.restore();
  }

  /** El cuerpo de cada especie, sin cara. */
  private body(kind: Host, [fill, light, dark]: Tint, belly = fill, wag = this.s.t): void {
    const { c } = this;
    if (kind === 'coccus') {
      disc(c, 0, 1, 19, dark);
      disc(c, 0, 0, 16.5, belly);
      disc(c, -6, -7, 3.5, light);
      return;
    }
    const wide = kind === 'rod' ? 14 : 10.5;
    if (kind === 'runner') {
      c.strokeStyle = fill;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-19, 0);
      for (let i = 1; i <= 4; i++) c.lineTo(-19 - i * 3, Math.sin(i * 1.4 - wag * 12) * 4);
      c.stroke();
    }
    pill(c, 22, wide + 2.5, dark);
    pill(c, 19.5, wide, belly);
    c.save();
    c.translate(-6, -wide * 0.55);
    pill(c, 7, 2.2, light);
    c.restore();
  }

  private cell(cell: Cell): void {
    const { c, s } = this;
    const tint = cell.bald ? BALD : COLOR[cell.kind];
    const sick = cell.sick >= 0;
    const swell = sick ? 1 + (cell.sick / LATENT_S) * 0.3 : 1;
    const sway = this.calm ? 0 : Math.sin(s.t * 2 + cell.id) * 1.4;
    c.save();
    c.translate(cell.x, cell.y + sway);
    c.scale(swell, swell);
    if (!cell.bald) {
      // Los receptores: por ahí entra el fago.
      c.strokeStyle = tint[1];
      c.lineWidth = 2.5;
      c.beginPath();
      if (cell.kind === 'coccus')
        for (let i = 0; i < 9; i++) {
          const a = (i * TAU) / 9;
          c.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
          c.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
        }
      else {
        const wide = cell.kind === 'rod' ? 15 : 12;
        for (let i = -2; i <= 2; i++)
          for (const e of [-1, 1]) {
            c.moveTo(i * 6, e * wide);
            c.lineTo(i * 6.6, e * (wide + 6));
          }
      }
      c.stroke();
    }
    this.body(cell.kind, tint, sick || cell.hit > 0 ? tint[1] : tint[0]);
    if (cell.coat) {
      c.fillStyle = '#d5f0f04d';
      c.strokeStyle = '#d5f0f0';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-25, -22, 50, 44, 20);
      c.fill();
      c.stroke();
    }
    if (cell.bald) {
      c.strokeStyle = '#ffffffcc';
      c.lineWidth = 2.5;
      c.setLineDash([5, 5]);
      c.beginPath();
      c.roundRect(-25, -21, 50, 42, 20);
      c.stroke();
      c.setLineDash([]);
    }
    face(c, 0.75, sick ? 'sick' : cell.bald ? 'cross' : 'calm');
    c.restore();
  }

  /** La biopelícula: su color y la forma del centro dicen qué especie asoma. */
  private film(f: Film): void {
    const { c } = this;
    const [fill, light, dark] = COLOR[f.kind];
    c.save();
    c.translate(f.x, f.y);
    for (const [k, ink] of [
      [1.08, dark],
      [1, f.hit > 0 ? '#ffffff' : fill],
    ] as const) {
      c.fillStyle = ink;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i * TAU) / 40;
        const r = f.r * k * (1 + Math.sin(a * 6 + (this.calm ? 0 : f.t * 2)) * 0.06);
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.fill();
    }
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7 + 0.3;
      c.save();
      c.translate(Math.cos(a) * 40, Math.sin(a) * 40);
      c.rotate(a);
      c.scale(0.42, 0.42);
      this.body(f.kind, [light, '#ffffff', dark], light, 0);
      c.restore();
    }
    face(c, 2.2);
    c.fillStyle = '#ffffff33';
    c.fillRect(-60, -82, 120, 9);
    c.fillStyle = '#ffb13b';
    c.fillRect(-60, -82, (120 * f.hp) / f.max, 9);
    c.restore();
  }

  private drop(x: number, y: number, kind: LysisDrop): void {
    const { c } = this;
    disc(c, x, y, 23, '#ffffff40');
    disc(c, x, y, 18, '#ffffff');
    if (kind === 'phages') {
      for (const e of [-1, 1]) phage(c, x + e * 6.5, y - 1, 0.62, '#1b4452');
    } else if (kind === 'wide') {
      c.strokeStyle = '#1b4452';
      c.lineWidth = 3.4;
      c.lineCap = c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(x - 11, y);
      c.lineTo(x + 11, y);
      for (const e of [-1, 1]) {
        c.moveTo(x + e * 6, y - 5);
        c.lineTo(x + e * 11, y);
        c.lineTo(x + e * 6, y + 5);
      }
      c.stroke();
    } else HOSTS.forEach((k, i) => disc(c, x + (i - 1) * 8, y + (i % 2 ? -5 : 4), 5.5, COLOR[k][0]));
  }
}
