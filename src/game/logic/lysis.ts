// «Lisis»: rompeladrillos con bacteriófagos. Reglas puras. El fago rebota en la pala y revienta la colonia. Los números
// son diseño de juego; de verdad es que cada fago solo entra en su especie, que al reventar una bacteria salen fagos
// que infectan a las de al lado, que la cápsula estorba, que algunas pierden el receptor y ya no entra ninguno de los
// que lo usaban, y que por eso se estudian en cócteles que buscan receptores distintos.

import { Rng } from '../../engine/rng';

/** El campo, en unidades propias: el origen está arriba a la izquierda. */
export const FIELD_W = 520;
export const FIELD_H = 760;
export const PAD_Y = FIELD_H - 56;
export const PAD_H = 18;
export const BALL_R = 9;
/** Si la colonia baja hasta aquí, se pierde un fago. */
export const LINE_Y = PAD_Y - 74;
export const MAX_LIVES = 4;
export const WIDE_S = 12;
export const COCKTAIL_S = 7;
const MAX_BALLS = 9;
const COLS = 9;
const GAP_X = 54;
const GAP_Y = 50;
const FIRST_Y = 46;
/** Lo que tarda en reventar una infectada. */
export const LATENT_S = 0.16;
const VIRION_V = 330;
const VIRION_LIFE = 0.24;
const MAX_LINK = 12;
const COMBO_S = 1.8;
const LAUNCH_S = 2.6;

export type Host = 'coccus' | 'rod' | 'runner';
export const HOSTS: readonly Host[] = ['coccus', 'rod', 'runner'];
export type LysisDrop = 'phages' | 'wide' | 'cocktail';

export interface Cell {
  id: number;
  kind: Host;
  x: number;
  y: number;
  r: number;
  /** Con cápsula: el primer golpe solo se la quita. */
  coat: boolean;
  /** Sin receptor: solo el cóctel puede con ella. */
  bald: boolean;
  /** Segundos desde que se infectó; −1 si no lo está. */
  sick: number;
  /** Eslabón de la cadena. */
  link: number;
  hit: number;
  /** Ángulo con el que gira alrededor de la biopelícula, si la hay. */
  orbit: number | null;
}
export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Segundos sin tocar la pala. */
  lost: number;
}
export interface Virion {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: Host;
  link: number;
}
export interface Film {
  x: number;
  y: number;
  r: number;
  hp: number;
  max: number;
  /** La especie que asoma: cambia con cada golpe. */
  kind: Host;
  hit: number;
  t: number;
  breed: number;
}
export type LysisBeat =
  | { type: 'launch' | 'pad' | 'swap' }
  | { type: 'infect' | 'nope' | 'strip' | 'film'; x: number; y: number }
  | { type: 'burst'; x: number; y: number; kind: Host; points: number; link: number }
  | { type: 'filmDown'; x: number; y: number; points: number }
  | { type: 'pickup'; kind: LysisDrop }
  | { type: 'lost'; why: 'fall' | 'line' }
  | { type: 'clear' }
  | { type: 'plate'; plate: number }
  | { type: 'over' };
export interface LysisControls {
  /** Moverse, entre −1 y 1; o ir hacia un punto. */
  mx: number;
  to: number | null;
  /** El fago elegido. */
  host: Host;
  /** Solo en el paso en que se pulsa. */
  launch: boolean;
}
export interface LysisState {
  rng: Rng;
  t: number;
  over: boolean;
  plate: number;
  /** Pausa al pasar de placa. */
  rest: number;
  lives: number;
  score: number;
  combo: number;
  comboT: number;
  /** La cadena más larga de la partida. */
  longest: number;
  /** Rebotes contra una especie que no era la suya. */
  wrong: number;
  /** Rebotes contra las que no tienen receptor. */
  slips: number;
  host: Host;
  x: number;
  /** Segundos que quedan de pala ancha y de cóctel. */
  wide: number;
  cocktail: number;
  speed: number;
  /** El fago espera pegado a la pala, y desde cuándo. */
  held: number | null;
  /** Bacterias con las que empezó la placa. */
  total: number;
  cells: Cell[];
  balls: Ball[];
  virions: Virion[];
  drops: { x: number; y: number; kind: LysisDrop }[];
  film: Film | null;
  ids: number;
}

