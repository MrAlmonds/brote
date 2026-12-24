import { describe, expect, it } from 'vitest';
import {
  DISH_R,
  FIRST_WAVE,
  damage,
  newArcade,
  spawn,
  stepArcade,
  waveOf,
  type Arcade,
  type Controls,
} from '../src/game/logic/arcade';
import { Rng } from '../src/engine/rng';

const idle: Controls = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, weapon: 'gel', zone: false };
/** Una placa sin oleadas: solo lo que se pone. */
function empty(): Arcade {
  const s = newArcade(1);
  s.wave = 1;
  s.rest = Infinity;
  s.waveT = -Infinity;
  return s;
}
const run = (s: Arcade, c: Controls, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) stepArcade(s, c, 1 / 60);
};

describe('Zona de inhibición', () => {
  it('el gel no hace nada a las esporas y el jabón sí', () => {
    expect(damage('spore', 'gel')).toBe(0);
    for (const weapon of ['gel', 'soap'] as const) {
      const s = empty();
      spawn(s, 'spore', 80, 0, false);
      run(s, { ...idle, ax: 1, fire: true, weapon }, 2);
      expect(s.germs.length).toBe(weapon === 'gel' ? 1 : 0);
    }
  });

  it('C. difficile deja una espora salvo si se la lleva el jabón', () => {
    for (const weapon of ['gel', 'soap'] as const) {
      const s = empty();
      spawn(s, 'cdiff', 90, 0, false).hp = 0.5;
      run(s, { ...idle, ax: 1, fire: true, weapon }, 0.3);
      expect(s.germs.map((g) => g.kind)).toEqual(weapon === 'gel' ? ['spore'] : []);
    }
  });

  it('el antibiótico mata a las sensibles, deja a las resistentes y las hace más frecuentes', () => {
    const s = empty();
    spawn(s, 'coccus', 200, 0, false);
    spawn(s, 'coccus', -200, 0, true);
    const before = s.resistance;
    stepArcade(s, { ...idle, zone: true }, 1 / 60);
    run(s, idle, 0.8);
    expect(s.germs.map((g) => g.resistant)).toEqual([true]);
    expect(s.resistance).toBeGreaterThan(before);
    expect(s.doses).toBe(1);
  });

  it('un bacilo resistente puede pasar el plásmido al de al lado', () => {
    const s = empty();
    s.safe = 99;
    spawn(s, 'rod', 300, 0, true);
    spawn(s, 'rod', 345, 0, false);
    run(s, idle, 8);
    expect(s.germs.every((g) => g.resistant)).toBe(true);
  });

  it('cada especie se estrena en su oleada', () => {
    for (const [n, kind] of Object.entries(FIRST_WAVE))
      for (let seed = 0; seed < 20; seed++) expect(waveOf(Number(n), Rng.from(seed))).toContain(kind);
  });

  it('nadie se sale de la placa, siempre se acaba y con la misma semilla sale igual', () => {
    const play = () => {
      const s = newArcade(7);
      for (let i = 0; i < 60 * 240 && !s.over; i++) {
        const a = i / 40;
        const c = {
          ...idle,
          mx: Math.cos(a / 9),
          my: Math.sin(a / 9),
          ax: Math.cos(a),
          ay: Math.sin(a),
          fire: true,
        };
        stepArcade(s, c, 1 / 60);
        for (const g of s.germs) if (Math.hypot(g.x, g.y) > DISH_R + 30) throw new Error(`${g.kind} fuera`);
      }
      return [s.over, s.score, s.wave];
    };
    const one = play();
    expect(one[0]).toBe(true);
    expect(play()).toEqual(one);
  });
});
