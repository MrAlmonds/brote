// «Zona de inhibición»: el arcade de los ordenadores del control. Reglas puras (sin lienzo ni teclado): recibe lo que
// pide el jugador y avanza. No toca la simulación. Los números son diseño de juego, no epidemiología; lo que sí es
// de verdad es quién gana a quién: el gel no hace nada a las esporas, el jabón las arrastra, el antibiótico solo mata
// a las sensibles (y deja sitio a las resistentes) y una biopelícula hay que frotarla.

import { Rng } from '../../engine/rng';

/** Radio de la placa y del disco que se maneja. */
export const DISH_R = 540;
export const DISC_R = 21;
export const MAX_LIVES = 4;
export const MAX_DOSES = 3;
/** Hasta dónde llega el halo de la dosis de antibiótico y lo que tarda. */
export const ZONE_R = 310;
const ZONE_S = 0.55;
/** Con más bacterias que esto, dejan de dividirse. */
const CROWD = 60;
const GERMINATES = 8;
/** A los tantos segundos llega la siguiente oleada, esté como esté la placa. */
const WAVE_S = 42;
const COMBO_S = 2.2;

export type Kind = 'coccus' | 'rod' | 'cdiff' | 'spore' | 'runner' | 'biofilm';
export type Weapon = 'gel' | 'soap';
export type Drop = 'dose' | 'gloves' | 'phage';

export interface Germ {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  max: number;
  /** Hacia dónde mira. */
  a: number;
  resistant: boolean;
  /** Segundos hasta que se divide (o, en la espora, hasta que germina; en la biopelícula, hasta que suelta crías). */
  split: number;
  /** Destello al recibir. */
  hit: number;
  /** Desfase propio, para que no se muevan a la vez. */
  seed: number;
}
export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: Weapon | 'phage';
}
export interface Pickup {
  x: number;
  y: number;
  kind: Drop;
  life: number;
}
/** Lo que ha pasado en este paso, para que se vea y suene. */
export type Beat =
  | { type: 'shot'; kind: Shot['kind'] }
  | { type: 'pop'; x: number; y: number; kind: Kind; resistant: boolean; points: number }
  | { type: 'hit' | 'nope'; x: number; y: number }
  | { type: 'plasmid'; x: number; y: number; tx: number; ty: number }
  | { type: 'zone'; x: number; y: number }
  | { type: 'hurt' | 'block'; x: number; y: number }
  | { type: 'pickup'; kind: Drop }
  | { type: 'wave'; wave: number }
  | { type: 'over' };

export interface Controls {
  /** Moverse y apuntar, cada eje entre −1 y 1. */
  mx: number;
  my: number;
  ax: number;
  ay: number;
  fire: boolean;
  weapon: Weapon;
  /** Solo en el paso en que se pulsa. */
  zone: boolean;
}

export interface Arcade {
  rng: Rng;
  t: number;
  over: boolean;
  wave: number;
  /** Pausa entre oleadas. */
  rest: number;
  /** Lo que dura ya esta: la siguiente no espera siempre a que la placa esté limpia. */
  waveT: number;
  queue: Kind[];
  next: number;
  score: number;
  combo: number;
  comboT: number;
  kills: number;
  lives: number;
  gloves: boolean;
  /** Tras un golpe, un momento sin que cuente otro. */
  safe: number;
  doses: number;
  dosesUsed: number;
  phage: number;
  phageCd: number;
  cooldown: number;
  /** Parte de las que llegan que ya son resistentes: sube con cada dosis y baja al pasar oleadas sin gastarla. */
  resistance: number;
  usedThisWave: boolean;
  x: number;
  y: number;
  a: number;
  zone: { x: number; y: number; t: number; done: Set<number> } | null;
  germs: Germ[];
  shots: Shot[];
  pickups: Pickup[];
  ids: number;
}

