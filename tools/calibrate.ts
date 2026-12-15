// Calibración: compara lo que produce el modelo sin intervenir con las dianas publicadas.
//
//   npm run calibrate -- [--n 200] [--scenario uci-kpc]
//
// Escribe reports/calibration.md. Cada diana lleva su PMID (ver REFERENCES.md). Las métricas se miden
// sobre la verdad del motor en partidas sin acciones del jugador (el contrafactual), que es la situación
// a la que se refieren los estudios: práctica habitual, sin un paquete de control específico.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSim } from '../src/engine/sim';
import { TICKS_PER_DAY } from '../src/engine/time';
import type { PathogenStatus, ScenarioDef } from '../src/engine/types';
import { scenarios as SCENARIOS } from '../src/scenarios';
import { CALIBRATION_TARGETS, type Metric } from './calibrationTargets';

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

function main(): void {
  const args = process.argv.slice(2);
  const arg = (k: string) => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const n = Number(arg('n') ?? 200);
  const only = arg('scenario');
  const lines: string[] = [
    '# Calibración frente a la literatura',
    '',
    `Partidas sin intervenir (contrafactual), ${n} semillas por escenario. Media y percentiles 10–90 de cada métrica por partida. Generado con \`npm run calibrate\`.`,
    '',
    'Una diana «en rango» indica que la media cae dentro del intervalo aceptado. Los intervalos y su justificación están en `tools/calibrationTargets.ts`; las fuentes, en `REFERENCES.md`.',
    '',
  ];
  let failures = 0;
  for (const sc of Object.values(SCENARIOS)) {
    if (only && sc.id !== only) continue;
    const samples: CalibrationSample[] = [];
    for (let s = 1; s <= n; s++) samples.push(measure(sc, s));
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
  }
  const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'reports', 'calibration.md');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join('\n'));
  console.log(
    `\n${failures === 0 ? 'Todas las dianas en rango' : `${failures} dianas fuera de rango`} → ${out}`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
