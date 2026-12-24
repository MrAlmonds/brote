// «Tinción de Gram»: matamarcianos en el torrente sanguíneo. Reglas puras: recibe lo que pide el jugador y avanza.
// Los números son diseño de juego, no epidemiología; lo que sí es de verdad es qué funciona contra qué: la
// vancomicina solo llega a las grampositivas, el aztreonam solo a las gramnegativas, el enterococo resistente a la
// vancomicina y la Klebsiella con KPC piden un antibiótico de reserva, y a una levadura no le hace nada ninguno.

import { Rng } from '../../engine/rng';

/** El vaso, en unidades propias: el origen está arriba a la izquierda. */
export const VESSEL_W = 520;
export const VESSEL_H = 760;
export const SHIP_R = 20;
export const NORMAL = 36.8;
/** Con esta fiebre se acaba. */
export const LIMIT = 40;
export const MAX_RESERVE = 3;
const COMBO_S = 2.4;
const CULTURE_S = 9;

export type Gram = 'pos' | 'neg';
export type GramKind = 'staph' | 'entero' | 'coli' | 'pseudo' | 'kleb' | 'yeast' | 'line';
export type GramDrop = 'culture' | 'reserve';
export interface Bug {
  id: number;
  kind: GramKind;
  x: number;
  y: number;
  /** Centro de su vaivén y desfase. */
  cx: number;
  seed: number;
  t: number;
  r: number;
  hp: number;
  max: number;
  resistant: boolean;
  hit: number;
  /** Segundos hasta que suelta algo (toxina o, en el catéter, bacterias). */
  drop: number;
}
export interface Bolt {
  x: number;
  y: number;
  gram: Gram;
  dead: boolean;
}
export type GramBeat =
  | { type: 'shot' }
  | { type: 'pop'; x: number; y: number; kind: GramKind; points: number }
  | { type: 'hit' | 'nope'; x: number; y: number; gram: Gram }
  | { type: 'leak' | 'hurt'; x: number; y: number }
  | { type: 'reserve'; needed: boolean }
  | { type: 'pickup'; kind: GramDrop }
  | { type: 'wave'; wave: number }
  | { type: 'over' };
export interface GramControls {
  /** Moverse, cada eje entre −1 y 1; o ir hacia un punto del vaso. */
  mx: number;
  my: number;
  to: readonly [number, number] | null;
  weapon: Gram;
  /** Solo en el paso en que se pulsa. */
  reserve: boolean;
}
interface Arrival {
  at: number;
  kind: GramKind;
  x: number;
  resistant: boolean;
}
export interface GramState {
  rng: Rng;
  t: number;
  over: boolean;
  wave: number;
  waveT: number;
  rest: number;
  queue: Arrival[];
  score: number;
  combo: number;
  comboT: number;
  temp: number;
  safe: number;
  reserve: number;
  reserveUsed: number;
  /** Dosis de reserva gastadas sin ninguna multirresistente delante. */
  wasted: number;
  /** Segundos de tratamiento dirigido que quedan. */
  culture: number;
  resistance: number;
  cooldown: number;
  x: number;
  y: number;
  bugs: Bug[];
  bolts: Bolt[];
  toxins: { x: number; y: number }[];
  pickups: { x: number; y: number; kind: GramDrop }[];
  /** Onda del antibiótico de reserva: su altura, de abajo arriba. */
  surge: { y: number; done: Set<number> } | null;
  misses: number;
  leaks: number;
  ids: number;
}

const BASE: Record<GramKind, { r: number; hp: number; speed: number; points: number }> = {
  staph: { r: 21, hp: 2, speed: 62, points: 10 },
  entero: { r: 19, hp: 2, speed: 74, points: 15 },
  coli: { r: 20, hp: 2, speed: 68, points: 10 },
  pseudo: { r: 18, hp: 2, speed: 104, points: 25 },
  kleb: { r: 27, hp: 6, speed: 46, points: 40 },
  yeast: { r: 26, hp: Infinity, speed: 58, points: 0 },
  line: { r: 80, hp: 60, speed: 0, points: 500 },
};
/** La oleada en la que se estrena cada una. */
export const GRAM_DEBUT: Partial<Record<number, GramKind>> = {
  1: 'staph',
  2: 'coli',
  3: 'pseudo',
  4: 'entero',
  5: 'line',
  6: 'kleb',
  7: 'yeast',
};

