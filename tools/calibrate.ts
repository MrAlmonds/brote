// Calibración: compara lo que produce el modelo sin intervenir con las dianas publicadas.
//
//   npm run calibrate -- [--n 200] [--scenario uci-kpc]
//
// Escribe reports/calibration.md. Cada diana lleva su PMID (ver REFERENCES.md). Las métricas se miden
// sobre la verdad del motor en partidas sin acciones del jugador (el contrafactual), que es la situación
// a la que se refieren los estudios: práctica habitual, sin un paquete de control específico.

import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Rng } from '../src/engine/rng';
import { createSim } from '../src/engine/sim';
import { TICKS_PER_DAY } from '../src/engine/time';
import type { PathogenStatus, ScenarioDef } from '../src/engine/types';
import { scenarios as SCENARIOS } from '../src/scenarios';
import { CALIBRATION_TARGETS, LINE_TARGETS, type LineMetric, type Metric } from './calibrationTargets';
import { addCounts, countLines, emptyCounts, type LineCounts } from './lineMetrics';

export interface CalibrationSample {
  acqPer1000: number;
  importPrevalence: number;
  infectedFraction: number;
  daysToAcquisition: number;
  daysColonizedToInfection: number;
  hygieneCompliance: number;
  /** Infecciones que empiezan tras el alta / todas las infecciones (ISQ). */
  lateFraction: number;
  /** ISQ (en el hospital o en casa) por cada 100 ingresos. */
  ssiPer100: number;
}

function median(xs: number[]): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Una partida sin intervenir, medida sobre la verdad. */
export function measure(scenario: ScenarioDef, seed: number): CalibrationSample {
  const sim = createSim(scenario, seed, { ignoreGameOver: true });
  sim.runToEnd();
  const st = sim.state;
  const pid = scenario.pathogens[0]!.id;
  const stays: { admittedTick: number; c: PathogenStatus | undefined }[] = [
    ...st.departed.map((d) => ({ admittedTick: d.admittedTick, c: d.carriage[pid] })),
    ...Object.values(st.patients).map((p) => ({ admittedTick: p.admittedTick, c: p.carriage[pid] })),
  ];
  const a = st.stats.acquisitions;
  const patientDays = st.stats.patientTicks / TICKS_PER_DAY;
  const everColonized = stays.filter((s) => s.c && s.c.colonizedTick !== null);
  const infected = everColonized.filter((s) => s.c!.infectedTick !== null);
  const acquired = stays.filter(
    (s) => s.c && s.c.colonizedTick !== null && s.c.acquiredBy !== 'import' && s.c.acquiredBy !== 'scripted',
  );
  return {
    acqPer1000: ((a.hands + a.environment + a.sink + a.equipment) / Math.max(1, patientDays)) * 1000,
    importPrevalence: a.import / Math.max(1, st.stats.initialCensus + st.stats.admitted),
    infectedFraction: everColonized.length ? infected.length / everColonized.length : NaN,
    daysToAcquisition: median(acquired.map((s) => (s.c!.colonizedTick! - s.admittedTick) / TICKS_PER_DAY)),
    daysColonizedToInfection: median(
      infected.map((s) => (s.c!.infectedTick! - s.c!.colonizedTick!) / TICKS_PER_DAY),
    ),
    hygieneCompliance: st.stats.hygieneActions / Math.max(1, st.stats.hygieneOpportunities),
    ssiPer100:
      (100 * stays.filter((s) => s.c?.site === 'surgicalSite').length) /
      Math.max(1, st.stats.initialCensus + st.stats.admitted),
    lateFraction: (() => {
      // Las ISQ en casa también quedan marcadas como surgicalSite en el paciente que se fue.
      const late = st.stats.lateInfections; // lateCases se vacía al detectarlas: se usa el contador
      const total = infected.filter((s) => s.c!.site === 'surgicalSite').length;
      return total ? late / total : NaN;
    })(),
  };
}

function summarize(xs: number[]): { mean: number; p10: number; p90: number } {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return { mean: NaN, p10: NaN, p90: NaN };
  const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))]!;
  return { mean: v.reduce((s, x) => s + x, 0) / v.length, p10: q(0.1), p90: q(0.9) };
}

const FORMAT: Record<Metric, (x: number) => string> = {
  acqPer1000: (x) => x.toFixed(1),
  importPrevalence: (x) => `${(x * 100).toFixed(1)} %`,
  infectedFraction: (x) => `${(x * 100).toFixed(1)} %`,
  daysToAcquisition: (x) => x.toFixed(1),
  daysColonizedToInfection: (x) => x.toFixed(1),
  hygieneCompliance: (x) => `${(x * 100).toFixed(0)} %`,
  lateFraction: (x) => `${(x * 100).toFixed(0)} %`,
  ssiPer100: (x) => x.toFixed(1),
};

