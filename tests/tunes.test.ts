import { describe, expect, it } from 'vitest';
import { chordOf, hertz, leadOf, midiOf, STEPS, TUNES } from '../src/game/logic/tunes';

describe('canciones de los minijuegos', () => {
  it('el solfeo cuadra', () => {
    expect(hertz(midiOf('A4'))).toBe(440);
    expect(midiOf('Bb4')).toBe(midiOf('A#4'));
    expect(chordOf('Am').notes.map((n) => n - chordOf('Am').root - 24)).toEqual([0, 3, 7, 12]);
  });

  it.each(Object.entries(TUNES))('%s: compases completos y notas en su registro', (_, tune) => {
    expect(tune.lead).toHaveLength(tune.chords.length);
    expect(tune.plan).toHaveLength(tune.chords.length);
    for (const bar of tune.lead)
      expect(
        bar.split(' ').reduce((n, x) => n + Number(x.split(':')[1]), 0),
        bar,
      ).toBe(STEPS);
    for (const g of tune.grooves)
      for (const line of [g.bass, g.kick, g.snare, g.hat]) expect(line).toHaveLength(STEPS);
    for (const i of tune.plan) expect(tune.grooves[i]).toBeDefined();
    for (const c of tune.chords) chordOf(c);
    for (const n of leadOf(tune)) expect(n.midi >= midiOf('G4') && n.midi <= midiOf('E6')).toBe(true);
  });

  it('en el primer tiempo de cada compás la melodía cae casi siempre en el acorde', () => {
    for (const tune of Object.values(TUNES)) {
      const on = leadOf(tune).filter((n) => n.at % STEPS === 0);
      const good = on.filter((n) =>
        chordOf(tune.chords[n.at / STEPS]!).notes.some((k) => (k - n.midi) % 12 === 0),
      );
      expect(good.length / on.length).toBeGreaterThan(0.8);
    }
  });
});