export interface PlateSetup {
  kinds: number;
  rows: number;
  bald: number;
  coat: number;
  creep: number;
  film: boolean;
}
export function plateOf(n: number): PlateSetup {
  return {
    kinds: n === 1 ? 1 : n < 5 ? 2 : 3,
    rows: Math.min(8, 4 + Math.ceil(n / 2)),
    bald: n < 4 ? 0 : Math.min(0.16, 0.05 + n * 0.01),
    coat: n < 3 ? 0 : Math.min(0.4, n * 0.04),
    creep: n < 2 ? 0 : Math.min(6, 1 + n * 0.35),
    film: n % 5 === 0,
  };
}
/** Las especies que hay en juego en una placa: son los fagos que se pueden elegir. */
export const hostsOf = (n: number): readonly Host[] => HOSTS.slice(0, plateOf(n).kinds);
export const padHalf = (s: LysisState): number => (s.wide > 0 ? 80 : 50);
export const lysisMult = (s: LysisState): number => Math.min(5, 1 + Math.floor(s.combo / 8));
/** Las que faltan para limpiar la placa: las que no tienen receptor no cuentan. */
export const remaining = (s: LysisState): number =>
  s.film ? s.film.hp : s.cells.reduce((n, c) => n + (c.bald ? 0 : 1), 0);

/** Los dibujos que forman las colonias. */
const SHAPES: readonly ((c: number, r: number, rows: number) => boolean)[] = [
  () => true,
  (c, r) => Math.abs(c - 4) + r * 0.6 < 5,
  (c) => c % 3 !== 1,
  (c, r) => (c + r) % 2 === 0 || r < 2,
  (c, r, rows) => r === 0 || r === rows - 1 || c < 2 || c > 6 || (c === 4 && r > 1),
  (c, r, rows) => Math.abs(c - 4) / 4.6 + Math.abs(r - (rows - 1) / 2) / (rows * 0.62) <= 1,
  (c, r) => (c + Math.floor(r / 2) * 2) % 5 !== 0,
];

export function addCell(
  s: LysisState,
  kind: Host,
  x: number,
  y: number,
  extra: Partial<Pick<Cell, 'bald' | 'coat' | 'orbit'>> = {},
): Cell {
  const cell: Cell = {
    id: ++s.ids,
    kind,
    x,
    y,
    r: 21,
    coat: false,
    bald: false,
    sick: -1,
    link: 0,
    hit: 0,
    orbit: null,
    ...extra,
  };
  s.cells.push(cell);
  return cell;
}

function hold(s: LysisState): void {
  s.held = 0;
  s.balls = [{ x: s.x, y: PAD_Y - BALL_R - 1, vx: 0, vy: 0, lost: 0 }];
}

function setPlate(s: LysisState, n: number): void {
  const p = plateOf(n);
  s.plate = n;
  s.speed = Math.min(500, 375 + n * 10);
  s.cells = [];
  s.virions = [];
  s.drops = [];
  s.film = null;
  if (!hostsOf(n).includes(s.host)) s.host = 'coccus';
  hold(s);
  if (p.film) {
    const hp = 6 + Math.floor(n / 5) * 3;
    s.film = {
      x: FIELD_W / 2,
      y: 215,
      r: 56,
      hp,
      max: hp,
      kind: HOSTS[s.rng.int(p.kinds)]!,
      hit: 0,
      t: 0,
      breed: 5,
    };
    for (let i = 0; i < 9; i++)
      addCell(s, HOSTS[Math.floor(i / 3) % p.kinds]!, 0, 0, { orbit: (i * Math.PI * 2) / 9 });
    turn(s, 0);
    s.total = hp;
    return;
  }
  const shape = SHAPES[(n - 1) % SHAPES.length]!;
  // Cada especie crece en manchas, que es lo que da para una cadena.
  const spots = Array.from({ length: p.kinds * 2 }, (_, i) => ({
    c: s.rng.next() * (COLS - 1),
    r: s.rng.next() * (p.rows - 1),
    kind: HOSTS[i % p.kinds]!,
  }));
  for (let r = 0; r < p.rows; r++)
    for (let c = 0; c < COLS; c++) {
      if (!shape(c, r, p.rows)) continue;
      const near = spots.reduce((a, b) =>
        Math.hypot(b.c - c, b.r - r) < Math.hypot(a.c - c, a.r - r) ? b : a,
      );
      const bald = s.rng.next() < p.bald;
      addCell(s, near.kind, FIELD_W / 2 + (c - (COLS - 1) / 2) * GAP_X, FIRST_Y + r * GAP_Y, {
        bald,
        coat: !bald && s.rng.next() < p.coat,
      });
    }
  s.total = remaining(s);
}

