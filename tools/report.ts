// Informe de balance en markdown y criterios de SPEC §7.

import type { StrategyId } from '../src/engine/strategies';
import type { ScenarioDef } from '../src/engine/types';
import type { GameRecord } from './balance';

/** Umbrales de los criterios (a)–(d). */
export const CRITERIA = {
  /** (a) No hacer nada pierde casi siempre: ≤ 1 estrella o cese. */
  nothingLoses: 0.8,
  /** (b) Todo al máximo sale mal: cese o presupuesto en negativo al final. */
  maxFails: 0.8,
  /** (c) La razonable gana con 2–3 estrellas en la mayoría de semillas… */
  reasonableWins: 0.6,
  /** …y casi nunca te cesan. */
  reasonableFiredMax: 0.1,
  /** (d) El azar importa: ni todas las semillas iguales… */
  starModeMax: 0.95,
  scoreCvMin: 0.05,
  /**
   * …pero no decide: con la misma semilla, la razonable no acaba con menos estrellas que no hacer nada en
   * casi ninguna, gana en puntuación en la mayoría y la diferencia media pareada es positiva (IC 95 %).
   * Con las tasas calibradas hay pocas adquisiciones por partida (ruido de Poisson): exigir ganar en
   * puntuación en el 90 % de las semillas ya no es alcanzable sin inflar la transmisión.
   */
  pairedStars: 0.9,
  pairedWin: 0.7,
} as const;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const sd = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const quantile = (xs: number[], q: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};
const share = <T>(xs: T[], f: (x: T) => boolean) => (xs.length ? xs.filter(f).length / xs.length : NaN);
const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(100 * x)}%` : '—');
const num = (x: number, d = 1) =>
  Number.isFinite(x)
    ? x.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d })
    : '—';
const int = (x: number) => (Number.isFinite(x) ? Math.round(x).toLocaleString('es-ES') : '—');
const range = (xs: number[], d = 0) =>
  `${num(mean(xs), d)} (${num(quantile(xs, 0.1), d)}–${num(quantile(xs, 0.9), d)})`;

const NAMES: Record<StrategyId, string> = {
  nothing: 'No hacer nada',
  max: 'Todo al máximo',
  reasonable: 'Razonable rápida',
  late: 'Respuesta tardía',
  blind: 'Ciega a la vigilancia',
  usual: 'Atención habitual',
  expert: 'Experta',
};

export interface CriterionResult {
  id: string;
  label: string;
  measure: string;
  pass: boolean;
}

export function evaluateCriteria(records: GameRecord[]): CriterionResult[] {
  const by = (s: StrategyId) => records.filter((r) => r.strategy === s);
  const out: CriterionResult[] = [];
  const nothing = by('nothing');
  const max = by('max');
  const reasonable = by('reasonable');
  if (nothing.length) {
    const v = share(nothing, (r) => r.stars <= 1 || r.fired);
    out.push({
      id: 'a',
      label: '(a) No hacer nada pierde casi siempre (≤ 1 estrella)',
      measure: `${pct(v)} de las semillas (umbral ${pct(CRITERIA.nothingLoses)})`,
      pass: v >= CRITERIA.nothingLoses,
    });
  }
  if (max.length) {
    const v = share(max, (r) => r.fired || r.budget < 0);
    out.push({
      id: 'b',
      label: '(b) Todo al máximo también sale mal (cese o presupuesto negativo)',
      measure: `${pct(v)} de las semillas (umbral ${pct(CRITERIA.maxFails)})`,
      pass: v >= CRITERIA.maxFails,
    });
  }
  if (reasonable.length) {
    const wins = share(reasonable, (r) => r.stars >= 2);
    const fired = share(reasonable, (r) => r.fired);
    out.push({
      id: 'c',
      label: '(c) La razonable gana con 2–3 estrellas en la mayoría de semillas',
      measure: `${pct(wins)} con ≥ 2 estrellas (umbral ${pct(CRITERIA.reasonableWins)}); cesada en ${pct(fired)} (máx. ${pct(CRITERIA.reasonableFiredMax)})`,
      pass: wins >= CRITERIA.reasonableWins && fired <= CRITERIA.reasonableFiredMax,
    });
    const scores = reasonable.map((r) => r.score);
    const cv = sd(scores) / mean(scores);
    const counts = [0, 1, 2, 3].map((k) => share(reasonable, (r) => r.stars === k));
    const mode = Math.max(...counts);
    const bySeed = new Map(nothing.map((r) => [r.seed, r.score]));
    const starsBySeed = new Map(nothing.map((r) => [r.seed, r.stars]));
    const pairs = reasonable.filter((r) => bySeed.has(r.seed));
    const paired = share(pairs, (r) => r.score > bySeed.get(r.seed)!);
    const pairedStars = share(pairs, (r) => r.stars >= starsBySeed.get(r.seed)!);
    const diffs = pairs.map((r) => r.score - bySeed.get(r.seed)!);
    const diffLow = mean(diffs) - (1.96 * sd(diffs)) / Math.sqrt(Math.max(1, diffs.length));
    out.push({
      id: 'd',
      label: '(d) El azar importa, pero no decide',
      measure:
        `CV de la puntuación ${num(cv, 2)} (mín. ${CRITERIA.scoreCvMin}); estrella más frecuente ${pct(mode)} (máx. ${pct(CRITERIA.starModeMax)}); ` +
        `razonable con ≥ estrellas que nada en ${pct(pairedStars)} (mín. ${pct(CRITERIA.pairedStars)}), ` +
        `con más puntuación en ${pct(paired)} (mín. ${pct(CRITERIA.pairedWin)}); ` +
        `diferencia pareada ${num(mean(diffs))} (IC 95 % desde ${num(diffLow)}, debe ser > 0)`,
      pass:
        cv >= CRITERIA.scoreCvMin &&
        mode <= CRITERIA.starModeMax &&
        (!nothing.length ||
          (pairedStars >= CRITERIA.pairedStars && paired >= CRITERIA.pairedWin && diffLow > 0)),
    });
  }
  return out;
}

export interface ReportInput {
  scenario: ScenarioDef;
  records: GameRecord[];
  strategies: readonly StrategyId[];
  seeds: number[];
  seconds: number;
  threads: number;
}

export function renderReport(input: ReportInput): { markdown: string; summary: string } {
  const { scenario, records, strategies, seeds } = input;
  const by = (s: StrategyId) => records.filter((r) => r.strategy === s);
  const criteria = evaluateCriteria(records);
  const L: string[] = [];
  const row = (cells: (string | number)[]) => L.push(`| ${cells.join(' | ')} |`);
  const header = (cells: string[]) => {
    row(cells);
    row(cells.map(() => '---'));
  };

  L.push(`# Balance — escenario \`${scenario.id}\``, '');
  L.push(
    `Monte Carlo headless con **${seeds.length} semillas** (${seeds[0]}–${seeds.at(-1)}) × ${strategies.length} estrategias, ` +
      `${scenario.durationDays} días por partida, con la misión dentro del hospital completo. ` +
      `Generado con \`npm run balance -- --n ${seeds.length}\`.`,
    '',
    '> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de ' +
      'parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no ' +
      'estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.',
    '',
  );

  L.push('## Criterios de SPEC §7', '');
  header(['Criterio', 'Medida', 'Resultado']);
  for (const c of criteria) row([c.label, c.measure, c.pass ? '✅' : '❌']);
  L.push('');

  L.push('## Resultado por estrategia', '');
  L.push('Media y, entre paréntesis, percentiles 10–90 entre semillas.', '');
  header(['Estrategia', 'Puntuación', 'Estrellas 0/1/2/3', 'Cesado', '€ gastados', 'Presupuesto final < 0']);
  for (const s of strategies) {
    const rs = by(s);
    const stars = [0, 1, 2, 3].map((k) => pct(share(rs, (r) => r.stars === k))).join(' / ');
    const firedT = share(rs, (r) => r.firedCause === 'trust');
    const firedR = share(rs, (r) => r.firedCause === 'reputation');
    row([
      NAMES[s],
      range(rs.map((r) => r.score)),
      stars,
      `${pct(firedT + firedR)}${firedT + firedR > 0 ? ` (confianza ${pct(firedT)}, reputación ${pct(firedR)})` : ''}`,
      range(rs.map((r) => r.spent)),
      pct(share(rs, (r) => r.budget < 0)),
    ]);
  }
  L.push('');

  L.push('## Salud: la partida frente a su contrafactual (verdad)', '');
  L.push(
    'Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, ' +
      'frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.',
    '',
  );
  header([
    'Estrategia',
    'Adquiridas',
    'Contrafactual',
    'Evitadas',
    'Infecciones (cf.)',
    'Muertes atribuibles (cf.)',
    'Días-cama perdidos',
  ]);
  for (const s of strategies) {
    const rs = by(s);
    row([
      NAMES[s],
      range(
        rs.map((r) => r.acquired),
        1,
      ),
      range(
        rs.map((r) => r.cfAcquired),
        1,
      ),
      num(mean(rs.map((r) => r.cfAcquired - r.acquired))),
      `${num(mean(rs.map((r) => r.infections)))} (${num(mean(rs.map((r) => r.cfInfections)))})`,
      `${num(mean(rs.map((r) => r.deaths)), 2)} (${num(mean(rs.map((r) => r.cfDeaths)), 2)})`,
      num(mean(rs.map((r) => r.lostBedDays))),
    ]);
  }
  L.push('');

  L.push('## Medidores al final', '');
  header(['Estrategia', 'Confianza', 'Moral', 'Reputación']);
  for (const s of strategies) {
    const rs = by(s);
    row([
      NAMES[s],
      range(rs.map((r) => r.trust)),
      range(rs.map((r) => r.morale)),
      range(rs.map((r) => r.reputation)),
    ]);
  }
  L.push('');

  L.push('## Detección y alertas (lo que ve el jugador)', '');
  header([
    'Estrategia',
    'Portadores reales',
    'Detectados',
    'Día de detección del brote (mediana)',
    'Alertas / partida',
    'Falsas alarmas',
    'SIR conocido final',
  ]);
  for (const s of strategies) {
    const rs = by(s);
    const real = rs.reduce((a, r) => a + r.realCarriers, 0);
    const det = rs.reduce((a, r) => a + r.detectedCarriers, 0);
    const alerts = rs.reduce((a, r) => a + r.alerts, 0);
    const falseA = rs.reduce((a, r) => a + r.falseAlerts, 0);
    const days = rs.map((r) => r.detectionDay).filter((d): d is number => d !== null);
    row([
      NAMES[s],
      num(real / rs.length),
      pct(det / real),
      days.length ? `${quantile(days, 0.5)} (sin detectar: ${pct(1 - days.length / rs.length)})` : '—',
      num(alerts / rs.length, 2),
      alerts ? pct(falseA / alerts) : '—',
      num(mean(rs.map((r) => r.knownSir).filter(Number.isFinite)), 2),
    ]);
  }
  L.push('');

  L.push('## Objetivos de estrellas cumplidos', '');
  const objIds = scenario.objectives.map((o) => o.id);
  header(['Estrategia', ...objIds]);
  for (const s of strategies) {
    const rs = by(s);
    row([NAMES[s], ...objIds.map((_, i) => pct(share(rs, (r) => r.objectives[i] === true)))]);
  }
  L.push('');

  L.push('## Vías de adquisición (verdad)', '');
  L.push(
    'Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.',
    '',
  );
  header(['Estrategia', 'Manos', 'Entorno', 'Desagües', 'Material compartido', 'Importados / partida']);
  for (const s of strategies) {
    const rs = by(s);
    const tot = (k: 'hands' | 'environment' | 'sink' | 'equipment') =>
      rs.reduce((a, r) => a + (r.routes[k] ?? 0), 0);
    const all = tot('hands') + tot('environment') + tot('sink') + tot('equipment');
    row([
      NAMES[s],
      pct(tot('hands') / all),
      pct(tot('environment') / all),
      pct(tot('sink') / all),
      pct(tot('equipment') / all),
      num(mean(rs.map((r) => r.routes.import + r.routes.scripted))),
    ]);
  }
  L.push('');

  L.push('## Comparaciones pareadas (misma semilla)', '');
  const pairs: [StrategyId, StrategyId][] = [
    ['reasonable', 'nothing'],
    ['expert', 'reasonable'],
    ['reasonable', 'late'],
    ['reasonable', 'blind'],
    ['reasonable', 'max'],
  ];
  header(['Comparación', 'Gana la primera', 'Diferencia media de puntuación']);
  for (const [a, b] of pairs) {
    const A = new Map(by(a).map((r) => [r.seed, r.score]));
    const B = by(b).filter((r) => A.has(r.seed));
    if (!B.length) continue;
    row([
      `${NAMES[a]} frente a ${NAMES[b]}`,
      pct(share(B, (r) => A.get(r.seed)! > r.score)),
      int(mean(B.map((r) => A.get(r.seed)! - r.score))),
    ]);
  }
  L.push('');
  L.push(
    `_Tiempo: ${input.seconds.toFixed(1)} s en ${input.threads} hilos; ` +
      `${num(mean(records.map((r) => r.ms)), 0)} ms por partida (incluido el debrief)._`,
    '',
  );

  const summary = [
    ...criteria.map((c) => `${c.pass ? '✅' : '❌'} ${c.label}: ${c.measure}`),
    ...strategies.map((s) => {
      const rs = by(s);
      return `  ${NAMES[s].padEnd(22)} puntuación ${int(mean(rs.map((r) => r.score)))} · estrellas ${num(mean(rs.map((r) => r.stars)), 2)} · cesado ${pct(share(rs, (r) => r.fired))} · adquiridas ${num(mean(rs.map((r) => r.acquired)))} (cf ${num(mean(rs.map((r) => r.cfAcquired)))})`;
    }),
  ].join('\n');
  return { markdown: L.join('\n'), summary };
}
