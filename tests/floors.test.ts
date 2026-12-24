import { describe, expect, it } from 'vitest';
import { createGame, uciKpc } from '../src/scenarios';
import {
  STOREY,
  adjacentFloor,
  areaKey,
  areaScene,
  areaLevel,
  floorId,
  floorKey,
  floorsTopDown,
  groundDrop,
  levelOf,
} from '../src/game/logic/floors';

describe('plantas del edificio (vista)', () => {
  const h = createGame(uciKpc, 1).hospitalView();

  it('ordena las plantas de arriba abajo', () => {
    const levels = floorsTopDown(h).map((f) => f.level);
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
  });

  it('sube y baja por todas las plantas, zonas comunes incluidas, sin saltarse ninguna', () => {
    const all = floorsTopDown(h).map(floorId);
    expect(adjacentFloor(h, all[0]!, 1)).toBeNull();
    expect(adjacentFloor(h, all.at(-1)!, -1)).toBeNull();
    const visited = [all[0]!];
    let cur: string | null = all[0]!;
    while ((cur = adjacentFloor(h, cur, -1))) visited.push(cur);
    expect(visited).toEqual(all);
    expect(all.map(areaLevel).filter((l) => l !== null)).toEqual([0, -1, -2]);
    expect(adjacentFloor(h, 'no-existe', 1)).toBeNull();
  });

  it('nombra la zona y la escena de cada planta sin camas', () => {
    expect(areaKey(0)).toBe('lobby');
    expect(areaKey(-1)).toBe('lab');
    expect(areaKey(-2)).toBe('sterilization');
    expect(areaScene(0)).toBe('cafe');
    expect(areaScene(-1)).toBe('lab');
    expect(areaScene(-2)).toBe('cssd');
  });

  it('da el nivel de cada unidad y baja el suelo de la calle en proporción', () => {
    for (const f of h.floors.filter((x) => x.unitId)) expect(levelOf(h, f.unitId!)).toBe(f.level);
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