export function newLysis(seed: number): LysisState {
  const s: LysisState = {
    rng: Rng.from(seed, 'lysis'),
    t: 0,
    over: false,
    plate: 0,
    rest: 0,
    lives: 3,
    score: 0,
    combo: 0,
    comboT: 0,
    longest: 0,
    wrong: 0,
    slips: 0,
    host: 'coccus',
    x: FIELD_W / 2,
    wide: 0,
    cocktail: 0,
    speed: 0,
    held: null,
    total: 1,
    cells: [],
    balls: [],
    virions: [],
    drops: [],
    film: null,
    ids: 0,
  };
  setPlate(s, 1);
  return s;
}

/** Si ese fago entra en esa bacteria. */
export const enters = (s: LysisState, c: Pick<Cell, 'kind' | 'bald'>): boolean =>
  s.cocktail > 0 || (!c.bald && c.kind === s.host);

function infect(s: LysisState, c: Cell, link: number, out: LysisBeat[]): void {
  if (c.coat) {
    c.coat = false;
    c.hit = 0.15;
    out.push({ type: 'strip', x: c.x, y: c.y });
    return;
  }
  c.sick = 0;
  c.link = link;
  s.longest = Math.max(s.longest, link);
  if (link === 1) out.push({ type: 'infect', x: c.x, y: c.y });
}

/** Rebota contra un círculo, si iba hacia él; nunca en horizontal, que no volvería. */
function bounce(s: LysisState, b: Ball, x: number, y: number, r: number, jitter: number): void {
  const d = Math.hypot(b.x - x, b.y - y) || 1;
  const [nx, ny] = [(b.x - x) / d, (b.y - y) / d];
  b.x = x + nx * (r + BALL_R + 0.5);
  b.y = y + ny * (r + BALL_R + 0.5);
  const into = b.vx * nx + b.vy * ny;
  if (into < 0) {
    b.vx -= 2 * into * nx;
    b.vy -= 2 * into * ny;
  }
  aimBall(s, b, Math.atan2(b.vy, b.vx) + (s.rng.next() - 0.5) * jitter);
}
function aimBall(s: LysisState, b: Ball, angle: number): void {
  b.vx = Math.cos(angle) * s.speed;
  b.vy = Math.sin(angle) * s.speed;
  const min = s.speed * 0.28;
  if (Math.abs(b.vy) >= min) return;
  b.vy = b.vy < 0 ? -min : min;
  b.vx = Math.sign(b.vx || 1) * Math.sqrt(s.speed ** 2 - min ** 2);
}

function award(s: LysisState, base: number): number {
  s.combo++;
  s.comboT = COMBO_S;
  const points = base * lysisMult(s);
  s.score += points;
  return points;
}

function burst(s: LysisState, c: Cell, out: LysisBeat[]): void {
  c.r = 0;
  const points = award(s, 10 * c.link);
  out.push({ type: 'burst', x: c.x, y: c.y, kind: c.kind, points, link: c.link });
  if (c.link < MAX_LINK) {
    const from = s.rng.next() * Math.PI * 2;
    for (let i = 0; i < 2; i++) {
      const a = from + i * Math.PI * (0.6 + s.rng.next() * 0.8);
      s.virions.push({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * VIRION_V,
        vy: Math.sin(a) * VIRION_V,
        life: VIRION_LIFE,
        kind: c.kind,
        link: c.link + 1,
      });
    }
  }
  if (s.rng.next() < 0.085 && s.drops.length < 3) {
    const roll = s.rng.next();
    s.drops.push({ x: c.x, y: c.y, kind: roll < 0.42 ? 'phages' : roll < 0.72 ? 'wide' : 'cocktail' });
  }
}

/** Las hijas de la biopelícula giran a su alrededor. */
function turn(s: LysisState, dt: number): void {
  const f = s.film;
  if (!f) return;
  for (const c of s.cells) {
    if (c.orbit === null) continue;
    c.orbit += dt * 0.55;
    c.x = f.x + Math.cos(c.orbit) * 116;
    c.y = f.y + Math.sin(c.orbit) * 116;
  }
}