const BASE: Record<Kind, { r: number; hp: number; speed: number; points: number; split: number }> = {
  coccus: { r: 17, hp: 2, speed: 46, points: 10, split: 11 },
  rod: { r: 20, hp: 3, speed: 66, points: 20, split: 13 },
  cdiff: { r: 21, hp: 3, speed: 58, points: 25, split: 15 },
  spore: { r: 12, hp: 1.5, speed: 0, points: 15, split: GERMINATES },
  runner: { r: 17, hp: 2, speed: 118, points: 30, split: 17 },
  biofilm: { r: 74, hp: 46, speed: 20, points: 400, split: 3 },
};
/** La oleada en la que sale cada una por primera vez. */
export const FIRST_WAVE: Partial<Record<number, Kind>> = {
  1: 'coccus',
  2: 'rod',
  3: 'cdiff',
  4: 'runner',
  5: 'biofilm',
};

export function newArcade(seed: number): Arcade {
  return {
    rng: Rng.from(seed, 'arcade'),
    t: 0,
    over: false,
    wave: 0,
    rest: 0.6,
    waveT: 0,
    queue: [],
    next: 0,
    score: 0,
    combo: 0,
    comboT: 0,
    kills: 0,
    lives: MAX_LIVES,
    gloves: false,
    safe: 0,
    doses: 2,
    dosesUsed: 0,
    phage: 0,
    phageCd: 0,
    cooldown: 0,
    resistance: 0.08,
    usedThisWave: false,
    x: 0,
    y: 0,
    a: -Math.PI / 2,
    zone: null,
    germs: [],
    shots: [],
    pickups: [],
    ids: 0,
  };
}

/** Quién sale en cada oleada: cada una estrena a una especie y, cada cinco, una biopelícula. */
export function waveOf(n: number, rng: Rng): Kind[] {
  const list: Kind[] = [];
  const count = Math.min(70, 5 + Math.round(n * 2.6 + n * n * 0.12));
  const pool: Kind[] = ['coccus', 'coccus'];
  if (n >= 2) pool.push('rod', 'rod');
  if (n >= 3) pool.push('cdiff');
  if (n >= 4) pool.push('runner');
  for (let i = 0; i < count; i++) list.push(pool[rng.int(pool.length)]!);
  const debut = FIRST_WAVE[n];
  if (debut && debut !== 'biofilm') list[0] = debut;
  if (n % 5 === 0) list.unshift('biofilm');
  return list;
}

export const multiplier = (s: Arcade): number => Math.min(5, 1 + Math.floor(s.combo / 8));

export function spawn(s: Arcade, kind: Kind, x: number, y: number, resistant: boolean): Germ {
  const b = BASE[kind];
  const hp = kind === 'biofilm' ? b.hp + s.wave * 6 : b.hp * (1 + Math.max(0, s.wave - 3) * 0.08);
  const g: Germ = {
    id: ++s.ids,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    r: b.r,
    hp,
    max: hp,
    a: s.rng.next() * Math.PI * 2,
    resistant: resistant && kind !== 'spore' && kind !== 'biofilm',
    split: b.split * (0.8 + s.rng.next() * 0.5),
    hit: 0,
    seed: s.rng.next() * 100,
  };
  s.germs.push(g);
  return g;
}

function arrive(s: Arcade, kind: Kind): void {
  // Por el borde, pero nunca encima de quien juega.
  let a = s.rng.next() * Math.PI * 2;
  const r = DISH_R - 40;
  for (let i = 0; i < 6 && Math.hypot(Math.cos(a) * r - s.x, Math.sin(a) * r - s.y) < 300; i++)
    a = s.rng.next() * Math.PI * 2;
  spawn(s, kind, Math.cos(a) * r, Math.sin(a) * r, s.rng.next() < s.resistance);
}

