import type { MapDef } from '../../engine/types';

// UCI de 12 camas: 8 boxes individuales (4 arriba y 4 abajo) y una sala abierta de 4 camas.
// Cada box tiene su lavabo (S), relevante para los reservorios de desagüe de las enterobacterias.
// Leyenda en src/engine/map.ts.
export const uciMap: MapDef = {
  rows: [
    '################################',
    '#a.S#b.S#c.S#d.S#e...f......S..#',
    '#...#...#...#...#..........H...#',
    '#...#...#...#...#g...h.........#',
    '##D###D###D###D#####D###########',
    '#H.............................E',
    '#.....NNNN..........H..........E',
    '#..............................#',
    '##D###D###D###D#####D###########',
    '#i.S#j.S#k.S#l.S#TTT.......H...#',
    '#...#...#...#...#..............#',
    '#...#...#...#...#..............#',
    '################################',
  ],
  rooms: [
    { id: 'box1', kind: 'single', rect: { x: 1, y: 1, w: 3, h: 3 } },
    { id: 'box2', kind: 'single', rect: { x: 5, y: 1, w: 3, h: 3 } },
    { id: 'box3', kind: 'single', rect: { x: 9, y: 1, w: 3, h: 3 } },
    { id: 'box4', kind: 'single', rect: { x: 13, y: 1, w: 3, h: 3 } },
    { id: 'bay', kind: 'bay', rect: { x: 17, y: 1, w: 14, h: 3 } },
    { id: 'corridor', kind: 'corridor', rect: { x: 1, y: 5, w: 31, h: 3 } },
    { id: 'box5', kind: 'single', rect: { x: 1, y: 9, w: 3, h: 3 } },
    { id: 'box6', kind: 'single', rect: { x: 5, y: 9, w: 3, h: 3 } },
    { id: 'box7', kind: 'single', rect: { x: 9, y: 9, w: 3, h: 3 } },
    { id: 'box8', kind: 'single', rect: { x: 13, y: 9, w: 3, h: 3 } },
    { id: 'store', kind: 'support', rect: { x: 17, y: 9, w: 14, h: 3 } },
  ],
};
