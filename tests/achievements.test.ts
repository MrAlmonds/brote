import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_IDS,
  achievementsOf,
  buildDebrief,
  createSim,
  earnedAchievements,
  TICKS_PER_DAY,
  type AchievementContext,
  type Debrief,
} from '../src/engine';
import { medicinaSarm, uciKpc } from '../src/scenarios';
import es from '../src/i18n/es.json';
import ca from '../src/i18n/ca.json';
import en from '../src/i18n/en.json';

/** Informe mínimo: todo «neutro», para que cada prueba encienda solo lo que quiere comprobar. */
function fakeDebrief(over: Partial<Debrief> = {}): Debrief {
  const base = {
    result: {
      outcome: { reason: 'completed' as const, cause: null, tick: 84 * TICKS_PER_DAY },
      score: 0,
      items: [{ id: 'cost' as const, value: 10_000, points: 0 }],
      stars: 1,
      objectives: [],
      player: { acquired: 5, infections: 2, attributableDeaths: 1 },
      counterfactual: { acquired: 9, infections: 4, attributableDeaths: 2 },
    },
    timeline: [],
    detection: { realCarriers: 0, detectedCarriers: 0, neverDetected: 0 },
    decisions: [],
    alerts: [],
    deaths: {
      total: 0,
      byCause: {} as Debrief['deaths']['byCause'],
      infectionUndetected: 0,
      escalations: 0,
      rescued: 0,
    },
    operatingRooms: [],
    events: [],
    expert: null,
    usual: null,
    refusedReturnDay: null,
    hygiene: { observed: null, observedOpportunities: 0, realAuditedWeeks: null, real: 0.35 },
    hospital: null,
    lines: null,
    film: {
      mine: { pathogen: 'mrsa', endTick: 0, stays: [], carriers: [], falseAlarms: [], deaths: [] },
      none: null,
    },
  } as unknown as Debrief;
  return { ...base, ...over };
}

const ctx = (over: Partial<Debrief> = {}, extra: Partial<AchievementContext> = {}): AchievementContext => ({
  scenarioId: 'medicina-sarm',
  debrief: fakeDebrief(over),
  stars: {},
  ...extra,
});

describe('logros', () => {
  it('cada logro tiene un identificador único, un icono que existe y textos en los tres idiomas', () => {
    expect(new Set(ACHIEVEMENT_IDS).size).toBe(ACHIEVEMENTS.length);
    const icons = readFileSync('src/ui/Icon.tsx', 'utf8');
    for (const a of ACHIEVEMENTS) {
      expect(icons, a.id).toContain(`  ${a.icon}:`);
      for (const [name, dict] of [
        ['es', es],
        ['ca', ca],
        ['en', en],
      ] as const) {
        const got = (dict.ui.achievements as unknown as Record<string, { title: string; body: string }>)[
          a.id
        ];
        expect(got?.title, `${a.id} (${name})`).toBeTruthy();
        expect(got?.body, `${a.id} (${name})`).toBeTruthy();
      }
    }
  });

  it('los logros de una planta son los generales más los suyos', () => {
    const general = ACHIEVEMENTS.filter((a) => !a.scenarioId).length;
    expect(achievementsOf('uci-kpc')).toHaveLength(general);
    expect(achievementsOf('medicina-sarm').length).toBeGreaterThan(general);
    expect(achievementsOf('medicina-sarm').map((a) => a.id)).toContain('safeLine');
    // Un logro de las vías no se puede conseguir en una planta que no las tiene.
    expect(
      earnedAchievements(ctx({ lines: { bacteremias: 0 } as Debrief['lines'] }, { scenarioId: 'uci-kpc' })),
    ).not.toContain('safeLine');
  });

  it('se consiguen con lo que hizo quien juega, no con lo que vio la auditoría', () => {
    expect(earnedAchievements(ctx({ hygiene: { ...fakeDebrief().hygiene, real: 0.6 } }))).toContain(
      'byExample',
    );
    // Una auditoría que mide muy alto no basta: cuenta el cumplimiento real.
    expect(
      earnedAchievements(ctx({ hygiene: { ...fakeDebrief().hygiene, observed: 0.95, real: 0.4 } })),
    ).not.toContain('byExample');
  });

  it('las órdenes rechazadas no cuentan', () => {
    const checks = (rejected: string | null) =>
      Array.from({ length: 8 }, (_, i) => ({
        tick: i,
        action: { type: 'checkCleaning' as const, bedId: 'B01' },
        rejected,
      }));
    expect(earnedAchievements(ctx({ decisions: checks(null) }))).toContain('blackLight');
    expect(earnedAchievements(ctx({ decisions: checks('noHours') }))).not.toContain('blackLight');
  });

  it('a quien cesan no se le dan los logros de resultado', () => {
    const fired = {
      ...fakeDebrief().result,
      outcome: { reason: 'fired' as const, cause: 'trust' as const, tick: 100 },
    };
    const none = { ...fired, player: { acquired: 0, infections: 0, attributableDeaths: 0 } };
    expect(earnedAchievements(ctx({ result: none as Debrief['result'] }))).not.toContain('nipped');
    expect(earnedAchievements(ctx({ result: none as Debrief['result'] }))).not.toContain('noDeaths');
  });

  it('«las quince estrellas» mira toda la campaña', () => {
    const four = { 'uci-kpc': 3, 'medicina-sarm': 3, 'geriatria-cdiff': 3, 'cirugia-isq': 3 };
    const full = { ...four, 'onco-aspergillus': 3 };
    expect(earnedAchievements(ctx({}, { stars: four }))).not.toContain('allStars');
    expect(earnedAchievements(ctx({}, { stars: full }))).toContain('allStars');
    expect(earnedAchievements(ctx({}, { stars: { ...full, 'cirugia-isq': 2 } }))).not.toContain('allStars');
  });

  it('se calculan sobre una partida de verdad sin fallar', () => {
    const sim = createSim(uciKpc, 7, { ignoreGameOver: true });
    sim.dispatch({ type: 'startInvestigation' });
    sim.run(TICKS_PER_DAY * 10);
    const d = buildDebrief(sim);
    const earned = earnedAchievements({ scenarioId: 'uci-kpc', debrief: d, stars: {} });
    for (const id of earned) expect(ACHIEVEMENT_IDS).toContain(id);
  });

  it('en medicina, una partida sin vías con problemas consigue «la vía, a su hora»', () => {
    const sim = createSim({ ...medicinaSarm, events: [] }, 3, { ignoreGameOver: true });
    sim.dispatch({ type: 'setLineCare', enabled: true });
    sim.runToEnd();
    const d = buildDebrief(sim);
    const earned = earnedAchievements({ scenarioId: 'medicina-sarm', debrief: d, stars: {} });
    expect(earned.includes('safeLine')).toBe((d.lines?.bacteremias ?? 1) === 0);
  });
});
