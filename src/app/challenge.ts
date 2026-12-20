// Modo docente: códigos de reto (escenario + semilla) y de resultado, con suma de control. Puro: sin texto visible.
// El docente reparte un código de reto; cada alumno devuelve su código de resultado; el docente los pega todos
// y los compara. Los códigos no llevan nombres ni datos personales.
import { hashString } from '../engine';

const PREFIX = 'NOSO';

export interface Challenge {
  scenarioId: string;
  seed: number;
}

export interface ResultCode extends Challenge {
  stars: number;
  score: number;
  acquired: number;
  infections: number;
  deaths: number;
}

function check(body: string): string {
  return hashString(`${PREFIX}|${body}`).toString(36).slice(-4).padStart(4, '0');
}

const uint = (s: string) => (/^\d{1,10}$/.test(s) ? Number(s) : null);

export function encodeChallenge(c: Challenge): string {
  const body = `${c.scenarioId}:${(c.seed >>> 0).toString(36)}`;
  return `${PREFIX}:${body}:${check(body)}`;
}

/** null si el texto no es un código de reto válido (formato, suma de control o escenario desconocido). */
export function decodeChallenge(raw: string, knownScenarios: readonly string[]): Challenge | null {
  const parts = raw.trim().split(':');
  if (parts.length !== 4 || parts[0] !== PREFIX) return null;
  const [, scenarioId, seed36, chk] = parts as [string, string, string, string];
  if (!/^[0-9a-z]{1,7}$/.test(seed36) || chk !== check(`${scenarioId}:${seed36}`)) return null;
  if (!knownScenarios.includes(scenarioId)) return null;
  const seed = parseInt(seed36, 36);
  return seed <= 0xffffffff ? { scenarioId, seed } : null;
}

export function encodeResult(r: ResultCode): string {
  const body = [
    r.scenarioId,
    (r.seed >>> 0).toString(36),
    [r.stars, Math.round(r.score), r.acquired, r.infections, r.deaths].join('.'),
  ].join(':');
  return `${PREFIX}:${body}:${check(body)}`;
}

export function decodeResult(raw: string, knownScenarios: readonly string[]): ResultCode | null {
  const parts = raw.trim().split(':');
  if (parts.length !== 5 || parts[0] !== PREFIX) return null;
  const [, scenarioId, seed36, nums, chk] = parts as [string, string, string, string, string];
  if (!/^[0-9a-z]{1,7}$/.test(seed36) || chk !== check(`${scenarioId}:${seed36}:${nums}`)) return null;
  if (!knownScenarios.includes(scenarioId)) return null;
  const v = nums.split('.').map(uint);
  if (v.length !== 5 || v.some((x) => x === null)) return null;
  const [stars, score, acquired, infections, deaths] = v as number[] as [
    number,
    number,
    number,
    number,
    number,
  ];
  const seed = parseInt(seed36, 36);
  if (seed > 0xffffffff || stars > 3) return null;
  return { scenarioId, seed, stars, score, acquired, infections, deaths };
}

export interface ClassBoard {
  /** Resultados válidos y de la misma partida que el primero (escenario y semilla), sin repetidos. */
  results: ResultCode[];
  /** Líneas que no son válidas o son de otra partida. */
  rejected: number;
  mean: { stars: number; score: number; acquired: number; infections: number; deaths: number } | null;
}

/** Una línea por alumno (o separados por espacios/comas). Compara solo resultados del mismo reto. */
export function classBoard(raw: string, knownScenarios: readonly string[]): ClassBoard {
  const seen = new Set<string>();
  const results: ResultCode[] = [];
  let rejected = 0;
  for (const tok of raw.split(/[\s,;]+/).filter(Boolean)) {
    const r = decodeResult(tok, knownScenarios);
    const first = results[0];
    if (!r || (first && (r.scenarioId !== first.scenarioId || r.seed !== first.seed))) {
      rejected++;
      continue;
    }
    if (seen.has(tok)) continue;
    seen.add(tok);
    results.push(r);
  }
  results.sort((a, b) => b.score - a.score);
  const n = results.length;
  const avg = (f: (r: ResultCode) => number) => results.reduce((s, r) => s + f(r), 0) / n;
  return {
    results,
    rejected,
    mean: n
      ? {
          stars: avg((r) => r.stars),
          score: avg((r) => r.score),
          acquired: avg((r) => r.acquired),
          infections: avg((r) => r.infections),
          deaths: avg((r) => r.deaths),
        }
      : null,
  };
}
