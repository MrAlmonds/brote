// Análisis de sensibilidad global: de qué parámetros dependen los resultados y si las conclusiones aguantan
// cuando los valores orientativos están equivocados.
//
//   npm run sensitivity -- [--n 1200] [--scenario medicina-sarm] [--spread 1.5]
//
// Cada partida sortea a la vez un multiplicador para cada parámetro epidemiológico (log-uniforme entre 1/spread
// y spread) y se juega dos veces con la misma semilla: sin intervenir y con la estrategia razonable. Una
// regresión de Poisson (enlace log, errores estándar robustos) da la elasticidad de cada resultado: cuánto cambia,
// en %, cuando el parámetro sube un 1 %. Lo mismo para la razón de tasas entre las dos partidas, que es el efecto
// de las medidas. Escribe reports/sensitivity.md.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Rng } from '../src/engine/rng';
import { createSim, type SimFactory } from '../src/engine/sim';
import { playStrategy } from '../src/engine/strategies';
import type { ScenarioDef, SimState } from '../src/engine/types';
import { scenarios as SCENARIOS } from '../src/scenarios';
import { extractParams, type ParamRow } from './parameters';
import { poissonFit, type Fit } from './poissonRegression';

// ─── Parámetros que se varían ───────────────────────────────────────────────

/** Ramas del escenario con parámetros epidemiológicos o de conducta. Lo demás es diseño de juego o estructura. */
const BRANCHES = [
  'initialOccupancy',
  'services',
  'pathogens',
  'staffing',
  'interventions',
  'transferPatient',
  'deterioration',
  'surgery',
  'postDischarge',
  'lines',
] as const;

/** Dentro de esas ramas, lo que no es epidemiológico: horarios, plantilla, costes y exageraciones a propósito. */
const EXCLUDED = [
  /^staffing\.(shifts|nightHours|doctorRoundHours|routineCleaningHour|people\.fatigue\.visibleAbove)/,
  /^surgery\.(hours|preOpHours|turnoverHours|deepCleanHours)/,
  /^deterioration\.(scare|bodyRemoval|rescuedExtra)/,
  /^transferPatient\.severity$/, // es una categoría (1–3), no una cantidad
  /^lines\.(costs|pressure)/,
  /^lines\.bacteremia\.(amplification|publishedPer1000PatientDays|resistantSharePerPressure|maxResistantShare)/,
  /^lines\.course\.empiricMaxDays/,
];

export interface Factor {
  /** Ruta dentro del escenario. En los pares {min, max} el multiplicador es el mismo para los dos. */
  path: string;
  leaves: string[];
  values: number[];
  /** Los tiempos en horas o días enteros se redondean: el motor los compara con el reloj. */
  integer: boolean;
}

/** Parámetros que solo tienen sentido juntos: el cansancio que se gana en el turno y el que se pierde fuera. */
const TIED: readonly (readonly [string, string])[] = [
  ['staffing.people.fatigue.perHourOnDuty', 'staffing.people.fatigue.recoveryPerHourOff'],
];

const TIME_KEY = /(hours|days|delay|window|min|max)$/i;