function hitFilm(s: LysisState, f: Film, out: LysisBeat[]): boolean {
  if (s.cocktail <= 0 && f.kind !== s.host) return false;
  // Un golpe cada vez: con el cóctel no se vacía de una pasada.
  if (f.hit > 0) return true;
  f.hp--;
  f.hit = 0.18;
  const others = hostsOf(s.plate).filter((k) => k !== f.kind);
  f.kind = others[s.rng.int(others.length)]!;
  award(s, 25);
  out.push({ type: 'film', x: f.x, y: f.y });
  if (f.hp > 0) return true;
  const points = award(s, 500);
  out.push({ type: 'filmDown', x: f.x, y: f.y, points });
  s.film = null;
  s.cells = [];
  s.lives = Math.min(MAX_LIVES, s.lives + 1);
  return true;
}

function lose(s: LysisState, why: 'fall' | 'line', out: LysisBeat[]): void {
  s.lives--;
  s.combo = 0;
  s.wide = s.cocktail = 0;
  s.drops = [];
  out.push({ type: 'lost', why });
  if (s.lives <= 0) {
    s.over = true;
    s.balls = [];
    out.push({ type: 'over' });
  } else hold(s);
}

function moveBall(s: LysisState, b: Ball, dt: number, out: LysisBeat[]): void {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.x < BALL_R) [b.x, b.vx] = [BALL_R, Math.abs(b.vx)];
  if (b.x > FIELD_W - BALL_R) [b.x, b.vx] = [FIELD_W - BALL_R, -Math.abs(b.vx)];
  if (b.y < BALL_R) [b.y, b.vy] = [BALL_R, Math.abs(b.vy)];

  const half = padHalf(s);
  if (b.vy > 0 && b.y > PAD_Y - BALL_R && b.y < PAD_Y + PAD_H && Math.abs(b.x - s.x) < half + BALL_R) {
    // Según dónde da, sale más o menos de lado: así se apunta.
    const off = Math.max(-1, Math.min(1, (b.x - s.x) / half));
    s.speed = Math.min(620, s.speed + 3);
    b.y = PAD_Y - BALL_R;
    b.lost = 0;
    aimBall(s, b, -Math.PI / 2 + off * 1.05);
    out.push({ type: 'pad' });
    return;
  }

  const f = s.film;
  if (f && Math.hypot(b.x - f.x, b.y - f.y) < f.r + BALL_R) {
    if (!hitFilm(s, f, out)) {
      s.wrong++;
      out.push({ type: 'nope', x: b.x, y: b.y });
    }
    bounce(s, b, f.x, f.y, f.r, 0.2);
    return;
  }
  for (const c of s.cells) {
    if (c.sick >= 0 || Math.hypot(b.x - c.x, b.y - c.y) > c.r + BALL_R) continue;
    if (enters(s, c)) {
      if (s.cocktail > 0) c.coat = false;
      infect(s, c, 1, out);
      // Con el cóctel no rebota: atraviesa la colonia.
      if (s.cocktail > 0) continue;
      bounce(s, b, c.x, c.y, c.r, 0.05);
    } else {
      c.hit = 0.12;
      if (c.bald) s.slips++;
      else s.wrong++;
      out.push({ type: 'nope', x: b.x, y: b.y });
      bounce(s, b, c.x, c.y, c.r, 0.3);
    }
    return;
  }
}

