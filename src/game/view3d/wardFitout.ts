import * as T from 'three';
import { block, G, LAMP_MAT, GLASS_MAT, tube } from './kit';
import type { Layout } from '../logic/layout';
import type { ParsedMap } from '../../engine';
import type { Theme } from './themes';
import { finish as F } from './palette';
const flat = { shadow: false };
export function workstation(g: T.Group, x: number, z: number, len: number) {
  block(g, len, 0.34, 0.82, F.petrol, x, 0.21, z, 0.128);
  block(g, len - 0.1, 0.08, 0.72, F.night, x, 0.05, z, 0.038);
  block(g, len + 0.05, 0.06, 0.87, F.oak, x, 0.386, z, 0.028);
  for (const side of [-1, 1]) {
    block(g, len - 0.23, 0.019, 0.016, F.glow, x, 0.342, z + side * 0.412, 0, {
      ...flat,
      material: LAMP_MAT,
    });
    block(g, len - 0.26, 0.027, 0.02, F.wood, x, 0.09, z + side * 0.411, 0);
    for (let i = 0; i < Math.floor(len * 5) - 2; i++)
      block(g, 0.012, 0.22, 0.012, F.cap, x - len * 0.5 + 0.27 + i * 0.2, 0.211, z + side * 0.414, 0, flat);
    const dx = x + side * (len * 0.5 - 0.26);
    block(g, 0.4, 0.17, 0.22, F.oak, dx, 0.492, z - 0.24, 0.024);
    for (let j = 0; j < 6; j++) {
      block(
        g,
        0.043,
        0.15 + (j % 3) * 0.035,
        0.162,
        [G.lav, G.grnD, G.slate][j % 3]!,
        dx - 0.14 + 0.054 * j,
        0.558,
        z - 0.235,
        0.005,
      );
      block(g, 0.027, 0.055, 0.006, F.foam, dx - 0.14 + 0.054 * j, 0.595, z - 0.15, 0, flat);
    }
  }
}
// Se reservan el eje de la puerta, el lavabo y el acceso clínico a la cama.
export function bedsideSlot(map: ParsedMap, b: Layout['beds'][number]) {
  const room = map.rooms.find((r) => r.id === b.roomId);
  if (!room || room.kind !== 'single' || room.rect.w < 3) return;
  const { x, y, w, h } = room.rect;
  const z = y + h / 2;
  for (const cx of [x + w - 0.31, x + 0.31]) {
    if (Math.abs(cx - b.x - 0.5) < 1.2 || (b.door && Math.abs(cx - b.door.x - 0.5) < 0.94)) continue;
    if (map.tiles[Math.floor(z)]?.[Math.floor(cx)] !== 'floor') continue;
    if (room.sinks.some((s) => Math.hypot(s.x + 0.5 - cx, s.y + 0.5 - z) < 0.92)) continue;
    if (Math.hypot(b.side.x + 0.5 - cx, b.side.y + 0.5 - z) < 0.74) continue;
    return { x: cx, z, turn: cx > x + w / 2 ? -Math.PI / 2 : Math.PI / 2 };
  }
}
export function wardInsets(g: T.Group, map: ParsedMap, layout: Layout, theme: Theme) {
  for (const room of map.rooms) {
    const { x, y, w, h } = room.rect;
    if (room.kind === 'corridor') continue;
    const trim = room.kind === 'support' ? F.cap : theme.kind === 'geriatric' ? F.wood : F.glass;
    for (const s of [-1, 1]) {
      block(g, w - 0.1, 0.005, 0.046, trim, x + w / 2, 0.006, y + h / 2 + s * (h / 2 - 0.046), 0, flat);
      block(g, 0.046, 0.005, h - 0.1, trim, x + w / 2 + s * (w / 2 - 0.046), 0.006, y + h / 2, 0, flat);
    }
    if (room.kind === 'support' && !theme.theatres.includes(room.id)) {
      for (let j = 0; j < Math.floor(w / 1.49); j++) {
        const cx = x + 0.69 + 1.49 * j,
          cz = y + (y === 1 ? 0.06 : h - 0.06);
        for (const dx of [-0.61, 0.61])
          for (const dz of [-0.2, 0.2]) block(g, 0.025, 1, 0.025, G.steel, cx + dx, 0.51, cz + dz, 0);
        for (let k = 0; k < 4; k++) {
          block(g, 1.26, 0.032, 0.445, G.silver, cx, 0.112 + 0.253 * k, cz, 0.005);
          for (let q = 0; q < 3; q++) {
            const px = cx + (q - 1) * 0.397;
            block(
              g,
              0.368,
              0.166,
              0.36,
              [G.wh, G.sky, G.grnD, G.lav][(j + q + k) % 4]!,
              px,
              0.213 + 0.253 * k,
              cz,
              0.012,
            );
            block(g, 0.135, 0.041, 0.37, F.foam, px, 0.232 + 0.253 * k, cz, 0, flat);
          }
        }
      }
    }
    if (theme.kind === 'geriatric' && room.kind !== 'support') {
      for (let j = 0; j < h * 4; j++)
        block(g, w, 0.003, 0.008, F.wood, x + w / 2, 0.003, y + j * 0.25, 0, flat);
    }
  }
  const thresholds = new Set<string>();
  for (const b of layout.beds) {
    const x = b.x + 0.5,
      z = b.y + 0.5;
    const room = map.rooms.find((r) => r.id === b.roomId)!;
    const slot = bedsideSlot(map, b);
    if (slot) {
      const drawer = new T.Group();
      drawer.position.set(slot.x, 0, slot.z);
      drawer.rotation.y = slot.turn;
      g.add(drawer);
      block(drawer, 0.43, 0.06, 0.38, F.cap, 0, 0.03, 0, 0.012);
      block(drawer, 0.45, 0.42, 0.41, F.oak, 0, 0.26, 0, 0.023);
      block(drawer, 0.49, 0.032, 0.445, G.wh, 0, 0.486, 0, 0.01);
      for (let k = 0; k < 3; k++) {
        block(drawer, 0.42, 0.122, 0.014, F.enamel, 0, 0.129 + k * 0.136, 0.21, 0);
        block(drawer, 0.125, 0.012, 0.026, G.steel, 0, 0.149 + k * 0.136, 0.222, 0);
      }
      block(drawer, 0.18, 0.082, 0.14, F.glass, -0.075, 0.543, 0, 0.014);
      block(drawer, 0.095, 0.049, 0.015, G.wh, -0.075, 0.594, 0, 0);
    }
    if (room.kind === 'bay') {
      const a = room.rect;
      if (b.x + 2 < a.x + a.w && layout.beds.some((v) => v.roomId === b.roomId && v.y === b.y && v.x > b.x)) {
        const px = x + 1.58;
        tube(
          g,
          [
            [px, 0.04, z - 0.42],
            [px, 0.955, z - 0.42],
            [px, 1, z - 0.34],
            [px, 1, z + 0.61],
          ],
          0.013,
          G.steel,
        );
        for (let j = 0; j < 9; j++) {
          const pz = z - 0.375 + j * 0.052;
          block(
            g,
            0.046,
            0.77,
            0.07,
            j % 2 ? theme.curtain : G.sky,
            px + 0.022 * (j % 2),
            0.53,
            pz,
            0.016,
            flat,
          );
          block(g, 0.014, 0.1, 0.011, G.steel, px, 0.96, pz, 0, flat);
        }
      }
    }
    if (b.door && !thresholds.has(b.door.x + ',' + b.door.y)) {
      thresholds.add(b.door.x + ',' + b.door.y);
      const d = b.door;
      const x0 = d.x + 0.5,
        z0 = d.y + 0.5;
      block(g, 0.92, 0.008, 0.36, F.petrol, x0, 0.016, z0, 0, flat);
      for (const side of [-1, 1]) {
        block(g, 0.14, 0.8, 0.265, F.oak, x0 + side * 0.514, 0.4, z0, 0.01);
        block(g, 0.11, 0.25, 0.27, F.glass, x0 + side * 0.514, 0.52, z0, 0, { ...flat, material: GLASS_MAT });
      }
    }
  }
}
