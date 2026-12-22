// La película del brote, por dentro: qué se ve en cada momento, por dónde viaja cada contagio y qué escenas
// merecen parar la imagen. Puro (sin DOM ni canvas): lo pinta src/ui/film.

import {
  WARD_ROUTES,
  type Action,
  type AcquisitionRoute,
  type BedId,
  type Debrief,
  type FilmCarrier,
  type FilmReel,
  type ParsedMap,
  type PatientId,
} from '../../engine';
import { findPath, type Point } from './pathfinding';
import { buildLayout, type Layout } from './layout';

// ─── Un fotograma ─────────────────────────────────────────────────────────────

export type FilmLook = 'clean' | 'carrier' | 'infected';

export interface FilmBed {
  bedId: BedId;
  patientId: PatientId;
  look: FilmLook;
  /** El equipo lo tenía por portador en ese momento. */
  known: boolean;
  /** Desde cuándo está en la cama, y hasta cuándo (para que entre y salga con suavidad). */
  from: number;
  to: number;
  /** Portador vigente (null si está limpio). */
  carrier: FilmCarrier | null;
}

export interface FilmIndex {
  reel: FilmReel;
  /** Portadores por paciente, en orden. */
  byPatient: ReadonlyMap<PatientId, FilmCarrier[]>;
  falseAlarm: ReadonlyMap<PatientId, number>;
  /** Contagios dentro de la planta, en orden. */
  caught: readonly FilmCarrier[];
}

export function filmIndex(reel: FilmReel): FilmIndex {
  const byPatient = new Map<PatientId, FilmCarrier[]>();
  for (const c of reel.carriers) byPatient.set(c.patientId, [...(byPatient.get(c.patientId) ?? []), c]);
  return {
    reel,
    byPatient,
    falseAlarm: new Map(reel.falseAlarms.map((a) => [a.patientId, a.tick])),
    caught: reel.carriers.filter((c) => WARD_ROUTES.has(c.route)),
  };
}

const active = (c: FilmCarrier, t: number) => c.tick <= t && (c.clearedTick === null || t < c.clearedTick);

/** Quién hay en cada cama a la hora `t` y qué lleva de verdad. */
export function filmFrame(ix: FilmIndex, t: number): FilmBed[] {
  const out: FilmBed[] = [];
  for (const s of ix.reel.stays) {
    const to = s.to ?? Infinity;
    if (t < s.from || t >= to) continue;
    const carrier = ix.byPatient.get(s.patientId)?.findLast((c) => active(c, t)) ?? null;
    const wrong = ix.falseAlarm.get(s.patientId);
    out.push({
      bedId: s.bedId,
      patientId: s.patientId,
      look: !carrier
        ? 'clean'
        : carrier.infectedTick !== null && carrier.infectedTick <= t
          ? 'infected'
          : 'carrier',
      known: carrier
        ? carrier.knownTick !== null && carrier.knownTick <= t
        : wrong !== undefined && wrong <= t,
      from: s.from,
      to,
      carrier,
    });
  }
  return out;
}

export interface FilmCounts {
  /** Contagios en la planta hasta ahora. */
  caught: number;
  /** Portadores ingresados ahora mismo, y de ellos los que nadie conoce. */
  carriers: number;
  hidden: number;
}

export function filmCounts(ix: FilmIndex, t: number): FilmCounts {
  let carriers = 0;
  let hidden = 0;
  for (const b of filmFrame(ix, t))
    if (b.look !== 'clean') {
      carriers++;
      if (!b.known) hidden++;
    }
  return { caught: ix.caught.filter((c) => c.tick <= t).length, carriers, hidden };
}

/** Un punto por día (a mediodía) para la línea de tiempo. */
export function filmDays(ix: FilmIndex): FilmCounts[] {
  const days = Math.max(1, Math.ceil(ix.reel.endTick / 24));
  return Array.from({ length: days }, (_, d) => filmCounts(ix, Math.min(ix.reel.endTick, d * 24 + 12)));
}

