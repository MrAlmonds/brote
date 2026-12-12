// A* en la rejilla del plano (4 vecinos, coste 1, heurística Manhattan). Puro y determinista.

export interface Point {
  x: number;
  y: number;
}

/**
 * Camino de `from` a `to` (ambos incluidos) por baldosas transitables.
 * Si el destino no es transitable se devuelve null. Empates resueltos siempre igual.
 */
export function findPath(walkable: readonly (readonly boolean[])[], from: Point, to: Point): Point[] | null {
  const h = walkable.length;
  const w = walkable[0]?.length ?? 0;
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && walkable[y]![x] === true;
  if (!ok(to.x, to.y)) return null;
  if (from.x === to.x && from.y === to.y) return [{ ...from }];

  const idx = (x: number, y: number) => y * w + x;
  const g = new Map<number, number>();
  const came = new Map<number, number>();
  const start = idx(from.x, from.y);
  const goal = idx(to.x, to.y);
  g.set(start, 0);
  // Lista abierta ordenada por f y, a igualdad, por orden de inserción: suficiente para planos pequeños.
  const open: { i: number; f: number; n: number }[] = [
    { i: start, f: Math.abs(from.x - to.x) + Math.abs(from.y - to.y), n: 0 },
  ];
  const closed = new Set<number>();
  let seq = 1;

  while (open.length > 0) {
    let best = 0;
    for (let k = 1; k < open.length; k++) {
      const a = open[k]!;
      const b = open[best]!;
      if (a.f < b.f || (a.f === b.f && a.n < b.n)) best = k;
    }
    const cur = open.splice(best, 1)[0]!;
    if (cur.i === goal) break;
    if (closed.has(cur.i)) continue;
    closed.add(cur.i);
    const cx = cur.i % w;
    const cy = (cur.i - cx) / w;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      // El origen puede no ser transitable (p. ej. alguien de pie en una baldosa ocupada): se permite salir.
      if (!ok(nx, ny)) continue;
      const ni = idx(nx, ny);
      const ng = g.get(cur.i)! + 1;
      if (ng < (g.get(ni) ?? Infinity)) {
        g.set(ni, ng);
        came.set(ni, cur.i);
        open.push({ i: ni, f: ng + Math.abs(nx - to.x) + Math.abs(ny - to.y), n: seq++ });
      }
    }
  }

  if (!came.has(goal)) return null;
  const path: Point[] = [];
  for (let i: number | undefined = goal; i !== undefined; i = came.get(i)) {
    path.push({ x: i % w, y: Math.floor(i / w) });
    if (i === start) break;
  }
  return path.reverse();
}

/** Caché de caminos (el plano no cambia durante la partida). */
export class PathCache {
  private cache = new Map<string, Point[] | null>();
  constructor(private readonly walkable: readonly (readonly boolean[])[]) {}
  get(from: Point, to: Point): Point[] | null {
    const key = `${from.x},${from.y}>${to.x},${to.y}`;
    if (!this.cache.has(key)) this.cache.set(key, findPath(this.walkable, from, to));
    return this.cache.get(key)!;
  }
}
