// Balance headless (SPEC §7): Monte Carlo de un escenario con varias estrategias automáticas.
//
//   npm run balance -- --n 500 [--scenario uci-kpc] [--seed 1] [--strategies nothing,reasonable] [--threads 8] [--unit]
//
// Por defecto cada partida es la misión dentro del hospital completo (las demás plantas vivas, traslados,
// reingresos, material compartido y gripe del personal); con --unit, la planta suelta.
//
// Escribe reports/balance-<escenario>.md y comprueba los criterios (a)–(d).
// Para cada semilla el contrafactual (sin acciones) se calcula una sola vez y lo comparten las estrategias.

import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { buildDebrief, runCounterfactual } from '../src/engine/debrief';
import { playStrategy, STRATEGIES, type StrategyId } from '../src/engine/strategies';
import { TICKS_PER_DAY } from '../src/engine/time';
import { createSim, type SimFactory } from '../src/engine/sim';
import { createGame, scenarios as SCENARIOS } from '../src/scenarios';
import { renderReport } from './report';

export interface GameRecord {
  strategy: StrategyId;
  seed: number;
  score: number;
  stars: number;
  objectives: boolean[];
  fired: boolean;
  firedCause: string | null;
  firedDay: number | null;
  acquired: number;
  cfAcquired: number;
  infections: number;
  cfInfections: number;
  deaths: number;
  cfDeaths: number;
  spent: number;
  budget: number;
  trust: number;
  morale: number;
  reputation: number;
  lostBedDays: number;
  /** SIR de adquisición con los casos conocidos, al final. */
  knownSir: number;
  realCarriers: number;
  detectedCarriers: number;
  alerts: number;
  falseAlerts: number;
  routes: {
    import: number;
    hands: number;
    environment: number;
    sink: number;
    equipment: number;
    scripted: number;
  };
  detectionDay: number | null;
  ms: number;
}

interface Job {
  scenario: string;
  seeds: number[];
  strategies: StrategyId[];
  unit: boolean;
}

function runSeed(
  scenarioId: string,
  seed: number,
  strategies: readonly StrategyId[],
  factory: SimFactory,
): GameRecord[] {
  const scenario = SCENARIOS[scenarioId];
  if (!scenario) throw new Error(`Escenario desconocido: ${scenarioId}`);
  const fullEnd = scenario.durationDays * TICKS_PER_DAY;
  const fullCf = runCounterfactual(scenario, seed, fullEnd, factory);
  return strategies.map((strategy) => {
    const t0 = performance.now();
    const sim = playStrategy(scenario, seed, strategy, Infinity, factory);
    // Si te cesan, se compara con el contrafactual hasta ese mismo momento.
    const cf =
      sim.state.tick === fullEnd ? fullCf : runCounterfactual(scenario, seed, sim.state.tick, factory);
    const d = buildDebrief(sim, cf);
    const r = d.result;
    const s = sim.state;
    const det = r.objectives.find((o) => o.id === 'earlyDetection');
    return {
      strategy,
      seed,
      score: r.score,
      stars: r.stars,
      objectives: r.objectives.map((o) => o.met),
      fired: r.outcome.reason === 'fired',
      firedCause: r.outcome.cause,
      firedDay: r.outcome.reason === 'fired' ? Math.floor(r.outcome.tick / TICKS_PER_DAY) : null,
      acquired: r.player.acquired,
      cfAcquired: r.counterfactual.acquired,
      infections: r.player.infections,
      cfInfections: r.counterfactual.infections,
      deaths: r.player.attributableDeaths,
      cfDeaths: r.counterfactual.attributableDeaths,
      spent: s.ledger.spent,
      budget: s.meters.budget,
      trust: s.meters.trust,
      morale: s.meters.morale,
      reputation: s.meters.reputation,
      lostBedDays: s.stats.lostBedTicks / TICKS_PER_DAY,
      knownSir: sim.getView().surveillance.sir.acquisition.ratio,
      realCarriers: d.detection.realCarriers,
      detectedCarriers: d.detection.detectedCarriers,
      alerts: d.alerts.length,
      falseAlerts: d.alerts.filter((a) => a.verdict === 'falsePositive').length,
      routes: { ...s.stats.acquisitions },
      detectionDay: det?.value ?? null,
      ms: performance.now() - t0,
    };
  });
}

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      out[k!] = v ?? argv[++i] ?? '';
    }
  }
  return out;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const n = Number(args.n ?? 100);
  const scenario = args.scenario ?? 'uci-kpc';
  const first = Number(args.seed ?? 1);
  const strategies = (args.strategies?.split(',') ?? STRATEGIES) as StrategyId[];
  const threads = Math.max(1, Math.min(n, Number(args.threads ?? availableParallelism() - 1)));
  if (!SCENARIOS[scenario]) throw new Error(`Escenario desconocido: ${scenario}`);

  const seeds = Array.from({ length: n }, (_, i) => first + i);
  const chunks: number[][] = Array.from({ length: threads }, () => []);
  seeds.forEach((s, i) => chunks[i % threads]!.push(s));

  console.log(`Balance ${scenario}: ${n} semillas × ${strategies.length} estrategias en ${threads} hilos…`);
  const t0 = performance.now();
  let done = 0;
  const results = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<GameRecord[]>((resolve, reject) => {
          const job: Job = { scenario, seeds: chunk, strategies, unit: 'unit' in args };
          const w = new Worker(new URL(import.meta.url), { workerData: job, execArgv: ['--import', 'tsx'] });
          const records: GameRecord[] = [];
          w.on('message', (m: GameRecord[]) => {
            records.push(...m);
            done++;
            if (done % Math.max(1, Math.floor(n / 10)) === 0) process.stdout.write(`  ${done}/${n}\n`);
          });
          w.on('error', reject);
          w.on('exit', (code) =>
            code === 0 ? resolve(records) : reject(new Error(`hilo terminado con ${code}`)),
          );
        }),
    ),
  );
  const records = results.flat().sort((a, b) => a.seed - b.seed || a.strategy.localeCompare(b.strategy));
  const seconds = (performance.now() - t0) / 1000;

  const report = renderReport({
    scenario: SCENARIOS[scenario]!,
    records,
    strategies,
    seeds,
    seconds,
    threads,
  });
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const out = args.out ?? join(root, 'reports', `balance-${scenario}.md`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, report.markdown);
  if (args.json) writeFileSync(args.json, JSON.stringify(records));
  console.log(report.summary);
  console.log(`\nInforme: ${out} (${seconds.toFixed(1)} s)`);
}

if (isMainThread) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
} else {
  const job = workerData as Job;
  const factory = job.unit ? createSim : createGame;
  for (const seed of job.seeds) parentPort!.postMessage(runSeed(job.scenario, seed, job.strategies, factory));
}
