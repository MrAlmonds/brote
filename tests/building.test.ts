import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildLowerStoreys } from '../src/game/view3d/building';

describe('plantas de debajo', () => {
  // Las baldosas tienen la cara superior en y = 0 y el zócalo en y = -0,01: nada de abajo puede llegar ahí.
  it('quedan por debajo del suelo de la planta que se mira', () => {
    for (const levels of [1, 2, 3, 4]) {
      const block = buildLowerStoreys(30, 12, levels, { x: 29, y: 6 });
      expect(new Box3().setFromObject(block).max.y).toBeLessThan(-0.05);
    }
  });
});
