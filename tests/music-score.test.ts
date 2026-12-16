import { describe, expect, it } from 'vitest';
import { BEATS_PER_BAR, CHORDS, SCORE, frequency } from '../src/app/musicScore';

describe('partitura de la música de fondo', () => {
  it('cada compás suma sus pulsos exactos', () => {
    for (const [i, bar] of SCORE.entries()) {
      const beats = bar.melody.reduce((sum, [, len]) => sum + len, 0);
      expect(beats, `compás ${i + 1}`).toBe(BEATS_PER_BAR);
    }
  });

  it('todas las notas son válidas', () => {
    const names = [
      ...Object.values(CHORDS).flat(),
      ...SCORE.flatMap((bar) => bar.melody.map(([name]) => name)).filter((name) => name !== '-'),
    ];
    for (const name of names) expect(frequency(name)).toBeGreaterThan(20);
    expect(frequency('A4')).toBe(440);
  });
});
