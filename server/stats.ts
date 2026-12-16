// Validación y resumen de las partidas recibidas. Puro: se prueba con Vitest.

const WORD = /^[\w.-]{1,48}$/;
const ID = /^[0-9a-f-]{36}$/;
export const MAX_BYTES = 24_000;

export interface Report {
  id: string;
  scenario: string;
  day: number;
  finished: boolean;
  used: string[];
  rejected: string[];
  events: [string, string, boolean][];
  decisions: [number, string][];
  fired?: boolean;
  stars?: number;
  score?: number;
  missed?: string[];
  errors?: string[];
  you?: Outcome;
  none?: Outcome;
  carriers?: [number, number];
}

interface Outcome {
  acquired: number;
  infections: number;
  deaths: number;
}

const word = (x: unknown): x is string => typeof x === 'string' && WORD.test(x);
const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const words = (x: unknown): string[] => (Array.isArray(x) ? x.filter(word).slice(0, 300) : []);
const list = (x: unknown): unknown[][] => (Array.isArray(x) ? x.filter(Array.isArray).slice(0, 300) : []);
const outcome = (x: unknown): Outcome => {
  const o = (x ?? {}) as Record<string, unknown>;
  return { acquired: num(o.acquired), infections: num(o.infections), deaths: num(o.deaths) };
};

/** Lee lo que llega y se queda solo con los campos conocidos. null si no es una partida. */
export function parseReport(text: string): Report | null {
  if (text.length > MAX_BYTES) return null;
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!j || j.v !== 1 || typeof j.id !== 'string' || !ID.test(j.id) || !word(j.scenario)) return null;
  const report: Report = {
    id: j.id,
    scenario: j.scenario,
    day: num(j.day),
    finished: j.finished === true,
    used: words(j.used),
    rejected: words(j.rejected),
    events: list(j.events)
      .filter((e) => word(e[0]) && word(e[1]))
      .map((e) => [e[0] as string, e[1] as string, e[2] === true]),
    decisions: list(j.decisions)
      .filter((d) => word(d[1]))
      .map((d) => [num(d[0]), d[1] as string]),
  };
  if (!report.finished) return report;
  const carriers = Array.isArray(j.carriers) ? j.carriers : [];
  return {
    ...report,
    fired: j.fired === true,
    stars: num(j.stars),
    score: num(j.score),
    missed: words(j.missed),
    errors: words(j.errors),
    you: outcome(j.you),
    none: outcome(j.none),
    carriers: [num(carriers[0]), num(carriers[1])],
  };
}

export type Count = [name: string, games: number];

export interface ScenarioSummary {
  scenario: string;
  games: number;
  finished: number;
  fired: number;
  stars: number;
  carriersMissedPct: number;
  used: Count[];
  errors: Count[];
  missed: Count[];
  rejected: Count[];
  unanswered: Count[];
  abandonedDay: number;
}

/** En cuántas partidas aparece cada cosa, de más a menos. */
function count(groups: string[][]): Count[] {
  const n = new Map<string, number>();
  for (const g of groups) for (const k of new Set(g)) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function summarize(reports: readonly Report[]): ScenarioSummary[] {
  return count(reports.map((r) => [r.scenario])).map(([scenario]) => {
    const all = reports.filter((r) => r.scenario === scenario);
    const done = all.filter((r) => r.finished);
    const carriers = done.reduce((a, r) => a + (r.carriers?.[0] ?? 0), 0);
    const never = done.reduce((a, r) => a + (r.carriers?.[1] ?? 0), 0);
    return {
      scenario,
      games: all.length,
      finished: done.length,
      fired: done.filter((r) => r.fired).length,
      stars: mean(done.map((r) => r.stars ?? 0)),
      carriersMissedPct: carriers ? Math.round((100 * never) / carriers) : 0,
      used: count(all.map((r) => r.used)),
      errors: count(done.map((r) => r.errors ?? [])),
      missed: count(done.map((r) => r.missed ?? [])),
      rejected: count(all.map((r) => r.rejected)),
      unanswered: count(all.map((r) => r.events.filter((e) => e[2]).map((e) => e[0]))),
      abandonedDay: Math.round(mean(all.filter((r) => !r.finished).map((r) => r.day))),
    };
  });
}