// ─── Recorridos sobre el plano ────────────────────────────────────────────────

/** Suaviza las esquinas de una polilínea (Chaikin) sin mover los extremos. */
function smooth(points: readonly Point[], rounds = 2): Point[] {
  let ps = [...points];
  for (let r = 0; r < rounds; r++) {
    if (ps.length < 3) return ps;
    const next: Point[] = [ps[0]!];
    for (let i = 0; i < ps.length - 1; i++) {
      const [a, b] = [ps[i]!, ps[i + 1]!];
      if (i > 0) next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      if (i < ps.length - 2) next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(ps.at(-1)!);
    ps = next;
  }
  return ps;
}

export interface FilmMap {
  map: ParsedMap;
  layout: Layout;
  /** Recorridos ya calculados: el mismo par de puntos siempre da el mismo. */
  paths: Map<string, Point[]>;
}

export function filmMap(map: ParsedMap): FilmMap {
  return { map, layout: buildLayout(map), paths: new Map() };
}

const NOWHERE: Point[] = [];

/** Cómo llega el microorganismo hasta la cama: de otra cama, del lavabo, de la entrada o de donde ya estaba. */
export function filmPath(m: FilmMap, c: FilmCarrier): Point[] {
  const to = m.layout.bedById.get(c.bedId);
  if (!to) return NOWHERE;
  const end = { x: to.x, y: to.y };
  const walk = (a: Point, start: Point): Point[] => {
    const key = `${start.x},${start.y}>${c.bedId}`;
    const done = m.paths.get(key);
    if (done) return done;
    const steps = findPath(m.layout.walkable, a, to.side) ?? [];
    const path = smooth([start, ...steps, end]);
    m.paths.set(key, path);
    return path;
  };
  if (c.route === 'sink') {
    const key = `sink>${c.bedId}`;
    const sinks = m.map.rooms.find((r) => r.id === to.roomId)?.sinks ?? [];
    const near = [...sinks].sort((a, b) => distance(a, end) - distance(b, end))[0];
    if (!m.paths.has(key)) m.paths.set(key, near ? [near, end] : []);
    return m.paths.get(key)!;
  }
  const source = c.fromBed && c.fromBed !== c.bedId ? m.layout.bedById.get(c.fromBed) : undefined;
  if (source) return walk(source.side, { x: source.x, y: source.y });
  // El paciente anterior dejó las superficies contaminadas: no viaja, ya estaba en la cama.
  if (c.route === 'environment') return NOWHERE;
  return walk(m.layout.entrance, m.layout.entrance);
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export const pathLength = (path: readonly Point[]): number =>
  path.reduce((n, p, i) => (i ? n + distance(path[i - 1]!, p) : 0), 0);

/** Punto a una fracción [0, 1] de la longitud de un recorrido. */
export function alongPath(path: readonly Point[], f: number): Point | null {
  if (path.length === 0) return null;
  let left = Math.max(0, Math.min(1, f)) * pathLength(path);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const d = distance(a, b);
    if (left <= d && d > 0) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d };
    left -= d;
  }
  return path.at(-1)!;
}

// ─── El guion: las escenas en las que se para la imagen ───────────────────────

export type FilmBeat =
  | { kind: 'start'; tick: number; patients: number; carriers: number }
  | { kind: 'arrival'; tick: number; carrier: FilmCarrier }
  | { kind: 'spread'; tick: number; carrier: FilmCarrier; first: boolean; sourceKnown: boolean }
  | { kind: 'known'; tick: number; carrier: FilmCarrier; first: boolean; hidden: number; gone: boolean }
  | { kind: 'alert'; tick: number; week: number; real: boolean }
  | { kind: 'decision'; tick: number; action: Action }
  | { kind: 'death'; tick: number; bedId: BedId }
  | { kind: 'end'; tick: number; caught: number; none: number | null };

export type FilmBeatKind = FilmBeat['kind'];

