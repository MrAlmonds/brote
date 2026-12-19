import { describe, it, expect } from 'vitest';
import { Box3 } from 'three';
import { parseMap } from '../src/engine/map';
import { scenarios } from '../src/scenarios';
import { buildAreaMap } from '../src/scenarios/common-areas';
import { buildLayout } from '../src/game/logic/layout';
import { bedsideSlot } from '../src/game/view3d/wardFitout';
import { dressArea } from '../src/game/view3d/areas';
import { buildLowerStoreys } from '../src/game/view3d/building';

describe('Distribución del hospital', () => {
  for (const scenario of Object.values(scenarios)) {
    it(scenario.id + ' reserva puertas, lavabos y el lugar del personal', () => {
      const map = parseMap(scenario.map);
      let count = 0;
      for (const bed of buildLayout(map).beds) {
        const slot = bedsideSlot(map, bed);
        if (!slot) continue;
        count++;
        expect(map.tiles[Math.floor(slot.z)]![Math.floor(slot.x)]).toBe('floor');
        if (bed.door) expect(Math.abs(slot.x - bed.door.x - 0.5)).toBeGreaterThan(0.9);
        expect(Math.hypot(slot.x - bed.side.x - 0.5, slot.z - bed.side.y - 0.5)).toBeGreaterThan(0.72);
        for (const sink of map.rooms.find((r) => r.id === bed.roomId)!.sinks)
          expect(Math.hypot(slot.x - sink.x - 0.5, slot.z - sink.y - 0.5)).toBeGreaterThan(0.9);
      }
      if (scenario.id === 'uci-kpc') expect(count).toBe(8);
    });
  }
  for (const width of [31, 32, 43]) {
    for (const level of [0, -1])
      it('pasillo central libre en ' + level + ' de ancho ' + width, () => {
        const map = parseMap(buildAreaMap(level, width));
        const { blocked, group } = dressArea(level, width);
        expect(blocked.some((p) => p.y === 6)).toBe(false);
        expect(blocked.every((p) => map.tiles[p.y]?.[p.x] !== undefined)).toBe(true);
        const box = new Box3().setFromObject(group);
        expect(box.min.x).toBeGreaterThan(0.5);
        expect(box.max.x).toBeLessThan(width - 0.5);
        expect(box.min.z).toBeGreaterThan(0.5);
        expect(box.max.z).toBeLessThan(12.5);
      });
  }
  it('la fachada permanece bajo la planta activa', () => {
    for (const level of [1, 2, 3, 4]) {
      const box = new Box3().setFromObject(buildLowerStoreys(32, 13, level, { x: 31, y: 6 }));
      expect(box.max.y).toBeLessThan(0);
    }
  });
});
