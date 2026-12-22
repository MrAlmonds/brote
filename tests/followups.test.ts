import { describe, expect, it } from 'vitest';
import { createSim, type EventId, type Sim } from '../src/engine';
import { EVENT_SPECS, openDialog } from '../src/engine/events';
import { scenarios } from '../src/scenarios';
import { EVENT_SPEAKERS } from '../src/scenarios/uci-kpc/characters';

const uci = scenarios['uci-kpc']!;
const med = scenarios['medicina-sarm']!;
const DAY = 24;

/** Partida con un único aviso abierto a mano (y sin los sorteados), para seguir su continuación. */
function start(id: EventId, option: string, scenario = med): Sim {
  const keep = scenario.events.filter((e) => e.trigger.kind === 'followUp' || e.trigger.kind === 'weekly');
  const sc = { ...scenario, events: keep };
  const sim = createSim(sc, 3, { ignoreGameOver: true });
  sim.run(10);
  const s = sim.getTruth() as Sim['state'];
  s.meters.pciHours = 40;
  const d = openDialog({ state: s, scenario: sc, tick: s.tick, events: [] }, id);
  sim.dispatch({ type: 'resolveEvent', dialogId: d.id, option });
  sim.step();
  return sim;
}
const find = (sim: Sim, id: EventId) =>
  [...sim.state.dialogs.open, ...sim.state.dialogs.resolved].filter((d) => d.eventId === id);
const answer = (sim: Sim, id: EventId, option: string) => {
  (sim.getTruth() as Sim['state']).meters.pciHours = 40;
  sim.dispatch({
    type: 'resolveEvent',
    dialogId: sim.state.dialogs.open.find((d) => d.eventId === id)!.id,
    option,
  });
  sim.step();
};

describe('reunión del lunes', () => {
  it('sale cada lunes desde la segunda semana y nunca dos a la vez', () => {
    const sim = createSim(uci, 5, { ignoreGameOver: true });
    sim.runToEnd();
    const days = find(sim, 'weeklyMeeting').map((d) => Math.floor(d.openedTick / DAY));
    expect(days).toEqual([7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77]);
  });

  it('repetir la prioridad rinde la mitad', () => {
    const sim = createSim(uci, 5, { ignoreGameOver: true });
    const amounts: number[] = [];
    for (const day of [7, 14, 21]) {
      while (sim.state.tick < day * DAY + 12) sim.step();
      answer(sim, 'weeklyMeeting', day === 21 ? 'antibiotics' : 'handHygiene');
      amounts.push(sim.state.dialogs.effects.filter((e) => e.source === 'weeklyMeeting').at(-1)!.amount);
    }
    expect(amounts[1]).toBeCloseTo(amounts[0]! / 2, 9);
    expect(amounts[2]).toBeCloseTo(-0.06, 9);
  });
});

describe('casos encadenados', () => {
  it.each([
    ['newResident', 'training', 'residentChampion'],
    ['newResident', 'ignore', 'residentCopied'],
    ['newResident', 'reportToChief', 'residentHurt'],
    ['skepticalChief', 'giveIn', 'chiefSpreads'],
  ] as const)('%s → %s trae %s, una sola vez y no las otras', (id, option, next) => {
    const sim = start(id, option);
    sim.run(30 * DAY);
    const got = find(sim, next);
    expect(got).toHaveLength(1);
    expect(got[0]!.follows).toMatchObject({ eventId: id, option });
    const others = med.events.filter(
      (e) => e.trigger.kind === 'followUp' && e.trigger.after === id && e.id !== next,
    );
    for (const o of others) expect(find(sim, o.id)).toHaveLength(0);
  });

  it('la residencia solo llama si se ha enterado, y ayudarla amortigua el golpe', () => {
    const sim = start('dischargePressure', 'keepUntilNegative');
    (sim.getTruth() as Sim['state']).dialogs.deferredReputation = [];
    expect(EVENT_SPECS.residenceCall.requires!(sim.state)).toBe(false);
    const s = sim.getTruth() as Sim['state'];
    s.dialogs.deferredReputation.push({ tick: s.tick + 14 * DAY, amount: -8, source: 'dischargePressure' });
    expect(EVENT_SPECS.residenceCall.requires!(sim.state)).toBe(true);
    openDialog({ state: s, scenario: med, tick: s.tick, events: [] }, 'residenceCall');
    answer(sim, 'residenceCall', 'help');
    expect(sim.state.dialogs.deferredReputation[0]!.amount).toBe(-2);
  });

  it('reconducir al residente corta el efecto que había dejado', () => {
    const sim = start('newResident', 'ignore');
    while (!sim.state.dialogs.open.some((d) => d.eventId === 'residentCopied')) sim.step();
    answer(sim, 'residentCopied', 'session');
    const e = sim.state.dialogs.effects.find((x) => x.source === 'newResident')!;
    expect(e.untilTick - sim.state.tick).toBeLessThanOrEqual(DAY);
  });

  it('sin intervenir, la partida es la misma con estos avisos o sin ellos', () => {
    const bare = {
      ...med,
      events: med.events.filter((e) => e.trigger.kind !== 'weekly' && e.trigger.kind !== 'followUp'),
    };
    for (const seed of [1, 2, 3]) {
      const [a, b] = [med, bare].map((sc) => {
        const sim = createSim(sc, seed, { ignoreGameOver: true });
        sim.runToEnd();
        return { truth: sim.state.truthHistory, meters: sim.state.meters };
      });
      expect(a).toEqual(b);
    }
  });

  it('todos tienen quien los presente', () => {
    for (const e of med.events) expect(EVENT_SPEAKERS[e.id], e.id).toBeDefined();
  });
});
