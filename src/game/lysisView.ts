// «Lisis»: dibujo y mandos. Las reglas están en logic/lysis.ts. Cada especie tiene su forma además de su color, y a
// la que ha perdido el receptor se le ve: va sin pelos y con el borde discontinuo.

import { fit, type Cabinet, type Cue, type Frame, type Reading } from './cabinet';
import { disc, face, phage, pill, Sparks, TAU } from './germArt';
import {
  cellAt,
  LATENT_S,
  lysisLesson,
  newLysis,
  PLATE_R,
  PLATE_S,
  plateOf,
  stepLysis,
  type Cell,
  type Host,
  type LysisState,
} from './logic/lysis';

const COLOR: Record<Host, [fill: string, light: string, dark: string]> = {
  coccus: ['#f5b941', '#ffdf8a', '#a86a10'],
  rod: ['#ef6a86', '#ffb3c1', '#96284a'],
  runner: ['#3fcf9b', '#a4f2d3', '#0f6f55'],
};
const TOP = 92;
const BOTTOM = 24;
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

export class LysisCabinet implements Cabinet {
  private s: LysisState = newLysis(1);
  private readonly keys = new Set<string>();
  /** Dónde se apunta: con el ratón o con las flechas. Con el dedo no hay mira. */
  private aim: [number, number] | null = null;
  private tap: [number, number] | null = null;
  private readonly c: CanvasRenderingContext2D;
  private readonly sparks: Sparks;
  private w = 0;
  private h = 0;
  private scale = 1;
  private rings: { x: number; y: number; life: number; color: string }[] = [];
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
    const bars = this.h > 480 ? TOP + BOTTOM : 16;
    this.scale = Math.min(this.w - 16, this.h - bars) / ((PLATE_R + 26) * 2);
  }
  private get mid(): [number, number] {
    return [this.w / 2, this.h > 480 ? TOP + (this.h - TOP - BOTTOM) / 2 : this.h / 2];
  }

  reset(seed: number): void {
    this.s = newLysis(seed);
    this.warned.clear();
    this.rings = [];
    this.release();
  }
  release(): void {
    this.keys.clear();
    this.aim = this.tap = null;
  }
  key(key: string, down: boolean, repeat: boolean): boolean {
    if (key in WAYS) {
      if (down) {
        this.keys.add(key);
        this.aim ??= [0, 0];
      } else this.keys.delete(key);
      return true;
    }
    if (!down || (key !== ' ' && key !== 'enter')) return false;
    if (!repeat && this.aim) this.tap = [...this.aim];
    return true;
  }
  pointer(type: 'down' | 'move' | 'up', x: number, y: number, touch: boolean): void {
    const [cx, cy] = this.mid;
    const at: [number, number] = [(x - cx) / this.scale, (y - cy) / this.scale];
    this.aim = touch ? null : at;
    if (type === 'down') this.tap = at;
  }
  use(): void {}
  read(): Reading {
    const s = this.s;
    return {
      score: s.score,
      stage: s.plate,
      mult: 1,
      gauge: {
        share: Math.min(1, s.lysed / s.goal),
        danger: false,
        params: { value: Math.min(s.lysed, s.goal), of: s.goal },
      },
      ammo: s.phages,
      weapon: '',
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
      if (this.aim)
        for (const k of this.keys) {
          this.aim[0] = Math.max(-PLATE_R, Math.min(PLATE_R, this.aim[0] + WAYS[k]![0] * 330 * dt));
          this.aim[1] = Math.max(-PLATE_R, Math.min(PLATE_R, this.aim[1] + WAYS[k]![1] * 330 * dt));
        }
      const beats = stepLysis(s, this.tap, dt);
      this.tap = null;
      for (const b of beats) {
        if (b.type === 'infect') {
          this.rings.push({ x: b.x, y: b.y, life: 0.4, color: '#ffffff' });
          if (b.link === 1) cues.push('infect');
        } else if (b.type === 'burst') {
          this.sparks.burst(b.x, b.y, COLOR[b.kind][0], 7);
          this.sparks.text(b.x, b.y - 12, this.number(b.points), 13 + Math.min(10, b.link));
          this.rings.push({ x: b.x, y: b.y, life: 0.4, color: COLOR[b.kind][1] });
          cues.push({ chain: b.link });
        } else if (b.type === 'nope') {
          this.sparks.burst(b.x, b.y, '#a9b9c6', 8, 120);
          tip = 'bald';
          cues.push('nope');
        } else if (b.type === 'goal') {
          tip = 'goal';
          cues.push('gain');
        } else if (b.type === 'plate') {
          if (b.plate === 2) tip = 'host';
          else if (plateOf(b.plate).bald > 0) tip = this.once('newBald');
          cues.push('stage');
        } else cues.push('over');
      }
      if (s.left < 10 && s.lysed < s.goal && s.phages > 0) tip = this.once(`late`) ?? tip;
    }
    this.draw(dt);
    return { cues, tip, over: s.over };
  }

  private draw(dt: number): void {
    const { c, s } = this;
    c.fillStyle = '#0c2029';
    c.fillRect(0, 0, this.w, this.h);
    c.save();
    c.translate(...this.mid);
    c.scale(this.scale, this.scale);
    this.plate();
    for (const r of this.rings) {
      r.life -= dt;
      c.globalAlpha = Math.max(0, r.life / 0.4);
      c.strokeStyle = r.color;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(r.x, r.y, 18 + (0.4 - Math.max(0, r.life)) * 90, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    this.rings = this.rings.filter((r) => r.life > 0);
    const target = this.aim && s.phages > 0 ? cellAt(s, this.aim[0], this.aim[1]) : null;
    for (const cell of s.cells) this.cell(cell, cell === target);
    for (const p of s.flying) phage(c, p.x, p.y, 0.8, COLOR[p.kind][1], Math.atan2(p.vy, p.vx) - Math.PI / 2);
    if (this.aim) {
      const [x, y] = this.aim;
      c.strokeStyle = '#ffffffcc';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(x, y, 11, 0, TAU);
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4;
        c.moveTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
        c.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17);
      }
      c.stroke();
    }
    this.sparks.draw(c, dt);
    c.restore();
  }

  private plate(): void {
    const { c, s } = this;
    disc(c, 0, 9, PLATE_R + 22, '#07151c');
    disc(c, 0, 0, PLATE_R + 22, '#9fd3da');
    disc(c, 0, 0, PLATE_R + 14, '#d5f0f0');
    const agar = c.createRadialGradient(-100, -120, 40, 0, 0, PLATE_R);
    agar.addColorStop(0, '#2a5a66');
    agar.addColorStop(1, '#153642');
    c.fillStyle = agar;
    c.beginPath();
    c.arc(0, 0, PLATE_R + 6, 0, TAU);
    c.fill();
    // El tiempo de incubación corre por el borde de la placa.
    c.strokeStyle = s.left < 10 ? '#ff7f48' : '#2f98a0';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(0, 0, PLATE_R + 14, -Math.PI / 2, -Math.PI / 2 + (TAU * s.left) / PLATE_S);
    c.stroke();
  }

  private cell(cell: Cell, aimed: boolean): void {
    const { c, s } = this;
    const [fill, light, dark] = COLOR[cell.kind];
    const sick = cell.sick >= 0;
    const swell = sick ? 1 + (cell.sick / LATENT_S) * 0.45 : 1;
    const throb = sick && !this.calm ? 1 + Math.sin(cell.sick * 34) * 0.05 : 1;
    c.save();
    c.translate(cell.x, cell.y);
    if (aimed) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, cell.r + 13, 0, TAU);
      c.stroke();
    }
    c.scale(swell * throb, swell * throb);
    const round = cell.kind === 'coccus';
    const long = cell.kind === 'rod' ? 20 : 22;
    const wide = cell.kind === 'rod' ? 11 : 8.5;
    c.save();
    if (!round) c.rotate(cell.a);
    if (!cell.bald) {
      // Los receptores: por ahí entra el fago.
      c.strokeStyle = light;
      c.lineWidth = 2.5;
      c.beginPath();
      if (round)
        for (let i = 0; i < 9; i++) {
          const a = (i * TAU) / 9;
          c.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
          c.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
        }
      else
        for (let i = -2; i <= 2; i++)
          for (const e of [-1, 1]) {
            c.moveTo(i * 7, e * wide);
            c.lineTo(i * 7.6, e * (wide + 6));
          }
      c.stroke();
    }
    if (cell.kind === 'runner') {
      c.strokeStyle = fill;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-long, 0);
      for (let i = 1; i <= 6; i++) c.lineTo(-long - i * 4, Math.sin(i * 1.2 - s.t * 12) * 4);
      c.stroke();
    }
    if (round) {
      disc(c, 0, 1, 17, dark);
      disc(c, 0, 0, 14.5, sick ? light : fill);
      disc(c, -5, -6, 3.5, light);
    } else {
      pill(c, long + 2.5, wide + 2.5, dark);
      pill(c, long, wide, sick ? light : fill);
    }
    if (cell.bald) {
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.5;
      c.setLineDash([5, 5]);
      c.beginPath();
      if (round) c.arc(0, 0, 19, 0, TAU);
      else c.roundRect(-long - 5, -wide - 5, long * 2 + 10, wide * 2 + 10, wide + 5);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
    face(c, 0.68, sick ? 'sick' : 'calm');
    c.restore();
  }
}
