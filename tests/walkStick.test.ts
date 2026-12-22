import { describe, expect, it } from 'vitest';
import { stickToWalk } from '../src/game/logic/walkStick';

const speed = (x: number, y: number) => {
  const v = stickToWalk(x, y);
  return Math.hypot(v.x, v.y);
};

describe('mando para andar', () => {
  it('un roce no mueve', () => expect(speed(0.1, 0.1)).toBe(0));
  it('a media carrera se va despacio y a tope no se corre', () => {
    expect(speed(0, -0.5)).toBeLessThan(0.25);
    expect(speed(0, -1)).toBeCloseTo(0.75);
  });
  it('acelera sin saltos y respeta la dirección', () => {
    let last = 0;
    for (let r = 0.16; r <= 1; r += 0.02) {
      const v = speed(r, 0);
      expect(v).toBeGreaterThan(last);
      expect(v - last).toBeLessThan(0.05);
      last = v;
    }
    const v = stickToWalk(0.6, -0.6);
    expect(v.x).toBeCloseTo(-v.y);
  });
});
