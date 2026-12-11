import { describe, expect, it } from 'vitest';
import { parseMap } from '../src/engine/map';
import { uciKpc } from '../src/scenarios';

describe('mapa de la UCI', () => {
  const map = parseMap(uciKpc.map);

  it('tiene 12 camas con ids B01–B12', () => {
    expect(map.beds.map((b) => b.id)).toEqual(
      Array.from({ length: 12 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`),
    );
  });

  it('8 boxes individuales con una cama y un lavabo cada uno', () => {
    const singles = map.rooms.filter((r) => r.kind === 'single');
    expect(singles).toHaveLength(8);
    for (const r of singles) {
      expect(r.bedIds).toHaveLength(1);
      expect(r.sinks).toHaveLength(1);
    }
  });

  it('una sala abierta con 4 camas y lavabo', () => {
    const bay = map.rooms.find((r) => r.kind === 'bay')!;
    expect(bay.bedIds).toHaveLength(4);
    expect(bay.sinks.length).toBeGreaterThan(0);
  });

  it('tiene control de enfermería, entrada y dispensadores', () => {
    expect(map.nurseStation.length).toBeGreaterThan(0);
    expect(map.entrances.length).toBeGreaterThan(0);
    expect(map.rubs.length).toBeGreaterThanOrEqual(4);
  });

  it('cada habitación con camas tiene una puerta en su borde', () => {
    for (const r of map.rooms.filter((room) => room.bedIds.length > 0)) {
      const { x, y, w, h } = r.rect;
      const border: [number, number][] = [];
      for (let i = x; i < x + w; i++) border.push([i, y - 1], [i, y + h]);
      const hasDoor = border.some(([bx, by]) => map.tiles[by]?.[bx] === 'door');
      expect(hasDoor, r.id).toBe(true);
    }
  });
});

describe('parseMap: validación', () => {
  it('rechaza filas de distinto ancho', () => {
    expect(() => parseMap({ rows: ['###', '##'], rooms: [] })).toThrow();
  });
  it('rechaza camas fuera de una habitación', () => {
    expect(() => parseMap({ rows: ['#a#'], rooms: [] })).toThrow(/fuera/);
  });
  it('rechaza caracteres desconocidos', () => {
    expect(() => parseMap({ rows: ['#?#'], rooms: [] })).toThrow(/desconocido/);
  });
});
