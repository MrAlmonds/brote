import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAMPAIGN } from '../src/engine/achievements';
import { parseMap } from '../src/engine/map';
import { buildLayout } from '../src/game/logic/layout';
import { CAMPAIGN_ORDER, hospital, scenarios } from '../src/scenarios';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

describe.each(CAMPAIGN_ORDER)('plano de %s', (id) => {
  const map = parseMap(scenarios[id]!.map);
  const layout = buildLayout(map);

  it('cada cama tiene el cabecero contra una pared, sin puerta detrás ni a los pies', () => {
    for (const b of layout.beds) {
      const toFeet = b.headDown ? -1 : 1;
      expect(map.tiles[b.y - toFeet]![b.x], `${b.id}: cabecero`).toBe('wall');
      expect(map.tiles[b.y + toFeet]![b.x], `${b.id}: pies`).toBe('floor');
      expect(layout.walkable[b.side.y]![b.side.x], `${b.id}: sitio al lado`).toBe(true);
    }
  });

  it('el muro exterior solo se abre en la entrada', () => {
    map.tiles.forEach((row, y) =>
      row.forEach((tile, x) => {
        if (x > 0 && y > 0 && x < map.width - 1 && y < map.height - 1) return;
        expect(['wall', 'entrance'], `(${x}, ${y})`).toContain(tile);
      }),
    );
  });
});

describe('todas las plantas están en todas partes', () => {
  it('el edificio de Godot tiene todas las plantas y sabe en cuál está cada unidad', () => {
    const top = Math.max(...hospital.floors.map((f) => f.level));
    expect(read('godot/exterior/exterior.gd')).toContain(`const TOP=${top}\n`);
    const view = read('godot/hospital.gd');
    for (const f of hospital.floors) if (f.unitId) expect(view).toContain(`"${f.unitId}":${f.level}`);
  });

  it('el logro de todas las estrellas pide las de toda la campaña', () => {
    expect([...CAMPAIGN].sort()).toEqual([...CAMPAIGN_ORDER].sort());
  });
});