export function factorsOf(scenario: ScenarioDef): Factor[] {
  const out: Factor[] = [];
  const add = (path: string, leaves: [string, number][]) => {
    // El 0 no se puede escalar y el 1 exacto es el nivel de referencia de los riesgos relativos.
    if (leaves.every(([, v]) => v === 0 || v === 1)) return;
    if (TIED.some((g) => g.slice(1).includes(path))) return;
    out.push({
      path,
      leaves: leaves.map(([p]) => p),
      values: leaves.map(([, v]) => v),
      integer: leaves.every(([p, v]) => Number.isInteger(v) && v >= 2 && TIME_KEY.test(p)),
    });
  };
  const leafAt = (path: string): number =>
    path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], scenario) as number;
  const walk = (o: object, path: string) => {
    for (const [k, v] of Object.entries(o) as [string, unknown][]) {
      const q = `${path}.${k}`;
      if (EXCLUDED.some((r) => r.test(q))) continue;
      const tied = TIED.find((g) => g[0] === q);
      if (tied)
        add(
          q,
          tied.map((p) => [p, leafAt(p)]),
        );
      else if (typeof v === 'number') add(q, [[q, v]]);
      else if (v && typeof v === 'object') {
        const range = v as { min?: unknown; max?: unknown };
        if (typeof range.min === 'number' && typeof range.max === 'number')
          add(q, [
            [`${q}.min`, range.min],
            [`${q}.max`, range.max],
          ]);
        else walk(v, q);
      }
    }
  };
  for (const b of BRANCHES) {
    const v = (scenario as unknown as Record<string, unknown>)[b];
    if (typeof v === 'number') add(b, [[b, v]]);
    else if (v && typeof v === 'object') walk(v, b);
  }
  return out;
}

/** Aplica el multiplicador. Una probabilidad mayor de 0,5 se mueve por su complementaria: 0,95 ± 50 % es 0,925–0,967. */
export function scaled(value: number, m: number, integer: boolean): number {
  if (value > 0.5 && value < 1) return 1 - (1 - value) / m;
  const x = value * m;
  return integer ? Math.max(1, Math.round(x)) : x;
}

/** Copia del escenario con los valores cambiados (el original no se toca). */
export function perturb(
  scenario: ScenarioDef,
  factors: readonly Factor[],
  ms: readonly number[],
): ScenarioDef {
  const copy = structuredClone(scenario);
  factors.forEach((f, i) => {
    f.leaves.forEach((leaf, j) => {
      const keys = leaf.split('.');
      let o = copy as unknown as Record<string, unknown>;
      for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
      o[keys.at(-1)!] = scaled(f.values[j]!, ms[i]!, f.integer);
    });
  });
  return copy;
}

const drawMultipliers = (seed: number, k: number, spread: number): number[] => {
  const rng = Rng.from(seed, 'sensitivity');
  return Array.from({ length: k }, () => Math.exp((2 * rng.next() - 1) * Math.log(spread)));
};

// ─── Partidas ───────────────────────────────────────────────────────────────

export type Outcome = 'acquired' | 'infections' | 'bacteremias';
const OUTCOMES: readonly Outcome[] = ['acquired', 'infections', 'bacteremias'];

const outcomesOf = (state: Readonly<SimState>): Record<Outcome, number> => {
  const a = state.stats.acquisitions;
  return {
    acquired: a.hands + a.environment + a.sink + a.equipment,
    infections: state.stats.infections,
    bacteremias: state.stats.bacteremias,
  };
};

interface Draw {
  seed: number;
  /** true = con los multiplicadores; false = con los valores del juego. */
  varied: boolean;
  none: Record<Outcome, number>;
  managed: Record<Outcome, number>;
}

const toTheEnd: SimFactory = (sc, seed) => createSim(sc, seed, { ignoreGameOver: true });

function playPair(scenario: ScenarioDef, seed: number, varied: boolean): Draw {
  const none = toTheEnd(scenario, seed);
  none.runToEnd();
  const managed = playStrategy(scenario, seed, 'reasonable', Infinity, toTheEnd);
  return { seed, varied, none: outcomesOf(none.state), managed: outcomesOf(managed.state) };
}

interface Job {
  scenario: string;
  seeds: number[];
  spread: number;
}

function runJob(job: Job): Draw[] {
  const sc = SCENARIOS[job.scenario]!;
  const factors = factorsOf(sc);
  // La referencia (los valores del juego) necesita muchas menos partidas que la regresión: una de cada tres.
  return job.seeds.flatMap((seed) => [
    playPair(perturb(sc, factors, drawMultipliers(seed, factors.length, job.spread)), seed, true),
    ...(seed % 3 === 0 ? [playPair(sc, seed, false)] : []),
  ]);
}

