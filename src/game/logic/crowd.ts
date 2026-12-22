// Hueco entre personas: los agentes van de baldosa en baldosa y varios pueden acabar en el mismo punto (dos que
// atienden la misma cama). Aquí se calcula cuánto se aparta cada uno al dibujarlo. Puro y solo visual.

export interface Body {
  id: string;
  x: number;
  y: number;
  /** De camino: se aparta un poco de quien se cruza; parado, busca un hueco y se queda en él. */
  walking: boolean;
  /** Mira a los lados: el hueco natural está delante o detrás de él en el plano, no a izquierda y derecha. */
  sideways: boolean;
}

export interface Shift {
  x: number;
  y: number;
}

/** Separación cómoda entre dos personas, en baldosas (lo que ocupa una cabeza). */
export const ROOM = 0.52;
const STEP = 0.56;
/** Baldosas por segundo al apartarse. */
const PACE = 3;
const D = Math.SQRT1_2;

export class Crowd {
  private readonly shifts = new Map<string, Shift>();
  /** Hueco que ha elegido cada persona parada, y dónde estaba al elegirlo. */
  private readonly places = new Map<string, Shift & { atX: number; atY: number }>();

  constructor(private readonly walkable: readonly (readonly boolean[])[]) {}

  shift(id: string): Shift {
    return this.shifts.get(id) ?? { x: 0, y: 0 };
  }

  /** ¿Sigue dando el paso hacia su hueco? */
  settling(id: string): boolean {
    const p = this.places.get(id);
    const s = this.shift(id);
    return !!p && Math.hypot(p.x - s.x, p.y - s.y) > 0.04;
  }

  update(dt: number, bodies: readonly Body[]): void {
    const here = new Set(bodies.map((b) => b.id));
    for (const id of [...this.shifts.keys()]) if (!here.has(id)) this.shifts.delete(id);
    for (const id of [...this.places.keys()]) if (!here.has(id)) this.places.delete(id);
    for (const b of bodies) {
      const p = this.places.get(b.id);
      if (p && (b.walking || p.atX !== b.x || p.atY !== b.y)) this.places.delete(b.id);
    }
    for (const b of bodies) if (!b.walking && !this.places.has(b.id)) this.settle(b, bodies);

    for (const b of bodies) {
      const goal = this.places.get(b.id) ?? this.dodge(b, bodies);
      const s = this.shift(b.id);
      const dx = goal.x - s.x;
      const dy = goal.y - s.y;
      const d = Math.hypot(dx, dy);
      const k = d > 0 ? Math.min(1, (PACE * dt) / d) : 0;
      this.shifts.set(b.id, { x: s.x + dx * k, y: s.y + dy * k });
    }
  }

  /** El primer hueco libre, empezando por el propio punto; si no queda ninguno, el más despejado. */
  private settle(b: Body, bodies: readonly Body[]): void {
    const others = bodies.flatMap((o) => {
      const p = o.id === b.id ? undefined : this.places.get(o.id);
      return p ? [{ x: o.x + p.x, y: o.y + p.y }] : [];
    });
    const line: Shift[] = [
      { x: 0, y: STEP },
      { x: 0, y: -STEP },
    ];
    const row: Shift[] = [
      { x: STEP, y: 0 },
      { x: -STEP, y: 0 },
    ];
    const corners = [
      [D, D],
      [-D, D],
      [D, -D],
      [-D, -D],
    ].map(([x, y]) => ({ x: x! * STEP, y: y! * STEP }));
    const near = [...(b.sideways ? [...line, ...row] : [...row, ...line]), ...corners];
    let best: Shift = { x: 0, y: 0 };
    let clear = -1;
    for (const c of [best, ...near, ...near.map((p) => ({ x: p.x * 2, y: p.y * 2 }))]) {
      if ((c.x || c.y) && !this.walkable[Math.round(b.y + c.y)]?.[Math.round(b.x + c.x)]) continue;
      const gap = Math.min(ROOM, ...others.map((o) => Math.hypot(b.x + c.x - o.x, b.y + c.y - o.y)));
      if (gap <= clear + 1e-6) continue;
      best = c;
      clear = gap;
      if (gap >= ROOM) break;
    }
    this.places.set(b.id, { ...best, atX: b.x, atY: b.y });
  }

  private dodge(b: Body, bodies: readonly Body[]): Shift {
    let x = 0;
    let y = 0;
    for (const o of bodies) {
      if (o.id === b.id) continue;
      const p = this.places.get(o.id);
      const dx = b.x - o.x - (p?.x ?? 0);
      const dy = b.y - o.y - (p?.y ?? 0);
      const d = Math.hypot(dx, dy);
      if (d >= ROOM) continue;
      const push = (ROOM - d) / (o.walking ? 2 : 1);
      // Justo encima: cada uno a un lado, siempre el mismo.
      const side = b.id < o.id ? 1 : -1;
      x += (d > 0.02 ? dx / d : side * D) * push;
      y += (d > 0.02 ? dy / d : side * D) * push;
    }
    const d = Math.hypot(x, y);
    const k = d > 0.3 ? 0.3 / d : 1;
    return { x: x * k, y: y * k };
  }
}