/** Escenas como mucho, además de la primera y la última. */
export const MAX_BEATS = 14;
const MAX_DECISIONS = 5;

/** Decisiones que cambian la historia, de más a menos peso. */
const TURNING_POINTS: readonly Action['type'][] = [
  'setCohort',
  'setAdmissionScreening',
  'setAdmissionsOpen',
  'setWeeklyScreening',
  'pointPrevalenceScreening',
  'startInvestigation',
  'drainDisinfection',
  'setReinforcedCleaning',
  'hygieneCampaign',
  'setIsolation',
  'setContactPrecautions',
  'setSoapWater',
  'setStewardship',
  'uvDisinfection',
  'deepCleanOr',
  'decolonize',
  'setBundle',
];

/** Solo cuenta poner en marcha una medida (o cerrar los ingresos), no quitarla. */
function turnsOn(a: Action): boolean {
  if (a.type === 'setAdmissionsOpen') return !a.open;
  return !('enabled' in a) || a.enabled;
}

export function filmStory(ix: FilmIndex, d: Pick<Debrief, 'decisions' | 'alerts' | 'result'>): FilmBeat[] {
  const { reel, caught } = ix;
  const scenes: { beat: FilmBeat; weight: number }[] = [];
  const add = (weight: number, beat: FilmBeat) => scenes.push({ weight, beat });

  // Quién llegó ya con él: el primero y los que abrieron cadena.
  const arrivals = reel.carriers.filter((c) => !WARD_ROUTES.has(c.route) && c.tick > 0);
  arrivals.forEach((c, i) => {
    if (i === 0 || c.descendants > 0 || c.route === 'scripted')
      add((i === 0 ? 12 : 4) + (c.route === 'scripted' ? 14 : 0) + 3 * c.descendants, {
        kind: 'arrival',
        tick: c.tick,
        carrier: c,
      });
  });

  // Contagios: el primero de todos, el primero por cada vía y los que más colgaron.
  const routes = new Set<AcquisitionRoute>();
  caught.forEach((c, i) => {
    const newRoute = !routes.has(c.route);
    routes.add(c.route);
    const source = c.from ? ix.byPatient.get(c.from)?.findLast((p) => active(p, c.tick)) : undefined;
    add(5 + (i === 0 ? 26 : newRoute ? 9 : 0) + 4 * c.descendants, {
      kind: 'spread',
      tick: c.tick,
      carrier: c,
      first: i === 0,
      sourceKnown: !!source && source.knownTick !== null && source.knownTick <= c.tick,
    });
  });

  // Cuándo se supo: el primer positivo y los de quien más había repartido ya.
  const discovered = reel.carriers
    .filter((c) => c.knownTick !== null && c.knownTick > c.tick)
    .sort((a, b) => a.knownTick! - b.knownTick!);
  discovered.forEach((c, i) => {
    const left = reel.stays.findLast((s) => s.patientId === c.patientId)?.to ?? Infinity;
    add((i === 0 ? 30 : 3) + 2 * c.descendants, {
      kind: 'known',
      tick: c.knownTick!,
      carrier: c,
      first: i === 0,
      hidden: filmCounts(ix, c.knownTick!).hidden,
      gone: left <= c.knownTick!,
    });
  });

  const falseAlert = d.alerts.find((a) => a.verdict === 'falsePositive');
  const trueAlert = d.alerts.find((a) => a.verdict === 'truePositive');
  for (const a of [falseAlert, trueAlert])
    if (a) add(16, { kind: 'alert', tick: a.alert.tick, week: a.alert.week + 1, real: a === trueAlert });

  const seen = new Set<Action['type']>();
  d.decisions
    .filter((x) => {
      if (x.rejected || !TURNING_POINTS.includes(x.action.type) || !turnsOn(x.action)) return false;
      if (seen.has(x.action.type)) return false;
      seen.add(x.action.type);
      return true;
    })
    .sort((a, b) => TURNING_POINTS.indexOf(a.action.type) - TURNING_POINTS.indexOf(b.action.type))
    .slice(0, MAX_DECISIONS)
    .forEach((x, i) => add(20 - i, { kind: 'decision', tick: x.tick, action: x.action }));

  const deaths = reel.deaths.filter((x) => x.infection);
  deaths.slice(0, 2).forEach((x, i) => add(28 - 8 * i, { kind: 'death', tick: x.tick, bedId: x.bedId }));

  const chosen = scenes
    .filter((s) => s.beat.tick < reel.endTick)
    .sort((a, b) => b.weight - a.weight || a.beat.tick - b.beat.tick)
    .slice(0, MAX_BEATS)
    .map((s) => s.beat)
    .sort((a, b) => a.tick - b.tick);

  const opening = filmFrame(ix, 0);
  return [
    {
      kind: 'start',
      tick: 0,
      patients: opening.length,
      carriers: opening.filter((b) => b.look !== 'clean').length,
    },
    ...chosen,
    {
      kind: 'end',
      tick: reel.endTick,
      caught: caught.length,
      none: d.result.counterfactual.acquired,
    },
  ];
}