async function playAll(jobs: Job[], threads: number): Promise<Draw[]> {
  const queue = [...jobs];
  const out: Draw[] = [];
  const total = queue.length;
  let done = 0;
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise<void>((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), {
            execArgv: ['--import', 'tsx'],
            workerData: 'sensitivity',
          });
          const next = () => {
            const job = queue.shift();
            if (job) w.postMessage(job);
            else void w.terminate().then(() => resolve());
          };
          w.on('message', (m: Draw[] | 'ready') => {
            if (m !== 'ready') {
              out.push(...m);
              done++;
              if (done % Math.max(1, Math.floor(total / 5)) === 0) console.log(`  ${done}/${total}`);
            }
            next();
          });
          w.on('error', reject);
        }),
    ),
  );
  return out.sort((a, b) => a.seed - b.seed);
}

// ─── Fuente de cada parámetro ───────────────────────────────────────────────

const SHARED_FILES = ['shared/deterioration', 'people', 'organization'];
const BASE_FILES = ['index', 'pathogen-kpc', 'staffing', 'surveillance', 'rules'].map((f) => `uci-kpc/${f}`);
const OWN_FILES: Record<string, string[]> = {
  'uci-kpc': BASE_FILES,
  'medicina-sarm': ['index', 'pathogen-mrsa', 'lines', 'staffing', 'surveillance', 'rules'].map(
    (f) => `medicina-sarm/${f}`,
  ),
  'geriatria-cdiff': ['index', 'pathogen-cdiff', 'staffing', 'surveillance', 'rules'].map(
    (f) => `geriatria-cdiff/${f}`,
  ),
  'cirugia-isq': ['index', 'pathogen-staph', 'staffing', 'surveillance', 'rules'].map(
    (f) => `cirugia-isq/${f}`,
  ),
  'onco-aspergillus': [
    'index',
    'pathogen-aspergillus',
    'pathogen-legionella',
    'staffing',
    'surveillance',
    'rules',
  ].map((f) => `onco-aspergillus/${f}`),
};

/** Qué dice PARAMETERS.md del parámetro: se busca la ruta más larga que coincide, primero en el propio escenario. */
function annotator(scenarioId: string): (path: string) => ParamRow['kind'] | null {
  const read = (f: string) => extractParams(readFileSync(`src/scenarios/${f}.ts`, 'utf8'));
  const groups = [OWN_FILES[scenarioId]!, SHARED_FILES, BASE_FILES].map((fs) => fs.flatMap(read));
  return (path) => {
    const clean = path.replace(/\.\d+(?=\.|$)/g, '');
    for (const rows of groups) {
      let best: ParamRow | null = null;
      let length = 0;
      for (const r of rows) {
        const keys = r.path.split('.');
        for (let i = 0; i < keys.length; i++) {
          const tail = keys.slice(i).join('.');
          if (tail.length <= length || (keys.length - i < 2 && keys.length > 1 && clean !== tail)) continue;
          if (clean === tail || clean.endsWith(`.${tail}`) || clean.includes(`.${tail}.`)) {
            best = r;
            length = tail.length;
          }
        }
      }
      if (best) return best.kind;
    }
    return null;
  };
}

// ─── Informe ────────────────────────────────────────────────────────────────

const LABEL: Record<Outcome, string> = {
  acquired: 'colonizaciones adquiridas',
  infections: 'infecciones',
  bacteremias: 'bacteriemias por catéter',
};
const num = (x: number, d = 2) => x.toFixed(d).replace('.', ',').replace('-', '−');
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const quantile = (xs: readonly number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};

/** Razón de sumas (medidas / sin intervenir) con su intervalo, remuestreando partidas. */
function rateRatio(draws: readonly Draw[], o: Outcome): { rr: number; lo: number; hi: number } {
  const rng = Rng.from(7, 'bootstrap');
  const ratio = (ds: readonly Draw[]) => sum(ds.map((d) => d.managed[o])) / sum(ds.map((d) => d.none[o]));
  const boot = Array.from({ length: 400 }, () =>
    ratio(draws.map(() => draws[Math.floor(rng.next() * draws.length)]!)),
  );
  return { rr: ratio(draws), lo: quantile(boot, 0.025), hi: quantile(boot, 0.975) };
}

