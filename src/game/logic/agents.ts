// Animación del personal: puramente visual. El motor decide los contactos de cada hora; aquí cada
// persona los convierte en visitas (andar hasta la cama, higiene de manos, atender) a ritmo de
// animación. Una hora dura muy poco (2 s a ×1), así que se anima una muestra: la cola guarda las visitas
// más recientes y descarta las antiguas. Nunca se muestra el estado real de manos ni pacientes.

import type { BedView, ObservableEvent, StaffRole, StaffView } from '../../engine';
import type { Layout } from './layout';
import type { PathCache, Point } from './pathfinding';

export interface Visit {
  bedId: string;
  kind: 'care' | 'clean';
  hygieneBefore: boolean;
  hygieneAfter: boolean;
  /** El paciente tiene precauciones de contacto: bata y guantes al atender. */
  gown: boolean;
  /** Qué limpieza es (solo en `kind: 'clean'`): cambia el gesto. */
  cleaning?: 'routine' | 'terminal' | 'uv' | 'drain';
}

/** Convierte los eventos visibles de una hora en visitas por persona, en orden. */
export function visitsFromEvents(
  events: readonly ObservableEvent[],
  beds: readonly BedView[],
  staff: readonly StaffView[],
): Map<string, Visit[]> {
  const gownByBed = new Map(beds.map((b) => [b.id, b.patient?.precautions.contact ?? false]));
  const hygiene = new Map<string, number>();
  for (const e of events)
    if (e.type === 'handHygiene') {
      const k = `${e.staffId}|${e.bedId}|${e.moment}`;
      hygiene.set(k, (hygiene.get(k) ?? 0) + 1);
    }
  const take = (k: string) => {
    const n = hygiene.get(k) ?? 0;
    if (n <= 0) return false;
    hygiene.set(k, n - 1);
    return true;
  };

  const out = new Map<string, Visit[]>();
  const push = (id: string, v: Visit) => {
    const list = out.get(id) ?? [];
    list.push(v);
    out.set(id, list);
  };
  const contacts = events
    .filter((e): e is Extract<ObservableEvent, { type: 'contact' }> => e.type === 'contact')
    .sort((a, b) => a.order - b.order);
  for (const c of contacts)
    push(c.staffId, {
      bedId: c.bedId,
      kind: 'care',
      hygieneBefore: take(`${c.staffId}|${c.bedId}|before`),
      hygieneAfter: take(`${c.staffId}|${c.bedId}|after`),
      gown: gownByBed.get(c.bedId) ?? false,
    });

  // La limpieza no lleva persona en el motor: se reparte entre el personal de limpieza de guardia.
  const cleaners = staff.filter((s) => s.role === 'cleaner');
  let k = 0;
  for (const e of events)
    if (e.type === 'cleaning' && cleaners.length > 0) {
      push(cleaners[k++ % cleaners.length]!.id, {
        bedId: e.bedId,
        kind: 'clean',
        hygieneBefore: true,
        hygieneAfter: true,
        gown: gownByBed.get(e.bedId) ?? false,
        cleaning: e.kind,
      });
    }
  return out;
}

export type Facing = 'down' | 'up' | 'side';
export type Pose = 'walk' | 'stand' | 'rub' | 'care' | 'dress' | 'mop' | 'wipe';

/**
 * Duraciones en segundos de animación (a ×1 van a la mitad de ritmo). El tiempo está comprimido (una hora dura 2 s a ×1), pero se
 * guarda la proporción entre gestos: la fricción con solución hidroalcohólica dura 20–30 s (OMS, WHO
 * Guidelines on Hand Hygiene in Health Care, 2009) y ponerse bata y guantes lleva algo más; la limpieza
 * terminal de una habitación, mucho más que una limpieza de rutina. // diseño de juego
 */
export const TIMING = {
  speedTilesPerSecond: 6,
  rub: 1.2,
  dress: 1.4,
  care: 0.9,
  clean: 1.8,
  terminalClean: 3.6,
  idleBeforeReturn: 1.5,
  maxQueue: 2,
};

/** Orden real: higiene, bata y guantes, atención, retirarlos y otra vez higiene. */
type Phase = 'rubBefore' | 'dress' | 'care' | 'undress' | 'rubAfter';

export interface AgentContext {
  layout: Layout;
  paths: PathCache;
}