// ─── La cámara ────────────────────────────────────────────────────────────────

/** Lo que se recorta del muro exterior, en baldosas. */
export const TRIM = 0.35;
/** Aire alrededor de una escena, y lo más cerca que se pone la cámara (ancho visto, en baldosas). */
const AIR = 2.4;
const CLOSEST = 17;

/** Lo que se ve del plano: el centro y el ancho, en baldosas. */
export interface FilmView {
  x: number;
  y: number;
  w: number;
}

const planSize = (m: FilmMap) => ({ w: m.map.width - 2 * TRIM, h: m.map.height - 2 * TRIM });

/** Ancho entre alto del plano. */
export const planRatio = (m: FilmMap): number => planSize(m).w / planSize(m).h;

/** La planta entera, centrada en un encuadre de esa proporción. */
export function wideView(m: FilmMap, ratio: number): FilmView {
  const { w, h } = planSize(m);
  return { x: (m.map.width - 1) / 2, y: (m.map.height - 1) / 2, w: Math.max(w, h * ratio) };
}

/** Camas de una escena: la cámara las encuadra, el foco las ilumina y se rotulan. */
export function sceneBeds(beat: FilmBeat | undefined): BedId[] {
  switch (beat?.kind) {
    case 'spread':
      return beat.carrier.fromBed && beat.carrier.fromBed !== beat.carrier.bedId
        ? [beat.carrier.fromBed, beat.carrier.bedId]
        : [beat.carrier.bedId];
    case 'arrival':
    case 'known':
      return [beat.carrier.bedId];
    case 'death':
      return [beat.bedId];
    default:
      return [];
  }
}

/** Encuadre de una escena: sus camas y el camino entre ellas, sin salirse del plano. */
export function sceneView(m: FilmMap, beat: FilmBeat | undefined, ratio: number): FilmView {
  const wide = wideView(m, ratio);
  const points: Point[] = sceneBeds(beat).flatMap((id) => m.layout.bedById.get(id) ?? []);
  if (beat?.kind === 'spread' || beat?.kind === 'arrival') points.push(...filmPath(m, beat.carrier));
  if (points.length === 0) return wide;
  const [x0, x1] = [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))];
  const [y0, y1] = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))];
  const w = Math.min(wide.w, Math.max(CLOSEST, x1 - x0 + 2 * AIR, (y1 - y0 + 2 * AIR) * ratio));
  const plan = planSize(m);
  const within = (c: number, seen: number, total: number, mid: number) => {
    const play = Math.max(0, (total - seen) / 2);
    return Math.max(mid - play, Math.min(mid + play, c));
  };
  return {
    x: within((x0 + x1) / 2, w, plan.w, wide.x),
    y: within((y0 + y1) / 2, w / ratio, plan.h, wide.y),
    w,
  };
}

