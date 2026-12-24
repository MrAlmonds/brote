// «Lisis»: reacciones en cadena con bacteriófagos. Reglas puras. Se infecta una bacteria, revienta y suelta fagos que
// buscan a las suyas. Los números son diseño de juego; de verdad es que cada fago solo entra en su especie, que
// necesita bacterias cerca para propagarse y que algunas han perdido el receptor y no se dejan.

import { Rng } from '../../engine/rng';

export const PLATE_R = 330;
/** Lo que tarda en reventar una infectada. */
export const LATENT_S = 0.85;
const PHAGE_V = 215;
const PHAGE_LIFE = 0.56;
const BURST = 7;
export const PLATE_S = 45;
export const MAX_PHAGES = 6;

export type Host = 'coccus' | 'rod' | 'runner';
export interface Cell {
  id: number;
  kind: Host;
  x: number;
  y: number;
  a: number;
  r: number;
  /** Sin receptor: ningún fago entra. */
  bald: boolean;
  divide: number;
  /** Segundos desde que se infectó; −1 si no lo está. */
  sick: number;
  /** Eslabón de la cadena. */
  link: number;
}
export interface Phage {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: Host;
  link: number;
}
export type LysisBeat =
  | { type: 'infect'; x: number; y: number; link: number }
  | { type: 'burst'; x: number; y: number; kind: Host; points: number; link: number }
  | { type: 'nope'; x: number; y: number }
  | { type: 'goal' }
  | { type: 'plate'; plate: number }
  | { type: 'over' };
export interface LysisState {
  rng: Rng;
  t: number;
  over: boolean;
  plate: number;
  /** Tiempo que queda para lanzar en esta placa. */
  left: number;
  /** Pausa al pasar de placa. */
  rest: number;
  phages: number;
  lysed: number;
  goal: number;
  /** La cadena más larga de la partida. */
  longest: number;
  score: number;
  cap: number;
  cells: Cell[];
  flying: Phage[];
  ids: number;
}

const HOSTS: readonly Host[] = ['coccus', 'rod', 'runner'];

export function plateOf(n: number): { cells: number; kinds: number; bald: number; share: number } {
  return {
    cells: Math.min(66, 26 + n * 4),
    kinds: n === 1 ? 1 : n < 5 ? 2 : 3,
    bald: n < 3 ? 0 : Math.min(0.3, 0.06 + n * 0.02),
    share: Math.min(0.72, 0.46 + n * 0.03),
  };
}

export function addCell(s: LysisState, kind: Host, x: number, y: number, bald = false): Cell {
  const cell: Cell = {
    id: ++s.ids,
    kind,
    x,
    y,
    a: s.rng.next() * Math.PI * 2,
    r: kind === 'coccus' ? 15 : 14,
    bald,
    divide: 7 + s.rng.next() * 9,
    sick: -1,
    link: 0,
  };
  s.cells.push(cell);
  return cell;
}

function setPlate(s: LysisState, n: number): void {
  const p = plateOf(n);
  s.plate = n;
  s.left = PLATE_S;
  s.phages = Math.min(MAX_PHAGES, s.phages + 3);
  s.lysed = 0;
  s.goal = Math.ceil(p.cells * p.share);
  s.cap = Math.round(p.cells * 1.35);
  s.cells = [];
  s.flying = [];
  for (let i = 0; i < p.cells; i++) {
    const r = Math.sqrt(s.rng.next()) * (PLATE_R - 30);
    const a = s.rng.next() * Math.PI * 2;
    addCell(s, HOSTS[i % p.kinds]!, Math.cos(a) * r, Math.sin(a) * r, s.rng.next() < p.bald);
  }
}

export function newLysis(seed: number): LysisState {
  const s: LysisState = {
    rng: Rng.from(seed, 'lysis'),
    t: 0,
    over: false,
    plate: 0,
    left: 0,
    rest: 0,
    phages: 0,
    lysed: 0,
    goal: 0,
    longest: 0,
    score: 0,
    cap: 0,
    cells: [],
    flying: [],
    ids: 0,
  };
  setPlate(s, 1);
  return s;
}

/** La bacteria que se tocaría ahí, si hay alguna cerca. */
export function cellAt(s: LysisState, x: number, y: number): Cell | null {
  let best: Cell | null = null;
  let near = 40;
  for (const c of s.cells) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (c.sick < 0 && d < near) [best, near] = [c, d];
  }
  return best;
}

function infect(s: LysisState, c: Cell, link: number, out: LysisBeat[]): void {
  c.sick = 0;
  c.link = link;
  s.longest = Math.max(s.longest, link);
  out.push({ type: 'infect', x: c.x, y: c.y, link });
}