const percent = (x: number) => `${(x * 100).toFixed(1)} %`;
const LINE_FORMAT: Record<LineMetric, (x: number) => string> = {
  lineUse: percent,
  phlebitisPer1000: (x) => x.toFixed(1),
  phlebitisPer100: (x) => x.toFixed(1),
  lineSigns: percent,
  pvcBacteremia: (x) => x.toFixed(2),
  cvcBacteremia: (x) => x.toFixed(2),
  late72: percent,
  complicated: percent,
  endocarditis: percent,
  deaths30: percent,
  careLessPhlebitis: percent,
  careLessBacteremia: percent,
};

/** Una partida con la práctica habitual y la misma con la revisión sistemática de las vías. */
interface LineArms {
  usual: LineCounts;
  care: LineCounts;
}

/** Métricas de las vías a partir de los recuentos sumados. `amplification` devuelve las tasas a la escala real. */
export function lineMetrics(
  { usual: u, care: c }: LineArms,
  amplification: number,
): Record<LineMetric, number> {
  const bacteremias = u.pvcBacteremias + u.cvcBacteremias;
  const phlebitisPer100 = (n: LineCounts) => (100 * n.phlebitis) / n.lines;
  const pvcRate = (n: LineCounts) => (1000 * n.pvcBacteremias) / n.patientDays / amplification;
  return {
    lineUse: u.lineDays / u.patientDays,
    phlebitisPer1000: (1000 * u.phlebitis) / u.lineDays,
    phlebitisPer100: phlebitisPer100(u),
    lineSigns: u.signDays / u.lineDays,
    pvcBacteremia: pvcRate(u),
    cvcBacteremia: (1000 * u.cvcBacteremias) / u.cvcDays / amplification,
    late72: u.late72 / u.pvcBacteremias,
    endocarditis: u.endocarditis / bacteremias,
    complicated: (u.endocarditis + u.metastatic) / bacteremias,
    deaths30: u.deaths30 / bacteremias,
    careLessPhlebitis: 1 - phlebitisPer100(c) / phlebitisPer100(u),
    careLessBacteremia: 1 - pvcRate(c) / pvcRate(u),
  };
}

const sumArms = (xs: readonly LineArms[]): LineArms =>
  xs.reduce((a, b) => ({ usual: addCounts(a.usual, b.usual), care: addCounts(a.care, b.care) }), {
    usual: emptyCounts(),
    care: emptyCounts(),
  });

/** Intervalo del 95 % de cada métrica, remuestreando partidas enteras (percentiles, con generador fijo). */
function bootstrap(
  arms: readonly LineArms[],
  amplification: number,
  rounds = 400,
): Record<LineMetric, [number, number]> {
  const rng = Rng.from(20260101, 'bootstrap');
  const draws: Record<LineMetric, number>[] = [];
  for (let i = 0; i < rounds; i++)
    draws.push(
      lineMetrics(sumArms(arms.map(() => arms[Math.floor(rng.next() * arms.length)]!)), amplification),
    );
  const out = {} as Record<LineMetric, [number, number]>;
  for (const k of Object.keys(LINE_FORMAT) as LineMetric[]) {
    const xs = draws.map((d) => d[k]).sort((a, b) => a - b);
    out[k] = [xs[Math.floor(0.025 * rounds)]!, xs[Math.floor(0.975 * rounds)]!];
  }
  return out;
}

interface Job {
  scenario: string;
  seeds: number[];
}
interface Measured {
  scenario: string;
  seed: number;
  sample: CalibrationSample;
  arms: LineArms | null;
}

function runJob(job: Job): Measured[] {
  const sc = SCENARIOS[job.scenario]!;
  return job.seeds.map((seed) => ({
    scenario: sc.id,
    seed,
    sample: measure(sc, seed),
    arms: sc.lines ? { usual: countLines(sc, seed, false), care: countLines(sc, seed, true) } : null,
  }));
}