/** Lo que tarda la cámara en recorrer dos tercios de lo que le falta. */
const GLIDE_MS = 230;

/** Acerca la cámara a su encuadre con suavidad; devuelve el mismo objeto cuando ya ha llegado. */
export function glideView(from: FilmView, to: FilmView, ms: number): FilmView {
  const f = 1 - Math.exp(-ms / GLIDE_MS);
  const next = {
    x: from.x + (to.x - from.x) * f,
    y: from.y + (to.y - from.y) * f,
    // El zoom, en proporción: así acercarse y alejarse se notan igual.
    w: from.w * (to.w / from.w) ** f,
  };
  const left = Math.max(Math.abs(to.x - next.x), Math.abs(to.y - next.y), Math.abs(to.w - next.w));
  return left < 0.02 ? to : next;
}

// ─── El cabezal ───────────────────────────────────────────────────────────────

/** Horas de juego por milisegundo a velocidad normal: tres días por segundo. */
const TICKS_PER_MS = 72 / 1000;
/** Lo que tarda un contagio, en su escena, en llegar a la cama. */
export const COMET_MS = 1500;
/** Horas que viaja por la pantalla un contagio sin escena: llega justo cuando ocurrió. */
export const COMET_TICKS = 26;

/** Parada de una escena según lo que hay que leer (17 letras por segundo, como en los subtítulos). */
export const holdFor = (letters: number): number =>
  Math.min(8000, Math.max(2600, 1200 + (letters * 1000) / 17));

export interface Playhead {
  tick: number;
  /** Índice de la última escena alcanzada. */
  beat: number;
  /** Milisegundos que lleva parado en ella (infinito: ya ha seguido). */
  shown: number;
}

export const REEL_START: Playhead = { tick: 0, beat: 0, shown: 0 };

/** ¿Está la imagen parada en una escena? */
export const inScene = (p: Playhead): boolean => p.shown < Infinity;

/** Avanza la película: de escena en escena, con las horas corriendo entre una y otra. */
export function advanceFilm(
  p: Playhead,
  ms: number,
  beats: readonly FilmBeat[],
  holds: readonly number[],
  speed = 1,
): Playhead {
  let { tick, beat, shown } = p;
  let budget = ms * speed;
  // Un salto largo puede cruzar más de una escena.
  for (let guard = 0; guard < beats.length * 2 + 2 && budget > 0; guard++) {
    if (shown < Infinity) {
      const left = Math.max(0, holds[beat]! - shown);
      if (left > budget) return { tick, beat, shown: shown + budget };
      budget -= left;
      shown = Infinity;
      continue;
    }
    const next = beats[beat + 1];
    if (!next) break;
    const reach = (next.tick - tick) / TICKS_PER_MS;
    if (reach > budget) return { tick: tick + budget * TICKS_PER_MS, beat, shown };
    budget -= Math.max(0, reach);
    tick = next.tick;
    beat++;
    shown = 0;
  }
  return { tick, beat, shown };
}

/** Lleva la película a una hora cualquiera (la barra). */
export function seekTick(tick: number, beats: readonly FilmBeat[]): Playhead {
  const beat = beats.findLastIndex((b) => b.tick <= tick);
  return { tick, beat: Math.max(0, beat), shown: Infinity };
}

/** La lleva a una escena (los botones): desde el principio, o con el contagio ya hecho si está en pausa. */
export function seekBeat(index: number, beats: readonly FilmBeat[], shown = 0): Playhead {
  const beat = Math.max(0, Math.min(beats.length - 1, index));
  return { tick: beats[beat]!.tick, beat, shown };
}

export const isOver = (p: Playhead, beats: readonly FilmBeat[]): boolean =>
  p.beat >= beats.length - 1 && !inScene(p);

