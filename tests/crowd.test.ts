import { describe, expect, it } from 'vitest';
import { Crowd, ROOM, type Body } from '../src/game/logic/crowd';

const open = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => true));
const at = (id: string, x: number, y: number, more: Partial<Body> = {}): Body => ({
  id,
  x,
  y,
  walking: false,
  sideways: true,
  ...more,
});
function gaps(crowd: Crowd, bodies: Body[]): number {
  const p = bodies.map((b) => ({ x: b.x + crowd.shift(b.id).x, y: b.y + crowd.shift(b.id).y }));
  let least = Infinity;
  p.forEach((a, i) =>
    p.slice(i + 1).forEach((b) => (least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y)))),
  );
  return least;
}
const run = (crowd: Crowd, bodies: Body[], n = 30) => {
  for (let i = 0; i < n; i++) crowd.update(1 / 30, bodies);
};

describe('hueco entre el personal', () => {
  it('quien está solo no se mueve de su sitio', () => {
    const c = new Crowd(open);
    run(c, [at('a', 3, 3)]);
    expect(c.shift('a')).toEqual({ x: 0, y: 0 });
  });

  it('los que atienden la misma cama no se solapan y el primero no se aparta', () => {
    const c = new Crowd(open);
    run(c, [at('a', 3, 3)]);
    const all = ['a', 'b', 'c', 'd'].map((id) => at(id, 3, 3));
    run(c, all);
    expect(gaps(c, all)).toBeGreaterThanOrEqual(ROOM - 1e-6);
    expect(c.shift('a')).toEqual({ x: 0, y: 0 });
    expect(c.settling('d')).toBe(false);
  });

  it('nadie se aparta hacia la cama ni hacia la pared', () => {
    const map = open.map((r) => [...r]);
    map[4]![3] = false;
    map[3]![2] = false;
    const c = new Crowd(map);
    const all = ['a', 'b', 'c'].map((id) => at(id, 3, 3));
    run(c, all);
    expect(gaps(c, all)).toBeGreaterThanOrEqual(ROOM - 1e-6);
    for (const b of all) {
      const s = c.shift(b.id);
      expect(map[Math.round(3 + s.y)]![Math.round(3 + s.x)]).toBe(true);
    }
  });

  it('dos que andan juntos se separan y, al quedarse solos, vuelven a su camino', () => {
    const c = new Crowd(open);
    const two = [at('a', 3, 3, { walking: true }), at('b', 3, 3, { walking: true })];
    run(c, two);
    expect(gaps(c, two)).toBeGreaterThan(0.45);
    run(c, [two[0]!]);
    expect(Math.hypot(c.shift('a').x, c.shift('a').y)).toBeLessThan(1e-6);
  });

  it('en pausa no se mueve nadie', () => {
    const c = new Crowd(open);
    const all = [at('a', 3, 3), at('b', 3, 3)];
    run(c, all);
    const before = c.shift('b');
    c.update(0, all);
    expect(c.shift('b')).toEqual(before);
  });
});