/** Reparte las semillas de todos los escenarios entre los hilos, de pocas en pocas. */
async function measureAll(jobs: Job[], threads: number): Promise<Measured[]> {
  const queue = [...jobs];
  const out: Measured[] = [];
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise<void>((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), {
            execArgv: ['--import', 'tsx'],
            workerData: 'calibrate',
          });
          const next = () => {
            const job = queue.shift();
            if (job) w.postMessage(job);
            else void w.terminate().then(() => resolve());
          };
          w.on('message', (m: Measured[] | 'ready') => {
            if (m !== 'ready') out.push(...m);
            next();
          });
          w.on('error', reject);
        }),
    ),
  );
  return out;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const arg = (k: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const n = Number(arg('n') ?? 200);
  const only = arg('scenario');
  const threads = Math.max(1, Number(arg('threads') ?? availableParallelism() - 1));
  const chosen = Object.values(SCENARIOS).filter((sc) => !only || sc.id === only);
  const CHUNK = 10;
  const jobs: Job[] = [];
  for (const sc of chosen)
    for (let s = 1; s <= n; s += CHUNK)
      jobs.push({
        scenario: sc.id,
        seeds: Array.from({ length: Math.min(CHUNK, n - s + 1) }, (_, i) => s + i),
      });
  const measured = (await measureAll(jobs, threads)).sort((a, b) => a.seed - b.seed);

  const lines: string[] = [
    '# Calibración frente a la literatura',
    '',
    `Partidas sin intervenir (contrafactual), ${n} semillas por escenario. Media y percentiles 10–90 de cada métrica por partida. Generado con \`npm run calibrate\`.`,
    '',
    'Una diana «en rango» indica que la media cae dentro del intervalo aceptado. Los intervalos y su justificación están en `tools/calibrationTargets.ts`; las fuentes, en `REFERENCES.md`.',
    '',
  ];
  let failures = 0;
  for (const sc of chosen) {
    const mine = measured.filter((m) => m.scenario === sc.id);
    const samples = mine.map((m) => m.sample);
    lines.push(
      `## ${sc.id}`,
      '',
      '| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |',
      '|---|---|---|---|---|---|',
    );
    for (const t of CALIBRATION_TARGETS[sc.id] ?? []) {
      const sm = summarize(samples.map((x) => x[t.metric]));
      const ok = sm.mean >= t.min && sm.mean <= t.max;
      if (!ok) failures++;
      const f = FORMAT[t.metric];
      lines.push(
        `| ${t.label} | ${f(sm.mean)} | ${f(sm.p10)}–${f(sm.p90)} | ${f(t.min)}–${f(t.max)} | ${t.source} | ${ok ? 'en rango' : '**fuera**'} |`,
      );
      console.log(`${sc.id} ${t.metric}: ${f(sm.mean)} [${f(t.min)}–${f(t.max)}] ${ok ? 'ok' : 'FUERA'}`);
    }
    lines.push('');
    if (!sc.lines) continue;

    const amplification = sc.lines.bacteremia.amplification;
    const arms = mine.map((m) => m.arms!);
    const total = sumArms(arms);
    const value = lineMetrics(total, amplification);
    const ci = bootstrap(arms, amplification);
    const events = total.usual.pvcBacteremias + total.usual.cvcBacteremias;
    lines.push(
      `### ${sc.id}: vías, flebitis y bacteriemia`,
      '',
      `Sucesos raros: se suman las ${n} partidas antes de dividir (${events} bacteriemias) y el intervalo del 95 % sale de remuestrear partidas enteras. En el juego las bacteriemias son ${amplification} veces más frecuentes que en la realidad para que quepan en doce semanas; aquí las tasas se comparan sin esa amplificación.`,
      '',
      '| Métrica | Modelo | IC 95 % | Diana | Fuente | |',
      '|---|---|---|---|---|---|',
    );
    for (const t of LINE_TARGETS) {
      const x = value[t.metric];
      const ok = x >= t.min && x <= t.max;
      if (!ok) failures++;
      const f = LINE_FORMAT[t.metric];
      const [lo, hi] = ci[t.metric];
      lines.push(
        `| ${t.label} | ${f(x)} | ${f(lo)}–${f(hi)} | ${f(t.min)}–${f(t.max)} | ${t.source} | ${ok ? 'en rango' : '**fuera**'} |`,
      );
      console.log(
        `${sc.id} ${t.metric}: ${f(x)} (${f(lo)}–${f(hi)}) [${f(t.min)}–${f(t.max)}] ${ok ? 'ok' : 'FUERA'}`,
      );
    }
    lines.push('');
  }
  const out = arg('out') ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'reports', 'calibration.md');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join('\n'));
  console.log(
    `\n${failures === 0 ? 'Todas las dianas en rango' : `${failures} dianas fuera de rango`} → ${out}`,
  );
}

if (isMainThread) {
  if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
    main().catch((e: unknown) => {
      console.error(e);
      process.exit(1);
    });
} else if (workerData === 'calibrate') {
  parentPort!.on('message', (job: Job) => parentPort!.postMessage(runJob(job)));
  parentPort!.postMessage('ready');
}