export class StaffAgent {
  x: number;
  y: number;
  facing: Facing = 'down';
  /** Mirando a la izquierda (se dibuja el perfil reflejado). */
  flip = false;
  pose: Pose = 'stand';
  gown = false;
  /** Cuánto lleva puesta la bata (0–1), para animar cómo se la pone y se la quita. */
  gownAmount = 0;
  /** Atendiendo sin higiene previa (solo se enseña con auditoría activa). */
  missedHygiene = false;
  /** Tiempo andando acumulado (para el frame de la animación). */
  walkTime = 0;
  /** Se incrementa cada vez que empieza una higiene de manos (la escena lanza las partículas). */
  rubCount = 0;
  leaving = false;
  gone = false;

  private queue: Visit[] = [];
  private path: Point[] = [];
  private task: { visit: Visit; phases: Phase[]; timer: number } | null = null;
  private walkingTo: 'visit' | 'idle' | 'exit' | null = null;
  private pending: Visit | null = null;
  private idleTimer = 0;
  /** Segundos que queda reunido (campaña de higiene de manos); null si no hay reunión. */
  private meeting: number | null = null;

  constructor(
    readonly id: string,
    readonly role: StaffRole,
    readonly variant: number,
    start: Point,
    private readonly idleSpot: Point,
  ) {
    this.x = start.x;
    this.y = start.y;
  }

  enqueue(visits: readonly Visit[]): void {
    if (this.leaving) return;
    this.queue.push(...visits);
    if (this.queue.length > TIMING.maxQueue) this.queue.splice(0, this.queue.length - TIMING.maxQueue);
  }

  /** Fin de turno: termina lo que esté haciendo y se va por la entrada. */
  leave(ctx: AgentContext): void {
    if (this.leaving) return;
    this.leaving = true;
    this.queue = [];
    if (!this.task) this.walkTo(ctx.layout.entrance, 'exit', ctx);
  }

  /** Deja lo que hace, se acerca a `spot`, escucha `seconds` segundos y vuelve a lo suyo. */
  gather(spot: Point, seconds: number, ctx: AgentContext): void {
    if (this.leaving) return;
    this.queue = [];
    this.task = null;
    this.pending = null;
    this.gown = false;
    this.gownAmount = 0;
    this.missedHygiene = false;
    this.meeting = seconds;
    this.pose = 'stand';
    this.walkTo(spot, 'idle', ctx);
  }

  get gathered(): boolean {
    return this.meeting !== null;
  }

  get tile(): Point {
    return { x: Math.round(this.x), y: Math.round(this.y) };
  }

  /** Sin nada que hacer y en su sitio del control. */
  get idle(): boolean {
    const t = this.tile;
    return !this.task && this.path.length === 0 && t.x === this.idleSpot.x && t.y === this.idleSpot.y;
  }

  get queued(): number {
    return this.queue.length;
  }

  /** Avance de la fase en curso (0–1): marca el paso de la técnica de fricción que se ve. */
  get phaseProgress(): number {
    const t = this.task;
    return t ? Math.min(1, t.timer / this.phaseDuration()) : 0;
  }

  /** Limpieza en curso y su cama (para el carro y el equipo de luz ultravioleta); null si no limpia. */
  get cleaningJob(): { bedId: string; kind: NonNullable<Visit['cleaning']> } | null {
    const t = this.task;
    if (!t || t.visit.kind !== 'clean') return null;
    return { bedId: t.visit.bedId, kind: t.visit.cleaning ?? 'routine' };
  }

  private phaseDuration(): number {
    const task = this.task!;
    const phase = task.phases[0]!;
    if (phase === 'care') {
      if (task.visit.kind !== 'clean') return TIMING.care;
      const c = task.visit.cleaning;
      return c === 'terminal' || c === 'uv' ? TIMING.terminalClean : TIMING.clean;
    }
    return phase === 'dress' || phase === 'undress' ? TIMING.dress : TIMING.rub;
  }

  update(dt: number, ctx: AgentContext): void {
    if (this.gone || dt <= 0) return;
    if (this.path.length > 0) {
      this.move(dt);
      if (this.path.length === 0) this.arrive(ctx);
      return;
    }
    if (this.meeting !== null && !this.leaving) {
      this.pose = 'stand';
      this.meeting -= dt;
      if (this.meeting <= 0) this.meeting = null;
      return;
    }
    if (this.task) {
      this.work(dt, ctx);
      return;
    }
    if (this.leaving) {
      this.walkTo(ctx.layout.entrance, 'exit', ctx);
      if (this.path.length === 0) this.gone = true;
      return;
    }
    const next = this.queue.shift();
    if (next) {
      const bed = ctx.layout.bedById.get(next.bedId);
      if (!bed) return;
      this.pending = next;
      this.walkTo(bed.side, 'visit', ctx);
      if (this.path.length === 0) this.arrive(ctx);
      return;
    }
    this.pose = 'stand';
    this.idleTimer += dt;
    const t = this.tile;
    if (this.idleTimer > TIMING.idleBeforeReturn && (t.x !== this.idleSpot.x || t.y !== this.idleSpot.y)) {
      this.idleTimer = 0;
      this.walkTo(this.idleSpot, 'idle', ctx);
    }
  }