function kill(s: Arcade, g: Germ, how: Shot['kind'] | 'zone', out: Beat[]): void {
  g.hp = 0;
  s.kills++;
  s.combo++;
  s.comboT = COMBO_S;
  const points = BASE[g.kind].points * (g.resistant ? 2 : 1) * multiplier(s);
  s.score += points;
  out.push({ type: 'pop', x: g.x, y: g.y, kind: g.kind, resistant: g.resistant, points });
  // C. difficile muere y deja la espora, salvo si se la lleva el jabón.
  if (g.kind === 'cdiff' && how !== 'soap') spawn(s, 'spore', g.x, g.y, false);
  if (g.kind === 'biofilm') {
    for (const [i, kind] of (['dose', 'gloves', 'phage'] as const).entries())
      s.pickups.push({ x: g.x + (i - 1) * 46, y: g.y, kind, life: 14 });
  } else if (s.rng.next() < 0.075) {
    const roll = s.rng.next();
    s.pickups.push({
      x: g.x,
      y: g.y,
      kind: roll < 0.4 ? 'dose' : roll < 0.75 ? 'gloves' : 'phage',
      life: 11,
    });
  }
}

/** Lo que quita cada cosa a cada bacteria. Cero: no le hace nada. */
export function damage(kind: Kind, by: Shot['kind']): number {
  if (by === 'gel') return kind === 'spore' ? 0 : kind === 'biofilm' ? 0.35 : 1;
  if (by === 'soap') return kind === 'biofilm' ? 1.6 : 0.75;
  return kind === 'spore' ? 0 : 1.5;
}