export const settled = (s: LysisState): boolean => s.flying.length === 0 && s.cells.every((c) => c.sick < 0);

/** Avanza `dt` segundos. `at` es dónde se lanza un fago, solo en el paso en que se toca. */
export function stepLysis(s: LysisState, at: readonly [number, number] | null, dt: number): LysisBeat[] {
  const out: LysisBeat[] = [];
  if (s.over) return out;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  const won = s.lysed >= s.goal;
  if (!won) s.left = Math.max(0, s.left - dt);

  if (at && s.phages > 0 && s.left > 0 && !won) {
    const c = cellAt(s, at[0], at[1]);
    if (c) {
      s.phages--;
      if (c.bald) out.push({ type: 'nope', x: c.x, y: c.y });
      else infect(s, c, 1, out);
    }
  }

  for (const p of s.flying) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.x, p.y) > PLATE_R) p.life = 0;
    if (p.life <= 0) continue;
    for (const c of s.cells) {
      // De las que no son su especie, o han perdido el receptor, pasa de largo.
      if (c.kind !== p.kind || c.bald || c.sick >= 0 || Math.hypot(c.x - p.x, c.y - p.y) > c.r + 5) continue;
      p.life = 0;
      infect(s, c, p.link + 1, out);
      break;
    }
  }

  const born: Cell[] = [];
  for (const c of s.cells) {
    if (c.sick >= 0) {
      c.sick += dt;
      if (c.sick < LATENT_S) continue;
      c.r = 0;
      const before = s.lysed++;
      const points = 10 * Math.min(10, c.link);
      s.score += points;
      out.push({ type: 'burst', x: c.x, y: c.y, kind: c.kind, points, link: c.link });
      if (before + 1 === s.goal) out.push({ type: 'goal' });
      const turn = s.rng.next() * Math.PI * 2;
      for (let i = 0; i < BURST; i++) {
        const a = turn + (i * Math.PI * 2) / BURST;
        s.flying.push({
          x: c.x,
          y: c.y,
          vx: Math.cos(a) * PHAGE_V,
          vy: Math.sin(a) * PHAGE_V,
          life: PHAGE_LIFE,
          kind: c.kind,
          link: c.link,
        });
      }
      continue;
    }
    const v = c.kind === 'runner' ? 26 : c.kind === 'rod' ? 14 : 7;
    c.a += (s.rng.next() - 0.5) * dt * 6;
    c.x += Math.cos(c.a) * v * dt;
    c.y += Math.sin(c.a) * v * dt;
    const far = Math.hypot(c.x, c.y);
    if (far > PLATE_R - c.r - 4) {
      c.x *= (PLATE_R - c.r - 4) / far;
      c.y *= (PLATE_R - c.r - 4) / far;
      c.a = Math.atan2(-c.y, -c.x);
    }
    c.divide -= dt;
    if (c.divide <= 0) {
      c.divide = 9 + s.rng.next() * 9;
      if (s.cells.length + born.length < s.cap) born.push(c);
    }
  }
  s.cells = s.cells.filter((c) => c.r > 0);
  // Se apartan un poco: amontonadas no se sabría a cuál se toca.
  for (let i = 0; i < s.cells.length; i++)
    for (let j = i + 1; j < s.cells.length; j++) {
      const [a, b] = [s.cells[i]!, s.cells[j]!];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const gap = Math.hypot(dx, dy) || 1;
      if (gap > 34) continue;
      const k = (((34 - gap) / gap) * Math.min(1, dt * 5)) / 2;
      a.x -= dx * k;
      a.y -= dy * k;
      b.x += dx * k;
      b.y += dy * k;
    }
  s.flying = s.flying.filter((p) => p.life > 0);
  for (const c of born) {
    const a = c.a + Math.PI / 2;
    addCell(s, c.kind, c.x + Math.cos(a) * c.r * 1.6, c.y + Math.sin(a) * c.r * 1.6, c.bald);
  }

  if (!settled(s)) return out;
  if (s.lysed >= s.goal) {
    s.rest += dt;
    if (s.rest > 1.3) {
      s.rest = 0;
      // Los fagos que sobran se guardan, y puntúan.
      s.score += s.phages * 50;
      setPlate(s, s.plate + 1);
      out.push({ type: 'plate', plate: s.plate });
    }
  } else if (s.phages === 0 || s.left <= 0) {
    s.over = true;
    out.push({ type: 'over' });
  }
  return out;
}

export function lysisLesson(s: LysisState): 'bald' | 'host' | 'density' {
  const left = s.cells.length || 1;
  if (s.cells.filter((c) => c.bald).length / left > 0.3) return 'bald';
  return s.plate >= 2 ? 'host' : 'density';
}
