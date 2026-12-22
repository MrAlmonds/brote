import { describe, expect, it } from 'vitest';
import { LookFinger } from '../src/game/logic/lookFinger';

describe('dedo que mira', () => {
  it('un segundo dedo no mueve la vista', () => {
    const f = new LookFinger();
    f.down(1, 200, 200);
    f.move(1, 220, 200, 400);
    f.take();
    f.down(2, 50, 700);
    f.move(2, 150, 600, 400);
    expect(f.take()).toBeNull();
    f.up(2);
    f.move(1, 260, 200, 400);
    expect(f.take()!.turn).toBeCloseTo(0.19);
  });
  it('un toque tembloroso no gira y al arrancar no hay salto', () => {
    const f = new LookFinger();
    f.down(1, 200, 200);
    f.move(1, 205, 200, 400);
    expect(f.take()).toBeNull();
    f.move(1, 210, 200, 400);
    expect(f.take()).toBeNull();
  });
  it('al soltar, manda el siguiente dedo que se pose', () => {
    const f = new LookFinger();
    f.down(1, 0, 0);
    f.up(1);
    f.down(9, 0, 0);
    f.move(9, 0, 100, 400);
    f.move(9, 0, 200, 400);
    const t = f.take()!;
    expect(t.turn).toBe(0);
    expect(t.tilt).toBeGreaterThan(0);
  });
});
