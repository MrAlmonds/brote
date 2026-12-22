import { describe, expect, it } from 'vitest';
import { buildDebrief, TICKS_PER_DAY, type Debrief, type HospitalSim } from '../src/engine';
import { createGame, uciKpc } from '../src/scenarios';
import { exportSummary, floorCrossings, pickLessons } from '../src/ui/debriefData';
import { TUTORIAL_STEPS } from '../src/ui/tutorialSteps';

function play(seed: number, days: number): HospitalSim {
  const g = createGame(uciKpc, seed, { ignoreGameOver: true });
  for (let t = 0; t < days * TICKS_PER_DAY; t++) g.step();
  return g;
}

describe('el brote entre plantas (informe)', () => {
  const g = play(5, 30);

  it('registra cada entrada de un microorganismo en otra planta, de forma determinista', () => {
    const { crossings, stats } = g.hstate;
    expect(crossings.length).toBeGreaterThan(0);
    for (const c of crossings) {
      expect(c.from).not.toBe(c.to);
      expect(Object.keys(g.units)).toContain(c.to);
      if (c.route === 'equipment') expect(c.flagged).toBe(false);
    }
    expect(
      new Set(crossings.filter((c) => c.route === 'transfer').map((c) => c.tick)).size,
    ).toBeLessThanOrEqual(stats.transfers);
    expect(crossings.filter((c) => c.route === 'equipment').length).toBeLessThanOrEqual(
      stats.equipmentAcquisitions,
    );
    expect(JSON.stringify(play(5, 30).hstate.crossings)).toBe(JSON.stringify(crossings));
  });

  it('el hospital no enseña los cruces durante la partida (es estado real)', () => {
    expect(JSON.stringify(g.hospitalView())).not.toMatch(/crossing|flagged/);
  });

  it('el informe resume cada planta y la lección explica por dónde saltó', () => {
    const d = buildDebrief(g);
    const h = d.hospital!;
    expect(h.units.map((u) => u.unitId).sort()).toEqual(Object.keys(g.units).sort());
    expect(h.units.filter((u) => u.mission).map((u) => u.unitId)).toEqual([g.focus]);
    for (const u of h.units) {
      expect(u.acquired).toBeLessThanOrEqual(u.admissions);
      expect(u.detected).toBeLessThanOrEqual(u.admissions);
    }
    expect(h.reachedFloors).not.toContain(g.focus);
    const c = floorCrossings(h);
    expect(c.transfers + c.readmissions + c.equipment).toBe(h.crossings.length);
    const lesson = pickLessons(d, 0).find((l) => l.key === 'floors');
    expect(lesson).toMatchObject({ ...c, reached: h.reachedFloors.length });
    const out = exportSummary(d, { scenario: 'x', seed: 5, locale: 'es', version: '2' });
    expect(out.hospital?.crossings).toEqual(c);
  });

  it('sin cruces no hay lección de plantas', () => {
    const d = { ...buildDebrief(g), hospital: { units: [], crossings: [], reachedFloors: [] } } as Debrief;
    expect(pickLessons(d, 0).some((l) => l.key === 'floors')).toBe(false);
  });

  it('el tutorial enseña el ascensor antes de despedirse', () => {
    const i = TUTORIAL_STEPS.findIndex((s) => s.id === 'floors');
    expect(TUTORIAL_STEPS[i]!.target).toBe('.lift-panel');
    expect(TUTORIAL_STEPS[i + 1]!.id).toBe('done');
  });
});
