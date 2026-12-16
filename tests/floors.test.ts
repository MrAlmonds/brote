import { describe, expect, it } from 'vitest';
import { createGame, uciKpc } from '../src/scenarios';
import {
  STOREY,
  adjacentFloor,
  floorKey,
  floorsTopDown,
  groundDrop,
  levelOf,
  navigable,
} from '../src/game/logic/floors';

describe('plantas del edificio (vista)', () => {
  const h = createGame(uciKpc, 1).hospitalView();

  it('ordena las plantas de arriba abajo y solo deja ir a las que tienen camas', () => {
    const levels = floorsTopDown(h).map((f) => f.level);
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    const nav = navigable(h);
    expect(nav.length).toBeGreaterThan(1);
    expect(nav.every((f) => f.unitId !== null)).toBe(true);
    expect(nav.length).toBeLessThan(h.floors.length);
  });

  it('sube y baja por las plantas con camas sin saltarse ninguna', () => {
    const nav = navigable(h);
    const top = nav[0]!.unitId!;
    const bottom = nav[nav.length - 1]!.unitId!;
    expect(adjacentFloor(h, top, 1)).toBeNull();
    expect(adjacentFloor(h, bottom, -1)).toBeNull();
    // Bajando desde arriba se recorren todas en orden.
    const visited = [top];
    let cur: string | null = top;
    while ((cur = adjacentFloor(h, cur, -1))) visited.push(cur);
    expect(visited).toEqual(nav.map((f) => f.unitId));
    expect(adjacentFloor(h, 'no-existe', 1)).toBeNull();
  });

  it('da el nivel de cada unidad y baja el suelo de la calle en proporción', () => {
    for (const f of navigable(h)) expect(levelOf(h, f.unitId!)).toBe(f.level);
    expect(levelOf(null, 'x')).toBe(0);
    expect(groundDrop(0)).toBe(0);
    expect(groundDrop(-1)).toBe(0);
    expect(groundDrop(3)).toBeCloseTo(3 * STOREY);
  });

  it('rotula los botones del ascensor', () => {
    expect(floorKey(-1)).toBe('S');
    expect(floorKey(-2)).toBe('S2');
    expect(floorKey(0)).toBe('B');
    expect(floorKey(4)).toBe('4');
  });
});