/** Avanza `dt` segundos (como mucho, una vigésima). */
export function stepArcade(s: Arcade, c: Controls, dt: number): Beat[] {
  const out: Beat[] = [];
  if (s.over) return out;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.safe = Math.max(0, s.safe - dt);
  s.comboT -= dt;
  if (s.comboT <= 0) s.combo = 0;

  // Oleadas.
  s.waveT += dt;
  const late = s.wave > 0 && s.waveT > WAVE_S;
  if (late || (s.queue.length === 0 && s.germs.length === 0)) {
    if (late) s.rest = 0;
    else if (s.rest <= 0) s.rest = 2.4;
    s.rest -= dt;
    if (s.rest <= 0) {
      if (s.wave > 0 && !s.usedThisWave) s.resistance = Math.max(0.08, s.resistance - 0.05);
      s.usedThisWave = false;
      s.wave++;
      s.waveT = 0;
      s.queue.push(...waveOf(s.wave, s.rng));
      s.next = 0;
      out.push({ type: 'wave', wave: s.wave });
    }
  } else if (s.queue.length > 0) {
    s.next -= dt;
    if (s.next <= 0) {
      arrive(s, s.queue.shift()!);
      s.next = Math.max(0.12, 0.95 - s.wave * 0.075);
    }
  }

  // El disco.
  const push = Math.hypot(c.mx, c.my);
  if (push > 0.08) {
    const k = (Math.min(1, push) / push) * 255 * dt;
    s.x += c.mx * k;
    s.y += c.my * k;
  }
  const far = Math.hypot(s.x, s.y);
  const rim = DISH_R - DISC_R - 6;
  if (far > rim) {
    s.x *= rim / far;
    s.y *= rim / far;
  }
  if (Math.hypot(c.ax, c.ay) > 0.15) s.a = Math.atan2(c.ay, c.ax);

  // Disparos.
  s.cooldown -= dt;
  if (c.fire && s.cooldown <= 0) {
    const soap = c.weapon === 'soap';
    s.cooldown = soap ? 0.17 : 0.13;
    for (const off of soap ? [-0.28, 0, 0.28] : [0]) {
      const a = s.a + off + (s.rng.next() - 0.5) * (soap ? 0.16 : 0.06);
      const v = soap ? 470 : 780;
      s.shots.push({
        x: s.x + Math.cos(s.a) * 28,
        y: s.y + Math.sin(s.a) * 28,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: soap ? 0.4 : 0.85,
        kind: c.weapon,
      });
    }
    out.push({ type: 'shot', kind: c.weapon });
  }

  // Los fagos: buscan solos, primero a las resistentes.
  if (s.phage > 0) {
    s.phage -= dt;
    s.phageCd -= dt;
    if (s.phageCd <= 0) {
      let best: Germ | null = null;
      let score = Infinity;
      for (const g of s.germs) {
        if (g.kind === 'spore') continue;
        const d = Math.hypot(g.x - s.x, g.y - s.y) - (g.resistant ? 400 : 0);
        if (d < score) [best, score] = [g, d];
      }
      if (best) {
        const a = Math.atan2(best.y - s.y, best.x - s.x);
        s.shots.push({
          x: s.x,
          y: s.y,
          vx: Math.cos(a) * 620,
          vy: Math.sin(a) * 620,
          life: 1.5,
          kind: 'phage',
        });
        s.phageCd = 0.26;
        out.push({ type: 'shot', kind: 'phage' });
      }
    }
  }

  // La dosis: un halo que crece. Las resistentes crecen dentro como si nada.
  if (c.zone && s.doses > 0 && !s.zone) {
    s.doses--;
    s.dosesUsed++;
    s.usedThisWave = true;
    s.resistance = Math.min(0.85, s.resistance + 0.12);
    s.zone = { x: s.x, y: s.y, t: 0, done: new Set() };
    out.push({ type: 'zone', x: s.x, y: s.y });
  }
  if (s.zone) {
    const z = s.zone;
    z.t += dt;
    const reach = ZONE_R * Math.min(1, z.t / ZONE_S);
    for (const g of s.germs) {
      if (z.done.has(g.id) || Math.hypot(g.x - z.x, g.y - z.y) > reach + g.r) continue;
      z.done.add(g.id);
      if (g.kind === 'spore' || g.resistant) out.push({ type: 'nope', x: g.x, y: g.y });
      else if (g.kind === 'biofilm') {
        g.hp -= 7;
        g.hit = 0.12;
        if (g.hp <= 0) kill(s, g, 'zone', out);
      } else kill(s, g, 'zone', out);
    }
    if (z.t > ZONE_S + 0.9) s.zone = null;
  }

  for (const p of s.shots) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'soap') {
      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.6 * dt;
    }
    if (Math.hypot(p.x, p.y) > DISH_R) p.life = 0;
    if (p.life <= 0) continue;
    for (const g of s.germs) {
      if (g.hp <= 0 || Math.hypot(g.x - p.x, g.y - p.y) > g.r + (p.kind === 'soap' ? 11 : 6)) continue;
      const hurt = damage(g.kind, p.kind);
      // Un fago pasa de largo de las esporas.
      if (p.kind === 'phage' && hurt === 0) continue;
      p.life = 0;
      if (hurt === 0) {
        out.push({ type: 'nope', x: g.x, y: g.y });
        break;
      }
      g.hp -= hurt;
      g.hit = 0.1;
      const shove = (p.kind === 'soap' ? 0.26 : 0.07) * (g.kind === 'biofilm' ? 0.08 : 1);
      g.vx += p.vx * shove;
      g.vy += p.vy * shove;
      if (g.hp <= 0) kill(s, g, p.kind, out);
      else out.push({ type: 'hit', x: p.x, y: p.y });
      break;
    }
  }

  moveGerms(s, dt, out);

  for (const p of s.pickups) {
    p.life -= dt;
    if (p.life <= 0 || Math.hypot(p.x - s.x, p.y - s.y) > DISC_R + 20) continue;
    p.life = 0;
    if (p.kind === 'dose') s.doses = Math.min(MAX_DOSES, s.doses + 1);
    else if (p.kind === 'gloves') s.gloves = true;
    else s.phage = 9;
    out.push({ type: 'pickup', kind: p.kind });
  }

  s.germs = s.germs.filter((g) => g.hp > 0);
  s.shots = s.shots.filter((p) => p.life > 0);
  s.pickups = s.pickups.filter((p) => p.life > 0);
  return out;
}