/** De qué color se tiñe. El catéter tiene de las dos, por turnos; una levadura no cuenta. */
export function gramOf(b: Pick<Bug, 'kind' | 't'>): Gram | null {
  if (b.kind === 'yeast') return null;
  if (b.kind === 'line') return Math.floor(b.t / 3.5) % 2 ? 'neg' : 'pos';
  return b.kind === 'staph' || b.kind === 'entero' ? 'pos' : 'neg';
}
/** Si ese antibiótico le hace algo. */
export const works = (b: Pick<Bug, 'kind' | 't' | 'resistant'>, gram: Gram): boolean =>
  gramOf(b) === gram && !b.resistant;

export function newGram(seed: number): GramState {
  return {
    rng: Rng.from(seed, 'gram'),
    t: 0,
    over: false,
    wave: 0,
    waveT: 0,
    rest: 0.8,
    queue: [],
    score: 0,
    combo: 0,
    comboT: 0,
    temp: NORMAL,
    safe: 0,
    reserve: 1,
    reserveUsed: 0,
    wasted: 0,
    culture: 0,
    resistance: 0.1,
    cooldown: 0,
    x: VESSEL_W / 2,
    y: VESSEL_H - 90,
    bugs: [],
    bolts: [],
    toxins: [],
    pickups: [],
    surge: null,
    misses: 0,
    leaks: 0,
    ids: 0,
  };
}

/** Quién llega en cada oleada, en qué formación y cuándo. */
export function gramWave(n: number, rng: Rng, resistance: number): Arrival[] {
  const pool: GramKind[] = ['staph'];
  if (n >= 2) pool.push('coli', 'coli');
  if (n >= 3) pool.push('staph', 'pseudo');
  if (n >= 4) pool.push('entero');
  if (n >= 6) pool.push('kleb');
  const debut = GRAM_DEBUT[n];
  const boss = n % 5 === 0;
  const out: Arrival[] = [];
  const squads = boss ? 1 : Math.min(11, 3 + Math.round(n * 0.8));
  const gap = Math.max(1.25, 3 - n * 0.16);
  let at = 0.3;
  if (boss) {
    out.push({ at: 0, kind: 'line', x: VESSEL_W / 2, resistant: false });
    at = 5;
  }
  for (let i = 0; i < squads; i++, at += gap) {
    const kind =
      i === 0 && debut && debut !== 'line' && debut !== 'yeast' ? debut : pool[rng.int(pool.length)]!;
    // Solo pueden venir multirresistentes el enterococo y la Klebsiella: son las que se ven en las plantas del juego.
    const resistant = (kind === 'entero' && n >= 6 && rng.next() < resistance * 2) || kind === 'kleb';
    const count = kind === 'kleb' ? 1 : Math.min(7, 3 + Math.floor(n / 3) + rng.int(2));
    const shape = kind === 'entero' ? 'column' : (['line', 'column', 'vee'] as const)[rng.int(3)]!;
    const mid = 110 + rng.next() * (VESSEL_W - 220);
    for (let k = 0; k < count; k++) {
      const off = k - (count - 1) / 2;
      const span = Math.min(64, (VESSEL_W - 80) / count);
      const left = Math.max(40, Math.min(VESSEL_W - 40 - span * (count - 1), mid - (span * (count - 1)) / 2));
      out.push({
        at: at + (shape === 'column' ? k * 0.5 : shape === 'vee' ? Math.abs(off) * 0.32 : 0),
        kind,
        x: shape === 'column' ? mid : left + k * span,
        resistant,
      });
    }
  }
  if (n >= 7)
    for (let i = 0; i < Math.min(4, n - 5); i++)
      out.push({
        at: 1 + rng.next() * at,
        kind: 'yeast',
        x: 60 + rng.next() * (VESSEL_W - 120),
        resistant: false,
      });
  return out.sort((a, b) => a.at - b.at);
}

export const gramMult = (s: GramState): number => Math.min(5, 1 + Math.floor(s.combo / 10));

export function addBug(s: GramState, kind: GramKind, x: number, y: number, resistant = false): Bug {
  const base = BASE[kind];
  const hp = kind === 'line' ? base.hp + s.wave * 7 : base.hp + (s.wave > 8 ? 1 : 0);
  const b: Bug = {
    id: ++s.ids,
    kind,
    x,
    y,
    cx: x,
    seed: s.rng.next() * 6,
    t: 0,
    r: base.r,
    hp,
    max: hp,
    resistant,
    hit: 0,
    drop: 1 + s.rng.next() * 3,
  };
  s.bugs.push(b);
  return b;
}

function heat(s: GramState, by: number, out: GramBeat[]): void {
  s.temp = Math.min(LIMIT, s.temp + by);
  if (s.temp < LIMIT || s.over) return;
  s.over = true;
  out.push({ type: 'over' });
}