/** Avanza `dt` segundos (como mucho, una vigésima). */
export function stepLysis(s: LysisState, c: LysisControls, dt: number): LysisBeat[] {
  const out: LysisBeat[] = [];
  if (s.over) return out;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.wide = Math.max(0, s.wide - dt);
  s.comboT -= dt;
  if (s.comboT <= 0) s.combo = 0;
  if (c.host !== s.host && hostsOf(s.plate).includes(c.host)) {
    s.host = c.host;
    out.push({ type: 'swap' });
  }

  const half = padHalf(s);
  if (c.to !== null) {
    const d = c.to - s.x;
    s.x += Math.sign(d) * Math.min(Math.abs(d), 1500 * dt);
  } else s.x += Math.max(-1, Math.min(1, c.mx)) * 560 * dt;
  s.x = Math.max(half, Math.min(FIELD_W - half, s.x));

  if (s.rest > 0) {
    s.rest -= dt;
    if (s.held !== null) s.balls[0]!.x = s.x;
    if (s.rest <= 0) {
      setPlate(s, s.plate + 1);
      out.push({ type: 'plate', plate: s.plate });
    }
    return out;
  }

  if (s.held !== null) {
    s.held += dt;
    s.balls[0]!.x = s.x;
    if (c.launch || s.held > LAUNCH_S) {
      s.held = null;
      aimBall(s, s.balls[0]!, -Math.PI / 2 + (s.rng.next() < 0.5 ? -0.35 : 0.35));
      out.push({ type: 'launch' });
    }
  } else {
    s.cocktail = Math.max(0, s.cocktail - dt);
    // A trozos cortos, para que no atraviese nada por ir deprisa.
    const steps = Math.ceil((s.speed * dt) / 7);
    for (let i = 0; i < steps; i++) for (const b of s.balls) moveBall(s, b, dt / steps, out);
    for (const b of s.balls) {
      b.lost += dt;
      // Si lleva mucho dando vueltas entre las que no puede romper, cambia de rumbo.
      if (b.lost > 9) {
        b.lost = 5;
        aimBall(s, b, Math.PI / 2 + (s.rng.next() - 0.5));
      }
    }
  }

  for (const v of s.virions) {
    v.life -= dt;
    v.x += v.vx * dt;
    v.y += v.vy * dt;
    for (const cell of s.cells) {
      if (cell.kind !== v.kind || cell.bald || cell.sick >= 0) continue;
      if (Math.hypot(cell.x - v.x, cell.y - v.y) > cell.r) continue;
      v.life = 0;
      infect(s, cell, v.link, out);
      break;
    }
  }
  s.virions = s.virions.filter((v) => v.life > 0);

  const f = s.film;
  if (f) {
    f.t += dt;
    f.hit = Math.max(0, f.hit - dt);
    f.x = FIELD_W / 2 + Math.sin(f.t * 0.6) * 112;
    f.breed -= dt;
    if (f.breed <= 0) {
      f.breed = 4;
      const kinds = hostsOf(s.plate);
      if (s.cells.length < 10)
        addCell(s, kinds[s.rng.int(kinds.length)]!, 0, 0, { orbit: s.rng.next() * Math.PI * 2 });
    }
    turn(s, dt);
  }
  const creep = f || s.held !== null ? 0 : plateOf(s.plate).creep * dt;
  for (const cell of s.cells) {
    cell.hit = Math.max(0, cell.hit - dt);
    if (cell.orbit === null) cell.y += creep;
    if (cell.sick < 0) continue;
    cell.sick += dt;
    if (cell.sick >= LATENT_S) burst(s, cell, out);
  }
  s.cells = s.cells.filter((k) => k.r > 0 && !(k.bald && k.y > LINE_Y));

  for (const d of s.drops) {
    d.y += 165 * dt;
    if (d.y < PAD_Y - 16 || d.y > PAD_Y + 26 || Math.abs(d.x - s.x) > padHalf(s) + 18) continue;
    d.y = Infinity;
    if (d.kind === 'wide') s.wide = WIDE_S;
    else if (d.kind === 'cocktail') s.cocktail = COCKTAIL_S;
    else
      for (const b of [...s.balls])
        for (const by of [-0.5, 0.5]) {
          if (s.balls.length >= MAX_BALLS) break;
          const twin = { ...b, lost: 0 };
          aimBall(s, twin, (s.held === null ? Math.atan2(b.vy, b.vx) : -Math.PI / 2) + by);
          if (s.held === null) s.balls.push(twin);
        }
    s.score += 50;
    out.push({ type: 'pickup', kind: d.kind });
  }
  s.drops = s.drops.filter((d) => d.y < FIELD_H + 20);

  // Limpia: también con un fago cayendo en ese momento.
  if (remaining(s) === 0) {
    s.score += 100 * s.plate;
    s.rest = 1.5;
    s.cells = s.cells.filter((k) => k.sick < 0);
    s.virions = [];
    s.drops = [];
    s.wide = s.cocktail = 0;
    hold(s);
    out.push({ type: 'clear' });
    return out;
  }
  s.balls = s.balls.filter((b) => b.y < FIELD_H + BALL_R);
  if (s.balls.length === 0) lose(s, 'fall', out);
  else if (s.cells.some((k) => !k.bald && k.orbit === null && k.y > LINE_Y)) {
    for (const k of s.cells) k.y -= GAP_Y * 4;
    lose(s, 'line', out);
  }
  return out;
}

export function lysisLesson(s: LysisState): 'bald' | 'host' | 'chain' {
  if (s.slips > 25) return 'bald';
  return s.plate >= 2 && s.wrong > 12 ? 'host' : 'chain';
}