/** En qué escena sale cada contagio: su recorrido va con el reloj de la escena, no con las horas de juego. */
export function sceneIndex(beats: readonly FilmBeat[]): ReadonlyMap<FilmCarrier, number> {
  const out = new Map<FilmCarrier, number>();
  beats.forEach((b, i) => {
    if (b.kind === 'spread' || b.kind === 'arrival') out.set(b.carrier, i);
  });
  return out;
}

/** Cuánto ha avanzado un contagio hacia su cama (0 = sale, 1 = ha llegado). */
export function cometProgress(c: FilmCarrier, p: Playhead, scenes: ReadonlyMap<FilmCarrier, number>): number {
  const scene = scenes.get(c);
  if (scene !== undefined) {
    if (scene !== p.beat) return scene < p.beat ? 1 : 0;
    return Math.min(1, p.shown / COMET_MS);
  }
  return Math.min(1, Math.max(0, 1 + (p.tick - c.tick) / COMET_TICKS));
}

/** El contador de la pantalla: un contagio no cuenta (ni su portador) hasta que llega a la cama. */
export function filmTally(
  ix: FilmIndex,
  p: Playhead,
  scenes: ReadonlyMap<FilmCarrier, number>,
): Pick<FilmCounts, 'caught' | 'hidden'> {
  const landed = (c: FilmCarrier) => c.tick <= p.tick && cometProgress(c, p, scenes) >= 1;
  return {
    caught: ix.caught.filter(landed).length,
    hidden: filmFrame(ix, Math.min(p.tick, ix.reel.endTick - 1)).filter(
      (b) => b.carrier && !b.known && landed(b.carrier),
    ).length,
  };
}

// ─── Lo que enseña ────────────────────────────────────────────────────────────

export interface FilmFacts {
  /** Quien abrió la cadena más larga de la planta (null si nadie contagió a nadie). */
  zero: FilmCarrier | null;
  /** Desde el primer contagio hasta el primer positivo: días y contagios a ciegas. */
  blind: { days: number; caught: number; everKnown: boolean } | null;
  /** Contagios por cada vía, de más a menos. */
  routes: { route: AcquisitionRoute; count: number }[];
  /** Pocos portadores suelen causar casi todos los contagios. */
  spreaders: { count: number; carriers: number; share: number } | null;
}

/** Contagios con origen conocido a partir de los cuales el reparto ya dice algo. */
const MIN_LINKS = 8;

export function filmFacts(ix: FilmIndex): FilmFacts {
  const { reel, caught } = ix;
  const zero = reel.carriers
    .filter((c) => c.from === null && c.descendants > 0)
    .reduce<FilmCarrier | null>((a, c) => (!a || c.descendants > a.descendants ? c : a), null);

  const first = caught[0];
  const firstKnown = reel.carriers.reduce((m, c) => Math.min(m, c.knownTick ?? Infinity), Infinity);
  const until = Math.min(firstKnown, reel.endTick);
  const blind =
    first && first.tick < until
      ? {
          days: Math.round((until - first.tick) / 24),
          caught: caught.filter((c) => c.tick < until).length,
          everKnown: firstKnown <= reel.endTick,
        }
      : null;

  const byRoute = new Map<AcquisitionRoute, number>();
  for (const c of caught) byRoute.set(c.route, (byRoute.get(c.route) ?? 0) + 1);

  const direct = new Map<PatientId, number>();
  for (const c of caught) if (c.from) direct.set(c.from, (direct.get(c.from) ?? 0) + 1);
  const links = [...direct.values()].reduce((a, b) => a + b, 0);
  const top = [...direct.values()].sort((a, b) => b - a);
  let spreaders: FilmFacts['spreaders'] = null;
  if (links >= MIN_LINKS) {
    let sum = 0;
    let count = 0;
    while (sum < links * 0.8) sum += top[count++]!;
    spreaders = { count, carriers: ix.byPatient.size, share: sum / links };
  }

  return {
    zero,
    blind,
    routes: [...byRoute].map(([route, count]) => ({ route, count })).sort((a, b) => b.count - a.count),
    spreaders,
  };
}