function moveGerms(s: Arcade, dt: number, out: Beat[]): void {
  const list = s.germs;
  const born: (() => void)[] = [];
  const haste = 1 + Math.min(1.1, (s.wave - 1) * 0.075);
  for (let i = 0; i < list.length; i++) {
    const g = list[i]!;
    if (g.hp <= 0) continue;
    g.hit = Math.max(0, g.hit - dt);
    const dx = s.x - g.x;
    const dy = s.y - g.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = BASE[g.kind].speed * haste;
    if (speed > 0) {
      // Cada una va hacia el disco con su manera de moverse.
      const sway =
        g.kind === 'runner' ? Math.sin(s.t * 3.1 + g.seed) * 1.15 : Math.sin(s.t * 1.3 + g.seed) * 0.5;
      const to = Math.atan2(dy, dx) + sway;
      const ease = Math.min(1, dt * 3);
      g.vx += (Math.cos(to) * speed - g.vx) * ease;
      g.vy += (Math.sin(to) * speed - g.vy) * ease;
      let turn = Math.atan2(g.vy, g.vx) - g.a;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      g.a += turn * Math.min(1, dt * 5);
    } else {
      g.vx *= 1 - Math.min(1, dt * 5);
      g.vy *= 1 - Math.min(1, dt * 5);
    }
    g.split -= dt;
    if (g.split <= 0) {
      g.split = BASE[g.kind].split * (0.9 + s.rng.next() * 0.4);
      if (g.kind === 'spore') {
        g.hp = 0;
        born.push(() => spawn(s, 'cdiff', g.x, g.y, false));
      } else if (list.length + born.length < CROWD) {
        const a = g.a + Math.PI / 2;
        const kind = g.kind === 'biofilm' ? (s.rng.next() < 0.4 ? 'runner' : 'coccus') : g.kind;
        const res = g.kind === 'biofilm' ? s.rng.next() < s.resistance : g.resistant;
        born.push(() => spawn(s, kind, g.x + Math.cos(a) * g.r, g.y + Math.sin(a) * g.r, res));
      }
    }
    for (let j = i + 1; j < list.length; j++) {
      const o = list[j]!;
      if (o.hp <= 0) continue;
      const ox = o.x - g.x;
      const oy = o.y - g.y;
      const gap = Math.hypot(ox, oy) || 1;
      const min = g.r + o.r;
      if (gap < min) {
        // Se apartan; la grande apenas se mueve.
        const k = ((min - gap) / gap) * 0.5;
        const share = g.r > 50 ? 0.05 : o.r > 50 ? 0.95 : 0.5;
        g.x -= ox * k * 2 * share;
        g.y -= oy * k * 2 * share;
        o.x += ox * k * 2 * (1 - share);
        o.y += oy * k * 2 * (1 - share);
      }
      // Conjugación: un bacilo resistente le pasa el plásmido al de al lado.
      if (
        g.kind === 'rod' &&
        o.kind === 'rod' &&
        g.resistant !== o.resistant &&
        gap < 70 &&
        s.rng.next() < dt * 0.5
      ) {
        const [from, to] = g.resistant ? [g, o] : [o, g];
        to.resistant = true;
        out.push({ type: 'plasmid', x: from.x, y: from.y, tx: to.x, ty: to.y });
      }
    }
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    const away = Math.hypot(g.x, g.y);
    const rim = DISH_R - g.r;
    if (away > rim) {
      g.x *= rim / away;
      g.y *= rim / away;
    }
    if (g.hp > 0 && s.safe <= 0 && !s.over && d < g.r + DISC_R - 4) {
      s.safe = 1.7;
      s.combo = 0;
      if (s.gloves) {
        s.gloves = false;
        out.push({ type: 'block', x: s.x, y: s.y });
      } else {
        s.lives--;
        out.push({ type: 'hurt', x: s.x, y: s.y });
        if (s.lives <= 0) {
          s.over = true;
          out.push({ type: 'over' });
        }
      }
      // Todo lo que rodea al disco sale despedido, para poder rehacerse.
      for (const o of list) {
        const ox = o.x - s.x;
        const oy = o.y - s.y;
        const od = Math.hypot(ox, oy) || 1;
        if (od > 190 || o.r > 50) continue;
        o.vx = (ox / od) * 420;
        o.vy = (oy / od) * 420;
      }
    }
  }
  for (const make of born) make();
}

/** Qué se aprende al acabar, según cómo se ha jugado. */
export function lessonOf(s: Arcade): 'resistance' | 'restraint' | 'spores' | 'start' {
  if (s.dosesUsed >= 3 && s.resistance >= 0.3) return 'resistance';
  if (s.wave < 3) return 'start';
  return s.germs.some((g) => g.kind === 'spore') ? 'spores' : 'restraint';
}
