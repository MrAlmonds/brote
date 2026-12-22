import { describe, expect, it } from 'vitest';
import { bedPlan, nearestBed } from '../src/game/logic/bedPlan';
import { createGame, scenarios } from '../src/scenarios';

const ids = Object.keys(scenarios);

describe('plano de camas', () => {
  it.each(ids)('%s: están todas las camas, dentro del plano y sin nada que no se conozca', (id) => {
    const sim = createGame(scenarios[id]!, 8);
    const unit = sim.units[id]!;
    const view = sim.unitView(id);
    const plan = bedPlan(unit.map, view, scenarios[id]!.pathogens[0]!.id);
    expect(plan.beds.map((b) => b.id).sort()).toEqual(view.beds.map((b) => b.id).sort());
    for (const b of plan.beds) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(plan.width);
      expect(b.y).toBeGreaterThan(0);
      expect(b.y).toBeLessThan(plan.height);
    }
    const patients = view.beds.filter((b) => b.patient).length;
    expect(plan.counts.positive + plan.counts.unknown + plan.counts.negative).toBe(patients);
  });

  it('un toque impreciso va a la cama más cercana y uno lejos de todas, a ninguna', () => {
    const plan = {
      width: 40,
      height: 13,
      rooms: [],
      counts: { positive: 0, unknown: 0, negative: 0 },
      beds: [
        { id: 'A', x: 2, y: 2, state: 'unknown' as const },
        { id: 'B', x: 6, y: 2, state: 'infected' as const },
      ],
    };
    expect(nearestBed(plan, 3, 3)).toBe('A');
    expect(nearestBed(plan, 5, 1)).toBe('B');
    expect(nearestBed(plan, 30, 10)).toBeNull();
  });
});