function kill(s: GramState, b: Bug, out: GramBeat[]): void {
  b.hp = 0;
  s.combo++;
  s.comboT = COMBO_S;
  const points = BASE[b.kind].points * (b.resistant ? 2 : 1) * gramMult(s);
  s.score += points;
  out.push({ type: 'pop', x: b.x, y: b.y, kind: b.kind, points });
  if (b.kind === 'line')
    s.pickups.push({ x: b.x - 40, y: b.y, kind: 'reserve' }, { x: b.x + 40, y: b.y, kind: 'culture' });
  else if (s.rng.next() < 0.06)
    s.pickups.push({ x: b.x, y: b.y, kind: s.rng.next() < 0.35 ? 'reserve' : 'culture' });
}

/** Avanza `dt` segundos (como mucho, una vigésima). */
export function stepGram(s: GramState, c: GramControls, dt: number): GramBeat[] {
  const out: GramBeat[] = [];
  if (s.over) return out;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.safe = Math.max(0, s.safe - dt);
  s.culture = Math.max(0, s.culture - dt);
  s.comboT -= dt;
  if (s.comboT <= 0) s.combo = 0;

  s.waveT += dt;
  if (s.queue.length === 0 && s.bugs.length === 0) {
    s.rest -= dt;
    if (s.rest <= 0) {
      if (s.wave > 0) s.temp = Math.max(NORMAL, s.temp - 0.4);
      s.wave++;
      // Desde que llegan las multirresistentes, farmacia repone una dosis por oleada.
      if (s.wave > 5) s.reserve = Math.min(MAX_RESERVE, s.reserve + 1);
      s.waveT = 0;
      s.rest = 1.6;
      s.queue = gramWave(s.wave, s.rng, s.resistance);
      out.push({ type: 'wave', wave: s.wave });
    }
  }
  while (s.queue[0] && s.queue[0].at <= s.waveT) {
    const a = s.queue.shift()!;
    addBug(s, a.kind, a.x, a.kind === 'line' ? -90 : -30, a.resistant);
  }

  // La nave.
  const speed = 430;
  if (c.to) {
    const dx = c.to[0] - s.x;
    const dy = c.to[1] - s.y;
    const d = Math.hypot(dx, dy);
    const k = d > 0 ? Math.min(1, (speed * 1.7 * dt) / d) : 0;
    s.x += dx * k;
    s.y += dy * k;
  } else {
    const push = Math.max(1, Math.hypot(c.mx, c.my));
    s.x += (c.mx / push) * speed * dt;
    s.y += (c.my / push) * speed * dt;
  }
  s.x = Math.max(SHIP_R + 8, Math.min(VESSEL_W - SHIP_R - 8, s.x));
  s.y = Math.max(VESSEL_H * 0.45, Math.min(VESSEL_H - SHIP_R - 10, s.y));

  // Dispara sola: lo que se decide es dónde ponerse y con qué.
  s.cooldown -= dt;
  if (s.cooldown <= 0) {
    s.cooldown = 0.15;
    for (const e of [-9, 9]) s.bolts.push({ x: s.x + e, y: s.y - 24, gram: c.weapon, dead: false });
    out.push({ type: 'shot' });
  }

  if (c.reserve && s.reserve > 0 && !s.surge) {
    const needed = s.bugs.some((b) => b.resistant || b.kind === 'line');
    s.reserve--;
    s.reserveUsed++;
    if (!needed) {
      s.wasted++;
      s.resistance = Math.min(0.5, s.resistance + 0.12);
    }
    s.surge = { y: s.y, done: new Set() };
    out.push({ type: 'reserve', needed });
  }
  if (s.surge) {
    s.surge.y -= 900 * dt;
    for (const b of s.bugs) {
      if (b.hp <= 0 || b.y < s.surge.y || s.surge.done.has(b.id)) continue;
      s.surge.done.add(b.id);
      if (b.kind === 'yeast') out.push({ type: 'nope', x: b.x, y: b.y, gram: 'pos' });
      else {
        b.hp -= b.kind === 'line' ? 26 : b.hp;
        b.hit = 0.15;
        if (b.hp <= 0) kill(s, b, out);
      }
    }
    if (s.surge.y < -60) s.surge = null;
  }

  for (const p of s.bolts) {
    p.y -= 760 * dt;
    if (p.y < -20) p.dead = true;
    for (const b of s.bugs) {
      if (p.dead) break;
      if (b.hp <= 0 || Math.hypot(b.x - p.x, b.y - p.y) > b.r + 6) continue;
      p.dead = true;
      // Con el hemocultivo en la mano, cada disparo es el que toca.
      const ok = s.culture > 0 ? !b.resistant && b.kind !== 'yeast' : works(b, p.gram);
      if (!ok) {
        s.misses++;
        out.push({ type: 'nope', x: p.x, y: p.y, gram: p.gram });
        continue;
      }
      b.hp -= 1;
      b.hit = 0.09;
      if (b.hp <= 0) kill(s, b, out);
      else out.push({ type: 'hit', x: p.x, y: p.y, gram: p.gram });
    }
  }

  const haste = 1 + Math.min(0.9, (s.wave - 1) * 0.05);
  // Lo que sale del catéter se añade al acabar de recorrerlas.
  const born: Bug[] = [];
  for (const b of s.bugs) {
    if (b.hp <= 0) continue;
    b.t += dt;
    b.hit = Math.max(0, b.hit - dt);
    b.drop -= dt;
    if (b.kind === 'line') {
      b.y += (120 - b.y) * Math.min(1, dt * 1.4);
      b.x = VESSEL_W / 2 + Math.sin(b.t * 0.6) * 150;
      if (b.drop <= 0) {
        b.drop = Math.max(0.8, 1.7 - s.wave * 0.04);
        born.push({ ...b, id: ++s.ids, kind: gramOf(b) === 'pos' ? 'staph' : 'coli', y: b.y + 60 });
      }
    } else {
      b.y += BASE[b.kind].speed * haste * dt;
      const sway = b.kind === 'pseudo' ? 74 : b.kind === 'entero' ? 46 : 14;
      b.x = Math.max(
        b.r,
        Math.min(
          VESSEL_W - b.r,
          b.cx + Math.sin(b.t * (b.kind === 'pseudo' ? 3 : 1.7) + (b.kind === 'pseudo' ? 0 : b.seed)) * sway,
        ),
      );
      if (b.kind === 'pseudo' && b.drop <= 0 && b.y > 0 && b.y < VESSEL_H * 0.55) {
        b.drop = 3 + s.rng.next() * 2;
        s.toxins.push({ x: b.x, y: b.y });
      }
    }
    if (Math.hypot(b.x - s.x, b.y - s.y) < b.r + SHIP_R - 6 && s.safe <= 0) {
      s.safe = 1.4;
      s.combo = 0;
      if (b.kind !== 'yeast' && b.kind !== 'line') b.hp = 0;
      out.push({ type: 'hurt', x: s.x, y: s.y });
      heat(s, 0.4, out);
    } else if (b.y > VESSEL_H + b.r) {
      b.hp = 0;
      // La levadura pasa de largo: aquí no hay con qué darle, y basta con apartarse.
      if (b.kind === 'yeast') continue;
      s.leaks++;
      s.combo = 0;
      out.push({ type: 'leak', x: b.x, y: VESSEL_H });
      heat(s, b.kind === 'kleb' ? 0.45 : 0.2, out);
    }
  }
  for (const b of born) addBug(s, b.kind, b.x, b.y);
  for (const p of s.toxins) {
    p.y += 190 * dt;
    if (Math.hypot(p.x - s.x, p.y - s.y) > SHIP_R + 4 || s.safe > 0) continue;
    p.y = Infinity;
    s.safe = 1.4;
    s.combo = 0;
    out.push({ type: 'hurt', x: s.x, y: s.y });
    heat(s, 0.3, out);
  }
  for (const p of s.pickups) {
    p.y += 95 * dt;
    if (Math.hypot(p.x - s.x, p.y - s.y) > SHIP_R + 24) continue;
    p.y = Infinity;
    if (p.kind === 'culture') s.culture = CULTURE_S;
    else s.reserve = Math.min(MAX_RESERVE, s.reserve + 1);
    out.push({ type: 'pickup', kind: p.kind });
  }
  s.bugs = s.bugs.filter((b) => b.hp > 0);
  s.bolts = s.bolts.filter((p) => !p.dead);
  s.toxins = s.toxins.filter((p) => p.y < VESSEL_H + 20);
  s.pickups = s.pickups.filter((p) => p.y < VESSEL_H + 30);
  return out;
}

/** Qué se aprende al acabar, según cómo se ha jugado. */
export function gramLesson(s: GramState): 'wasted' | 'blind' | 'leaks' | 'start' {
  if (s.wasted >= 2) return 'wasted';
  if (s.wave < 3) return 'start';
  return s.misses > 60 + s.wave * 25 ? 'blind' : 'leaks';
}
