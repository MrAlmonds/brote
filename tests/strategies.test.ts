import { describe, expect, it } from 'vitest';
import {
  buildDebrief,
  createSim,
  playStrategy,
  STRATEGIES,
  TICKS_PER_DAY,
  truthSummary,
} from '../src/engine';
import { uciKpc } from '../src/scenarios';
import type { GameRecord } from '../tools/balance';
import { CRITERIA, evaluateCriteria, renderReport } from '../tools/report';

/** Motivos de rechazo esperables para una estrategia bien hecha (recursos o estado del momento). */
const OK_REJECTIONS = new Set([
  'noBudget',
  'noHours',
  'tooSoon',
  'noChange',
  'unknownPatient',
  'bedUnavailable',
]);

describe('estrategias automáticas', () => {
  it('son deterministas: misma semilla → misma partida', () => {
    for (const id of STRATEGIES)
      expect(playStrategy(uciKpc, 3, id).hash()).toBe(playStrategy(uciKpc, 3, id).hash());
  });

  it('solo hacen acciones válidas (los rechazos son por recursos o por el momento)', () => {
    for (const id of STRATEGIES) {
      const sim = playStrategy(uciKpc, 4, id);
      for (const l of sim.state.actionLog)
        if (l.rejected)
          expect(OK_REJECTIONS.has(l.rejected), `${id}: ${l.action.type} → ${l.rejected}`).toBe(true);
    }
  });

  it('todo al máximo acaba cesado; la razonable, no', () => {
    expect(playStrategy(uciKpc, 5, 'max').state.outcome?.reason).toBe('fired');
    expect(playStrategy(uciKpc, 5, 'reasonable').state.outcome?.reason).toBe('completed');
  });

  it('orden esperado de la transmisión: experta ≤ razonable < nada', () => {
    const acq = (id: (typeof STRATEGIES)[number]) =>
      [1, 2, 3, 4, 5, 6].reduce(
        (s, seed) => s + truthSummary(playStrategy(uciKpc, seed, id).state).acquired,
        0,
      );
    const nothing = acq('nothing');
    const reasonable = acq('reasonable');
    expect(reasonable).toBeLessThan(nothing * 0.6);
    expect(acq('expert')).toBeLessThanOrEqual(reasonable * 1.2);
  });

  it('una acción sin efecto epidemiológico no cambia la verdad (números aleatorios comunes)', () => {
    for (const seed of [7, 8]) {
      const a = createSim(uciKpc, seed);
      const b = createSim(uciKpc, seed);
      b.dispatch({ type: 'pointPrevalenceScreening' });
      b.dispatch({
        type: 'setAlertRule',
        rule: { method: 'cusum', metric: 'acquisition', shiftRatio: 2, h: 2 },
      });
      a.runToEnd();
      b.runToEnd();
      expect(truthSummary(b.state)).toEqual(truthSummary(a.state));
    }
  });

  it('el debrief puede incluir la referencia experta con la misma semilla', () => {
    const sim = createSim(uciKpc, 9);
    sim.run(30 * TICKS_PER_DAY);
    const d = buildDebrief(sim, { withExpert: true });
    expect(d.expert).not.toBeNull();
    expect(d.timeline.every((t) => t.expert !== null)).toBe(true);
    expect(d.timeline).toHaveLength(30);
  });
});

describe('informe de balance', () => {
  const rec = (strategy: GameRecord['strategy'], seed: number, p: Partial<GameRecord>): GameRecord => ({
    strategy,
    seed,
    score: 500,
    stars: 0,
    objectives: [false, false, true],
    fired: false,
    firedCause: null,
    firedDay: null,
    acquired: 10,
    cfAcquired: 10,
    infections: 2,
    cfInfections: 2,
    deaths: 0,
    cfDeaths: 0,
    spent: 0,
    budget: 1000,
    trust: 60,
    morale: 70,
    reputation: 70,
    lostBedDays: 0,
    knownSir: 1,
    realCarriers: 10,
    detectedCarriers: 3,
    alerts: 1,
    falseAlerts: 0,
    routes: { import: 2, hands: 8, environment: 0, sink: 2, equipment: 0, scripted: 1 },
    detectionDay: 12,
    ms: 1,
    ...p,
  });
  const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
  const records = seeds.flatMap((s) => [
    rec('nothing', s, { score: 400 + s, stars: s % 10 === 0 ? 2 : 0 }),
    rec('max', s, { fired: true, firedCause: 'trust', score: 50 }),
    rec('reasonable', s, { score: 900 + 40 * s, stars: s % 4 === 0 ? 2 : 3 }),
  ]);

  it('evalúa los criterios (a)–(d)', () => {
    const c = evaluateCriteria(records);
    expect(c.map((x) => x.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(c.every((x) => x.pass)).toBe(true);
  });

  it('detecta cuando no se cumplen', () => {
    const bad = records.map((r) => (r.strategy === 'reasonable' ? { ...r, stars: 1, score: 300 } : r));
    const c = evaluateCriteria(bad);
    expect(c.find((x) => x.id === 'c')!.pass).toBe(false);
    expect(c.find((x) => x.id === 'd')!.pass).toBe(false);
    expect(CRITERIA.pairedWin).toBeGreaterThan(0.5);
  });

  it('genera el markdown con todas las secciones', () => {
    const { markdown } = renderReport({
      scenario: uciKpc,
      records,
      strategies: ['nothing', 'max', 'reasonable'],
      seeds,
      seconds: 1,
      threads: 1,
    });
    for (const h of [
      'Criterios de SPEC §7',
      'Resultado por estrategia',
      'contrafactual',
      'Detección y alertas',
      'Vías de adquisición',
    ])
      expect(markdown).toContain(h);
  });
});