  private walkTo(target: Point, why: 'visit' | 'idle' | 'exit', ctx: AgentContext): void {
    const path = ctx.paths.get(this.tile, target);
    this.walkingTo = why;
    // Sin camino (no debería pasar en un plano válido): se teletransporta para no bloquearse.
    if (!path) {
      this.x = target.x;
      this.y = target.y;
      this.path = [];
      return;
    }
    this.path = path.slice(1);
    // Corrige la posición fraccionaria al centro de la baldosa de partida.
    if (path[0]) {
      this.x = Math.abs(this.x - path[0].x) < 0.5 ? this.x : path[0].x;
      this.y = Math.abs(this.y - path[0].y) < 0.5 ? this.y : path[0].y;
    }
  }

  private move(dt: number): void {
    this.pose = 'walk';
    let budget = TIMING.speedTilesPerSecond * dt;
    this.walkTime += dt;
    while (budget > 0 && this.path.length > 0) {
      const p = this.path[0]!;
      const dx = p.x - this.x;
      const dy = p.y - this.y;
      const d = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) {
        this.facing = 'side';
        this.flip = dx < 0;
      } else if (d > 0) {
        this.facing = dy > 0 ? 'down' : 'up';
        this.flip = false;
      }
      if (d <= budget) {
        this.x = p.x;
        this.y = p.y;
        budget -= d;
        this.path.shift();
      } else {
        this.x += (dx / d) * budget;
        this.y += (dy / d) * budget;
        budget = 0;
      }
    }
  }

  private arrive(ctx: AgentContext): void {
    const why = this.walkingTo;
    this.walkingTo = null;
    if (why === 'exit') {
      this.gone = true;
      return;
    }
    if (why === 'visit' && this.pending) {
      const v = this.pending;
      this.pending = null;
      const bed = ctx.layout.bedById.get(v.bedId);
      if (bed) this.face(bed);
      const phases: Phase[] = [];
      if (v.hygieneBefore) phases.push('rubBefore');
      if (v.gown) phases.push('dress');
      phases.push('care');
      if (v.gown) phases.push('undress');
      if (v.hygieneAfter) phases.push('rubAfter');
      this.task = { visit: v, phases, timer: 0 };
      this.startPhase();
      return;
    }
    this.pose = 'stand';
    this.facing = 'down';
  }

  private face(bed: { x: number; y: number }): void {
    const dx = bed.x - this.x;
    const dy = bed.y - this.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.facing = 'side';
      this.flip = dx < 0;
    } else {
      this.facing = dy > 0 ? 'down' : 'up';
      this.flip = false;
    }
  }

  private startPhase(): void {
    const task = this.task!;
    const phase = task.phases[0]!;
    task.timer = 0;
    if (phase === 'care') {
      const { visit } = task;
      this.pose =
        visit.kind === 'care' ? 'care' : visit.cleaning && visit.cleaning !== 'routine' ? 'wipe' : 'mop';
      this.gown = visit.gown;
      this.gownAmount = visit.gown ? 1 : 0;
      this.missedHygiene = !visit.hygieneBefore && visit.kind === 'care';
    } else if (phase === 'dress' || phase === 'undress') {
      this.pose = 'dress';
      this.gown = true;
      this.missedHygiene = false;
    } else {
      this.pose = 'rub';
      this.rubCount++;
      this.missedHygiene = false;
      this.gown = false;
      this.gownAmount = 0;
    }
  }

  private work(dt: number, ctx: AgentContext): void {
    const task = this.task!;
    task.timer += dt;
    const phase = task.phases[0]!;
    const dur = this.phaseDuration();
    const k = Math.min(1, task.timer / dur);
    if (phase === 'dress') this.gownAmount = k;
    else if (phase === 'undress') this.gownAmount = 1 - k;
    if (task.timer < dur) return;
    task.phases.shift();
    if (task.phases.length > 0) {
      this.startPhase();
      return;
    }
    this.task = null;
    this.gown = false;
    this.gownAmount = 0;
    this.missedHygiene = false;
    this.pose = 'stand';
    this.idleTimer = 0;
    if (this.leaving) this.walkTo(ctx.layout.entrance, 'exit', ctx);
  }
}
