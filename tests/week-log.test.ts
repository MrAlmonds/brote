import { describe, expect, it } from 'vitest';
import { WeekLog } from '../src/game/logic/weekLog';
import { createGame, scenarios } from '../src/scenarios';

const ids = Object.keys(scenarios);

function play(id: string, days: number, setup: (sim: ReturnType<typeof createGame>) => void = () => {}) {
  const sim = createGame(scenarios[id]!, 8);
  const log = new WeekLog();
  log.record(sim.getView());
  setup(sim);
  while (sim.state.status === 'running' && sim.state.tick < days * 24) {
    sim.step();
    log.record(sim.getView());
  }
  return { sim, log };
}

describe('cierre de semana', () => {
  it.each(ids)('%s: un cierre por reunión, con las cuentas del motor y sin perder gasto', (id) => {
    const { sim, log } = play(id, 30, (s) => {
      s.dispatch({ type: 'setAdmissionScreening', enabled: true });
      s.dispatch({ type: 'setWeeklyScreening', enabled: true });
      s.dispatch({ type: 'setAudit', enabled: true });
      s.dispatch({ type: 'hygieneCampaign' });
    });
    const { open, resolved } = sim.getView().dialogs;
    const meetings = [...resolved, ...open].filter((d) => d.eventId === 'weeklyMeeting');
    expect(log.reports.map((r) => r.week)).toEqual([1, 2, 3, 4]);
    for (const m of meetings) {
      const r = log.of(m.id)!;
      expect(r.cases).toBe(m.data.cases);
      expect(r.before).toBe(m.data.before);
      expect(r.acquired).toBeLessThanOrEqual(r.cases);
      const sum = r.spending.reduce((n, s) => n + s.euros, 0);
      expect(sum).toBeCloseTo(r.spent, 4);
    }
    const first = log.reports[0]!;
    expect(first.trend).toBe('first');
    const hands = first.practices.find((p) => p.id === 'hands')!;
    expect(hands.by).toEqual(['campaign', 'audit']);
    expect(hands.verdict).toBe('first');
  });

  it('una campaña sin auditoría sale como no medida', () => {
    const { log } = play('uci-kpc', 8, (s) => s.dispatch({ type: 'hygieneCampaign' }));
    const hands = log.reports[0]!.practices.find((p) => p.id === 'hands')!;
    expect(hands).toMatchObject({ now: null, verdict: 'unmeasured', by: ['campaign'] });
  });

  it('sin hacer nada no se atribuye nada a ninguna medida', () => {
    const { log } = play('uci-kpc', 15);
    for (const r of log.reports) expect(r.practices.filter((p) => p.id !== 'precautions')).toEqual([]);
  });
});
