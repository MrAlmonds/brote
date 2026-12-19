// Vista del hospital dibujada por Godot. Hace el mismo papel que HospitalView (Three.js): solo LEE el
// snapshot conocido del store y escribe en `selectedBed`. Godot recibe mensajes por una cola en `window`.

import { effect } from '@preact/signals';
import { SPEEDS } from '../../app/clock';
import { autoLevel, dayNight } from '../../app/settings';
import {
  cameraCommand,
  clockState,
  commonFloor,
  detective,
  floor,
  floorView,
  getSession,
  missionPathogen,
  moveCamera,
  rookie,
  selectedBed,
  view,
} from '../../app/store';
import { parseMap, type SimView } from '../../engine';
import { scenarios } from '../../scenarios';
import { buildAreaMap } from '../../scenarios/common-areas';
import { prefersReducedMotion, shortcutsBlocked } from '../keyboard';
import { StaffAgent, visitsFromEvents, type AgentContext } from '../logic/agents';
import { bedVisual } from '../logic/bedState';
import { buildLayout, type Layout } from '../logic/layout';
import { PathCache } from '../logic/pathfinding';
import { occupancy, transfers } from '../logic/transfers';

interface Host {
  queue: unknown[];
  ready: boolean;
  pick: (bed: string) => void;
}

declare global {
  interface Window {
    higieaHost?: Host;
    Engine?: new (config: object) => { startGame: (override: object) => Promise<void> };
  }
}

/** La animación va algo más rápida a ×2 y ×4, pero no al mismo ritmo que la simulación. */
const VISUAL_SPEED: Record<number, number> = { 1: 1, 2: 1.5, 4: 2.5 };

// Godot se arranca una sola vez; al cambiar de partida o de planta se reutiliza el mismo lienzo.
let canvas: HTMLCanvasElement | null = null;
let host: Host | null = null;

function boot(): { canvas: HTMLCanvasElement; host: Host } {
  if (canvas && host) return { canvas, host };
  const el = document.createElement('canvas');
  el.id = 'godot-canvas';
  const h: Host = {
    queue: [],
    ready: false,
    pick: (bed) => (selectedBed.value = bed || null),
  };
  window.higieaHost = h;
  const base = new URL(`${import.meta.env.BASE_URL}godot/`, document.baseURI).href;
  const script = document.createElement('script');
  script.src = `${base}index.js`;
  script.onload = () => {
    const engine = new window.Engine!({});
    engine
      .startGame({
        canvas: el,
        executable: `${base}index`,
        canvasResizePolicy: 2,
        focusCanvas: false,
        args: [],
      })
      .catch((err: unknown) => console.error('Higiea: Godot no ha arrancado', err));
  };
  document.head.append(script);
  canvas = el;
  host = h;
  return { canvas: el, host: h };
}

export class GodotView {
  private readonly host: Host;
  private readonly canvas: HTMLCanvasElement;
  private readonly unit: string;
  private readonly layout: Layout;
  private readonly tiles: unknown;
  private readonly rooms: unknown;
  private readonly ctx: AgentContext;
  private readonly agents = new Map<string, StaffAgent>();
  private readonly disposers: (() => void)[] = [];
  private occupied: ReturnType<typeof occupancy> | null = null;
  private lastTick = -1;
  private lastCommand = cameraCommand.value.n;
  private wasReady = false;
  private sinceStaff = 0;
  private lastFrame = 0;
  private lastInset = '';
  private raf = 0;
  private picked: string | null = null;

