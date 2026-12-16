import { describe, expect, it } from 'vitest';
import { parseMap } from '../src/engine';
import { buildLayout } from '../src/game/logic/layout';
import { findPath } from '../src/game/logic/pathfinding';
import { buildAreaMap } from '../src/scenarios/common-areas';

describe('planos de las zonas comunes', () => {
  it('se leen, no tienen camas y se puede ir de un extremo a otro', () => {
    for (const level of [0, -1])
      for (const width of [31, 37, 43]) {
        const map = parseMap(buildAreaMap(level, width));
        expect(map.width).toBe(width);
        expect(map.beds).toHaveLength(0);
        const { walkable } = buildLayout(map);
        expect(findPath(walkable, { x: 2, y: 6 }, { x: width - 2, y: 6 })).not.toBeNull();
      }
  });
});
