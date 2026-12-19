// Decorado propio de cada tipo de planta: lo que hace que medicina, geriatría y cirugía no sean la UCI con
// otro nombre. Se reparte a partir del plano (salas, camas, puertas) sin azar, y solo pone mobiliario en sitios
// que ya son suelo libre: no cambia por dónde se camina. La UCI conserva el decorado de models.ts.

import * as THREE from 'three';
import type { ParsedMap } from '../../engine';
import type { Layout } from '../logic/layout';
import { G, type Grad } from './kit';
import type { Theme } from './themes';
import * as W from './wardProps';

function put(g: THREE.Group, obj: THREE.Object3D, x: number, z: number, ry = 0): void {
  obj.position.set(x, 0, z);
  obj.rotation.y = ry;
  g.add(obj);
}

const WARM: readonly Grad[] = [
  ['#e9a07a', '#c06a4c'],
  ['#e8c36a', '#c08f2e'],
  ['#b9a6e0', '#7a63b8'],
  ['#8fc3a0', '#4f9078'],
];

export function dressWard(g: THREE.Group, map: ParsedMap, layout: Layout, theme: Theme): void {
  const corridor = map.rooms.find((r) => r.kind === 'corridor' && r.rect.w >= 28);
  // Puertas por columna (centro de la baldosa), para no dejar muebles delante de ellas.
  const doorsX = map.tiles.flatMap((row) => row.flatMap((k, x) => (k === 'door' ? [x + 0.5] : [])));
  const clear = (x: number): boolean => doorsX.every((d) => Math.abs(d - x) > 0.9);

  // ── Habitaciones de camas ──
  let n = 0;
  for (const b of layout.beds) {
    const room = map.rooms.find((r) => r.id === b.roomId);
    if (!room) continue;
    // Las sillas van junto a la cabecera, a un lado de la cama y mirándola: nunca a los pies, que es
    // por donde se acerca el personal y el sitio libre de la baldosa de acceso.
    const west = b.x < room.rect.x + room.rect.w / 2;
    const sideX = b.x + 0.5 + (west ? 1.18 : -1.18);
    const sideZ = b.y + 0.5 + (b.headDown ? 0.14 : -0.14);
    const faceBed = west ? -Math.PI / 2 : Math.PI / 2;
    if (room.kind === 'single') {
      if (theme.kind === 'geriatric')
        put(g, W.armchair(WARM[n % WARM.length]!), room.rect.x + 1.28, room.rect.y + 1.3, -Math.PI / 2);
      n++;
      continue;
    }
    if (theme.kind === 'geriatric') {
      put(g, W.armchair(WARM[n % WARM.length]!), sideX, sideZ, faceBed);
      // El andador queda contra la pared, al pie de la cama, sin cerrar el paso.
      if (n % 2 === 0)
        put(g, W.walker(), b.x + 0.5 + (west ? -0.3 : 0.3), b.headDown ? b.y - 0.5 : b.y + 1.6, 0.3);
    } else if (theme.kind === 'medical') {
      put(g, W.visitorChair(n % 3 === 1 ? G.ora : G.blu), sideX, sideZ, faceBed);
    } else if (theme.kind === 'surgical') {
      put(g, W.ivPole(), b.x + 0.5 + (b.x < room.rect.x + 2 ? -0.38 : 0.38), b.y + (b.headDown ? 0.2 : 0.75));
    }
    n++;
  }

  // Geriatría: una alfombra cálida en cada sala de camas, que da aspecto de «hogar».
  if (theme.kind === 'geriatric')
    for (const r of map.rooms)
      if (r.kind === 'bay') put(g, W.rug(3.0, 1.0, WARM[1]!), r.rect.x + r.rect.w / 2, r.rect.y + 1.5);

  // ── Quirófanos (cirugía): las salas de apoyo marcadas por el tema ──
  if (theme.kind === 'surgical')
    for (const r of map.rooms) {
      if (!theme.theatres.includes(r.id)) continue;
      const { x, y } = r.rect;
      put(g, W.orTable(), x + 3.2, y + 1.55);
      put(g, W.surgicalLamp(), x + 4.45, y + 1.95, Math.PI);
      put(g, W.instrumentTable(), x + 3.25, y + 2.5);
      put(g, W.anaesthesiaUnit(), x + 2.3, y + 1.55, Math.PI / 2);
      put(g, W.rug(1.6, 1.3, G.grn), x + 3.1, y + 1.55);
    }

  // ── Pasillo ──
  if (corridor) {
    const { x, y, h } = corridor.rect;
    const north = y + 0.3;
    const south = y + h - 0.25;
    // Sitios entre puertas, lejos del tramo de la entrada y la zona de espera (decorado común).
    const slots = [0, 1, 2].map((k) => x + 4.6 + k * 6);
    // Estaciones de higiene y vegetación en los márgenes: refuerzan la lectura de hospital vivo
    // sin invadir el eje central de circulación ni alterar el mapa de navegación.
    const hygieneX = x + 2.8;
    if (clear(hygieneX)) put(g, W.sanitizerStand(), hygieneX, north + 0.12, 0);
    const plantX = x + Math.max(2.0, Math.min(3.8, corridor.rect.w - 3.0));
    if (clear(plantX)) put(g, W.indoorPlant(), plantX, south - 0.08, 0);
    for (const [i, sx] of slots.entries()) {
      if (!clear(sx)) continue;
      if (theme.kind === 'geriatric') put(g, W.wheelchair(WARM[i % WARM.length]!), sx, north, 0.1);
      else if (theme.kind === 'surgical') put(g, W.gurneyDressing(G.grn), sx, north + 0.05, 0);
      else if (i === 1) put(g, W.wheelchair(G.blu), sx, north, -0.1);
    }
    if (theme.kind === 'geriatric')
      for (const sx of [x + 5.5, x + 18.5, x + 31.5]) if (clear(sx)) put(g, W.walker(), sx, south, 0.2);
    if (theme.kind === 'medical')
      for (const sx of [x + 7.3, x + 19.3]) if (clear(sx)) put(g, W.locker(G.sky), sx, south, 0);
  }
}