  constructor(parent: HTMLElement) {
    const godot = boot();
    this.host = godot.host;
    this.canvas = godot.canvas;
    parent.append(this.canvas);
    // La cola puede traer mensajes de la planta anterior.
    this.host.queue.length = 0;

    const session = getSession();
    const level = commonFloor.value;
    this.unit = level === null ? (floor.value ?? session.sim.focus) : level < 0 ? 'lab' : 'cafe';
    const map =
      level === null
        ? session.sim.units[this.unit]!.map
        : parseMap(buildAreaMap(level, Math.max(31, session.sim.units[session.sim.focus]!.map.width)));
    this.layout = buildLayout(map);
    this.tiles = map.tiles;
    this.rooms = map.rooms;
    this.ctx = { layout: this.layout, paths: new PathCache(this.layout.walkable) };

    this.disposers.push(
      effect(() => {
        const v = floorView.value ?? view.value;
        if (v && this.host.ready && v.tick !== this.lastTick) this.sendScene(v);
      }),
      effect(() => {
        const bed = selectedBed.value;
        if (this.host.ready && bed !== this.picked) this.send({ type: 'select', bed: bed ?? '' });
        this.picked = bed;
      }),
    );
    this.setupKeys();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const d of this.disposers) d();
    this.canvas.remove();
  }

  private send(message: object): void {
    this.host.queue.push(message);
  }

  private current(): SimView | null {
    return floorView.value ?? view.value;
  }

  private sendScene(v: SimView): void {
    const common = commonFloor.value !== null;
    const pathogen = common
      ? missionPathogen()
      : (scenarios[this.unit]?.pathogens[0]?.id ?? missionPathogen());
    const beds = common ? [] : v.beds.map((b) => ({ ...b, ...bedVisual(b, pathogen) }));
    let transfer: object | null = null;
    if (!common) {
      for (const s of v.staff) this.agent(s.id, s.role);
      for (const id of [...this.agents.keys()]) if (!v.staff.some((s) => s.id === id)) this.agents.delete(id);
      for (const [id, visits] of visitsFromEvents(v.events, v.beds, v.staff))
        this.agents.get(id)?.enqueue(visits);
      if (this.occupied)
        for (const t of transfers(this.occupied, v)) {
          const side = (bed: string) => this.layout.bedById.get(bed)?.side;
          const from = t.from ? side(t.from) : null;
          const to = t.to ? side(t.to) : null;
          const path = from && to ? this.ctx.paths.get(from, to) : null;
          if (path && path.length > 1) transfer = { path, dest: t.to, origin: t.from };
        }
      this.occupied = occupancy(v);
    }
    this.lastTick = v.tick;
    this.send({
      type: 'scene',
      unit: this.unit,
      hour: v.hour,
      day: v.day + 1,
      tiles: this.tiles,
      rooms: this.rooms,
      layout: this.layout.beds,
      beds,
      transfer,
      staff: this.staffFrames(),
    });
  }

  private agent(id: string, role: StaffAgent['role']): StaffAgent {
    let a = this.agents.get(id);
    if (!a) {
      const i = this.agents.size;
      const spot = this.layout.idleSpots[i % this.layout.idleSpots.length] ?? this.layout.entrance!;
      a = new StaffAgent(id, role, i, spot, spot);
      this.agents.set(id, a);
    }
    return a;
  }

  private staffFrames(): object[] {
    return [...this.agents.values()].map((a) => {
      const yaw = a.facing === 'down' ? 0 : a.facing === 'up' ? Math.PI : (a.flip ? -1 : 1) * (Math.PI / 2);
      return { id: a.id, role: a.role, frames: [[a.x + 0.5, a.y + 0.5, a.pose, yaw, a.gownAmount]] };
    });
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - (this.lastFrame || now)) / 1000);
    this.lastFrame = now;
    const v = this.current();
    if (!v || !this.host.ready) return;
    if (!this.wasReady) {
      this.wasReady = true;
      this.lastTick = -1;
      this.sendScene(v);
    }
    const { speed, paused } = clockState.value;
    const step = paused ? 0 : dt * (VISUAL_SPEED[speed] ?? 1);
    for (const a of this.agents.values()) a.update(step, this.ctx);

    this.sendInset();
    const command = cameraCommand.value;
    if (command.n !== this.lastCommand) {
      this.lastCommand = command.n;
      this.send({ type: 'camera', cmd: command.cmd });
    }
    this.sinceStaff += dt;
    if (this.sinceStaff < 1 / 30) return;
    this.sinceStaff = 0;
    this.send({
      type: 'frame',
      staff: this.staffFrames(),
      moving: !paused,
      still: prefersReducedMotion() || autoLevel.value === 0,
      night: dayNight.value && rookie.value === null && !detective.value,
      hour: v.hour + getSession().clock.fraction,
    });
  };

  /** El hospital se centra en el hueco que dejan los paneles, no en la ventana entera. */
  private sendInset(): void {
    const rect = document.querySelector('.map-layer')?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const x = (rect.left + rect.width / 2) / window.innerWidth - 0.5;
    const y = (rect.top + rect.height / 2) / window.innerHeight - 0.5;
    const key = `${x.toFixed(3)},${y.toFixed(3)}`;
    if (key === this.lastInset) return;
    this.lastInset = key;
    this.send({ type: 'inset', x, y });
  }

  private setupKeys(): void {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const clock = getSession().clock;
      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        clock.togglePause();
      } else if (key === '1' || key === '2' || key === '3') clock.setSpeed(SPEEDS[Number(key) - 1]!);
      else if (key === '+') moveCamera('in');
      else if (key === '-') moveCamera('out');
      else if (key === '0') moveCamera('center');
      else if (key === 'q') moveCamera('left');
      else if (key === 'e') moveCamera('right');
      else if (key === 'i') detective.value = !detective.value;
      else if (key === 'escape') selectedBed.value = null;
    };
    window.addEventListener('keydown', onKey);
    this.disposers.push(() => window.removeEventListener('keydown', onKey));
  }
}