interface Row {
  path: string;
  value: string;
  kind: string;
  beta: number;
  se: number;
}

function table(rows: readonly Row[], what: string): string[] {
  if (rows.length === 0) return ['Ninguno pasa el umbral.', ''];
  return [
    `| Parámetro | Valor | Tipo | ${what} (IC 95 %) |`,
    '|---|---|---|---|',
    ...rows.map(
      (r) =>
        `| \`${r.path}\` | ${r.value} | ${r.kind} | ${num(r.beta)} (${num(r.beta - 1.96 * r.se)} a ${num(r.beta + 1.96 * r.se)}) |`,
    ),
    '',
  ];
}

function report(
  scenario: ScenarioDef,
  draws: readonly Draw[],
  spread: number,
): { md: string[]; log: string } {
  const factors = factorsOf(scenario);
  const varied = draws.filter((d) => d.varied);
  const base = draws.filter((d) => !d.varied);
  const X = varied.map((d) => [1, ...drawMultipliers(d.seed, factors.length, spread).map(Math.log)]);
  const kindOf = annotator(scenario.id);
  // Con más de cien parámetros a la vez, |z| > 3,5 equivale a un 5 % repartido entre todos (Bonferroni).
  const Z = 3.5;
  const describe = (i: number, beta: number, se: number): Row => ({
    path: factors[i]!.path,
    value: factors[i]!.values.map((v) => String(v).replace('.', ',')).join('–'),
    kind: kindOf(factors[i]!.path) ?? '—',
    beta,
    se,
  });
  const strongest = (rows: Row[]) =>
    rows
      .filter((r) => Math.abs(r.beta / r.se) > Z)
      .sort((a, b) => Math.abs(b.beta) - Math.abs(a.beta))
      .slice(0, 14);

  const md: string[] = [`## ${scenario.id}`, ''];
  let log = `${scenario.id}: ${factors.length} parámetros`;
  for (const o of OUTCOMES) {
    if (sum(varied.map((d) => d.none[o])) < 50) continue;
    if (o === 'bacteremias' && !scenario.lines) continue;
    const none: Fit = poissonFit(
      X,
      varied.map((d) => d.none[o]),
    );
    const managed: Fit = poissonFit(
      X,
      varied.map((d) => d.managed[o]),
    );
    const level = factors.map((_, i) => describe(i, none.beta[i + 1]!, none.se(i + 1)));
    const effect = factors.map((_, i) => {
      // Las dos partidas comparten semilla: el error de la diferencia sale de restar sus influencias.
      const se = Math.sqrt(
        sum(none.influence.map((inf, k) => (managed.influence[k]![i + 1]! - inf[i + 1]!) ** 2)),
      );
      return describe(i, managed.beta[i + 1]! - none.beta[i + 1]!, se);
    });
    // Qué reducción cabe esperar en cada combinación de valores, sin el ruido de cada partida.
    const predicted = X.map(
      (x) => 1 - Math.exp(sum(x.map((v, j) => v * (managed.beta[j]! - none.beta[j]!)))),
    );
    const b = rateRatio(base, o);
    const v = rateRatio(varied, o);
    const better = (ds: readonly Draw[]) => ds.filter((d) => d.managed[o] <= d.none[o]).length / ds.length;
    md.push(
      `### ${LABEL[o][0]!.toUpperCase()}${LABEL[o].slice(1)}`,
      '',
      `Por partida, sin intervenir: ${num(sum(base.map((d) => d.none[o])) / base.length, 1)} con los valores del juego y ${num(sum(varied.map((d) => d.none[o])) / varied.length, 1)} de media al variarlos todos.`,
      '',
      `**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el ${num(100 * (1 - b.rr), 0)} % de las ${LABEL[o]} (IC 95 % ${num(100 * (1 - b.hi), 0)}–${num(100 * (1 - b.lo), 0)}); con todos los parámetros variados a la vez, el ${num(100 * (1 - v.rr), 0)} % (${num(100 * (1 - v.hi), 0)}–${num(100 * (1 - v.lo), 0)}). En el 95 % de las combinaciones la reducción esperada está entre el ${num(100 * quantile(predicted, 0.025), 0)} % y el ${num(100 * quantile(predicted, 0.975), 0)} %. La partida con medidas acaba igual o mejor que la otra en el ${num(100 * better(base), 0)} % y el ${num(100 * better(varied), 0)} % de los casos.`,
      '',
      'De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):',
      '',
      ...table(strongest(level), 'Elasticidad'),
      'De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):',
      '',
      ...table(strongest(effect), 'Elasticidad de la razón de tasas'),
    );
    log += `\n  ${o}: evita ${num(100 * (1 - b.rr), 0)} % → ${num(100 * (1 - v.rr), 0)} % variando todo; más peso: ${strongest(
      level,
    )
      .slice(0, 5)
      .map((r) => `${r.path} ${num(r.beta)}`)
      .join(', ')}`;
  }
  return { md, log };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (k: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const n = Number(arg('n') ?? 1200);
  const spread = Number(arg('spread') ?? 1.5);
  const only = arg('scenario');
  const threads = Math.max(1, Number(arg('threads') ?? availableParallelism() - 1));
  const chosen = Object.values(SCENARIOS).filter((sc) => !only || sc.id === only);
  const md: string[] = [
    '# Análisis de sensibilidad',
    '',
    `Generado con \`npm run sensitivity\`: ${n} partidas por escenario. En cada una, todos los parámetros epidemiológicos se multiplican a la vez por un factor al azar entre ${num(1 / spread)} y ${num(spread)} (log-uniforme e independiente; las probabilidades mayores de 0,5 se mueven por su complementaria) y se juega dos veces con la misma semilla: sin intervenir y con la estrategia «razonable». Una de cada tres semillas se juega además con los valores del juego, como referencia.`,
    '',
    'La elasticidad sale de una regresión de Poisson con errores estándar robustos sobre todos los parámetros a la vez. Solo aparecen los que pasan |z| > 3,5 (un 5 % repartido entre todos). Quedan fuera los parámetros de diseño de juego (economía, medidores, puntuación, horarios y plantilla) y las herramientas a pie de cama, que la estrategia automática no usa.',
    '',
    'Sirve para dos cosas: saber qué valores orientativos (`REF_TODO`) merece la pena documentar primero y comprobar que lo que el juego enseña no depende de que estén bien afinados.',
    '',
  ];
  const CHUNK = 5;
  for (const sc of chosen) {
    const k = factorsOf(sc).length;
    if (n < 3 * k)
      throw new Error(`${sc.id} tiene ${k} parámetros: hacen falta al menos ${3 * k} partidas (--n)`);
    console.log(`Sensibilidad ${sc.id}: ${n} partidas dobles en ${threads} hilos…`);
    const jobs: Job[] = [];
    for (let s = 1; s <= n; s += CHUNK)
      jobs.push({
        scenario: sc.id,
        seeds: Array.from({ length: Math.min(CHUNK, n - s + 1) }, (_, i) => s + i),
        spread,
      });
    const t0 = performance.now();
    const r = report(sc, await playAll(jobs, threads), spread);
    md.push(...r.md);
    console.log(`${r.log}\n  (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  }
  const out = arg('out') ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'reports', 'sensitivity.md');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, md.join('\n'));
  console.log(`\nInforme: ${out}`);
}

if (isMainThread) {
  if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
    main().catch((e: unknown) => {
      console.error(e);
      process.exit(1);
    });
} else if (workerData === 'sensitivity') {
  parentPort!.on('message', (job: Job) => parentPort!.postMessage(runJob(job)));
  parentPort!.postMessage('ready');
}
