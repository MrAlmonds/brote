// Vista del hospital dibujada por Godot. Hace el mismo papel que HospitalView (Three.js): solo LEE el
// snapshot conocido del store y escribe en `selectedBed`. Godot recibe mensajes por una cola en `window`.

import { effect } from '@preact/signals';
import { SPEEDS } from '../../app/clock';
import { t } from '../../app/i18n';
import { autoLevel, dayNight, graphics } from '../../app/settings';
import {
  cameraCommand,
  clockState,
  commonFloor,
  detective,
  floor,
  floorView,
  getSession,
  heatLayer,
  hospitalView,
  missionPathogen,
  moveCamera,
  walkMode,
  walkStick,
  outside,
  rookie,
  selectedBed,
  streetLook,
  view,
} from '../../app/store';
import { goOutside } from '../../app/travel';
import { parseMap, type ParsedMap, type SimView } from '../../engine';
import { scenarios } from '../../scenarios';
import { buildAreaMap } from '../../scenarios/common-areas';
import { prefersReducedMotion, shortcutsBlocked } from '../keyboard';
import { StaffAgent, visitsFromEvents, type AgentContext } from '../logic/agents';
import { bedVisual, HEAT_COLOR, heatRect } from '../logic/bedState';
import { levelOf } from '../logic/floors';
import { streetItems, streetMoments } from '../logic/exterior';
import { buildLayout, type Layout } from '../logic/layout';
import { PathCache } from '../logic/pathfinding';
import { DETECTIVE_COLORS } from '../logic/statusGlyphs';
import { occupancy, transfers } from '../logic/transfers';
import { drawIcon, type IconKind } from '../view3d/models';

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

/** Rótulos de la calle: los escribe la web para que sigan el idioma de la partida. */
const SIGNS = ['hospital', 'er', 'hygiene', 'vaccination', 'press', 'health', 'flu', 'closed', 'thanks'];

/** Las chapas de estado se dibujan aquí, con los mismos símbolos que la leyenda, y Godot las usa tal cual. */
const ICONS: IconKind[] = ['unknown', 'negative', 'colonized', 'infected', 'pending', 'missed', 'closed'];
let icons: Record<string, string> | null = null;

function iconImages(): Record<string, string> {
  return (icons ??= Object.fromEntries(ICONS.map((k) => [k, drawIcon(k).toDataURL().split(',')[1]!])));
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
      .catch((err: unknown) => console.error('NOSO: Godot no ha arrancado', err));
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
  private readonly rooms: ParsedMap['rooms'];
  private readonly ctx: AgentContext;
  private readonly agents = new Map<string, StaffAgent>();
  private readonly disposers: (() => void)[] = [];
  private occupied: ReturnType<typeof occupancy> | null = null;
  private lastTick = -1;
  private lastCommand = cameraCommand.value.n;
  private wasReady = false;
  private loading: HTMLElement | null = null;
  private sinceStaff = 0;
  private lastFrame = 0;
  private lastInset = '';
  private lastLook = streetLook.value.n;
  private momentsTick = view.value?.tick ?? -1;
  private raf = 0;
  private picked: string | null = null;
  private walking = false;
  private readonly held = new Set<string>();

  constructor(parent: HTMLElement) {
    const godot = boot();
    this.host = godot.host;
    this.canvas = godot.canvas;
    parent.append(this.canvas);
    // Hasta que Godot arranca y dibuja la planta, un aviso en vez de una pantalla vacía.
    this.loading = document.createElement('div');
    this.loading.className = 'map-loading';
    this.loading.setAttribute('role', 'status');
    this.loading.textContent = t('ui.map.loading');
    parent.append(this.loading);
    // La cola puede traer mensajes de la planta anterior.
    this.host.queue.length = 0;

    const session = getSession();
    const level = commonFloor.value;
    this.unit = level === null ? (floor.value ?? session.sim.focus) : level < 0 ? 'lab' : 'cafe';
    const map =
      level === null
        ? session.sim.units[this.unit]!.map
        : parseMap(
            buildAreaMap(level, Math.max(...Object.values(session.sim.units).map((u) => u.map.width))),
          );
    this.layout = buildLayout(map);
    this.tiles = map.tiles;
    this.rooms = map.rooms;
    this.ctx = { layout: this.layout, paths: new PathCache(this.layout.walkable) };

    this.send({ type: 'icons', images: iconImages() });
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
    // Abrir la ficha de una cama desde un panel devuelve dentro.
    this.disposers.push(
      effect(() => {
        if (selectedBed.value && outside.peek()) outside.value = false;
      }),
      effect(() => this.sendStreet()),
      effect(() => this.sendHeat()),
      effect(() => this.sendClues()),
      effect(() => this.sendWalk()),
      effect(() => {
        void walkStick.value;
        this.sendWalkKeys();
      }),
    );
    this.setupKeys();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    walkMode.value = false;
    walkStick.value = { x: 0, y: 0 };
    for (const d of this.disposers) d();
    this.canvas.remove();
    this.loading?.remove();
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
    const beds = common
      ? []
      : v.beds.map((b) => {
          const visual = bedVisual(b, pathogen);
          const place = this.layout.bedById.get(b.id);
          const color = HEAT_COLOR[visual.state];
          const heat = place && color ? { ...heatRect(place, this.rooms), color } : null;
          return { ...b, ...visual, heat };
        });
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
    const first = this.lastTick < 0;
    this.lastTick = v.tick;
    this.send({
      type: 'scene',
      unit: this.unit,
      level: commonFloor.value ?? (hospitalView.value ? levelOf(hospitalView.value, this.unit) : 0),
      fresh: first,
      words: this.words(),
      lite: this.lite(),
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

  /**
   * La calle: qué hay y qué acaba de pasar (solo lo conocido). Se manda siempre, porque desde cada planta se ve
   * el mismo exterior; `on` dice si se está mirando el edificio entero.
   */
  private sendStreet(): void {
    const v = view.value;
    const on = outside.value;
    const still = this.still();
    const words = this.words();
    if (!v || !this.host.ready) return;
    const state: Record<string, unknown> = {};
    for (const id of streetItems(v, hospitalView.value)) state[id] = true;
    if (v.tick !== this.momentsTick) Object.assign(state, streetMoments(v));
    this.momentsTick = v.tick;
    this.send({ type: 'street', on, words, lite: this.lite(), still, hour: this.streetHour(v), state });
  }

  /** Recorrido en primera persona: se entra desde el botón del plano y se sale con Esc, al subir o al ir a la calle. */
  private sendWalk(): void {
    const on = walkMode.value && !outside.value && commonFloor.value === null;
    if (walkMode.value && !on) walkMode.value = false;
    if (this.host.ready && on !== this.walking) {
      this.walking = on;
      this.send({ type: 'walk', on });
      if (!on) this.send({ type: 'walkkeys', turn: 0, fwd: 0, strafe: 0 });
    }
  }

  private sendHeat(): void {
    const on = heatLayer.value && commonFloor.value === null;
    if (this.host.ready) this.send({ type: 'heat', on });
  }

  /** Visión de investigador: solo los vínculos que se pueden deducir de lo observado. */
  private sendClues(): void {
    const on = detective.value && commonFloor.value === null;
    const v = view.value;
    const bed = selectedBed.value;
    if (!this.host.ready || !v) return;
    if (!on) {
      this.send({ type: 'clues', on });
      return;
    }
    const { log, sim } = getSession();
    const found = log.findings(v, sim.scenario.pathogens[0]!.id, bed);
    this.send({
      type: 'clues',
      on,
      colors: DETECTIVE_COLORS,
      links: found.links,
      clusters: found.clusters,
      positives: found.positives,
      route: found.focus?.route ?? [],
    });
  }

  private words(): Record<string, string> {
    return Object.fromEntries(SIGNS.map((k) => [k, t(`ui.exterior.sign.${k}`)]));
  }

  private lite(): boolean {
    const small = window.innerWidth < 768 || matchMedia('(pointer: coarse)').matches;
    return graphics.value === 'low' || (graphics.value === 'auto' && small);
  }

  private still(): boolean {
    return prefersReducedMotion() || autoLevel.value === 0;
  }

  private night(): boolean {
    return dayNight.value && rookie.value === null && !detective.value;
  }

  private streetHour(v: SimView): number {
    return this.night() ? v.hour + getSession().clock.fraction : 11;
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
    const audit = this.current()?.levers.audit.active ?? false;
    return [...this.agents.values()].map((a) => {
      const yaw = a.facing === 'down' ? 0 : a.facing === 'up' ? Math.PI : (a.flip ? -1 : 1) * (Math.PI / 2);
      return {
        id: a.id,
        role: a.role,
        frames: [[a.x + 0.5, a.y + 0.5, a.pose, yaw, a.gownAmount]],
        // La higiene omitida solo se ve con la auditoría activa (observación directa).
        missed: audit && a.missedHygiene,
      };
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
      window.setTimeout(() => this.loading?.remove(), 900);
      this.lastTick = -1;
      this.sendScene(v);
      this.sendStreet();
      this.sendHeat();
      this.sendClues();
    }
    const { speed, paused } = clockState.value;
    const step = paused ? 0 : dt * (VISUAL_SPEED[speed] ?? 1);
    for (const a of this.agents.values()) a.update(step, this.ctx);

    this.sendInset();
    if (walkMode.value && !this.walking) this.sendWalk();
    const command = cameraCommand.value;
    if (command.n !== this.lastCommand) {
      this.lastCommand = command.n;
      this.send({ type: 'camera', cmd: command.cmd });
    }
    const look = streetLook.value;
    if (look.n !== this.lastLook) {
      this.lastLook = look.n;
      this.send({ type: 'look', id: look.id });
    }
    this.sinceStaff += dt;
    if (this.sinceStaff < 1 / 30) return;
    this.sinceStaff = 0;
    this.send({
      type: 'frame',
      staff: this.staffFrames(),
      moving: !paused,
      still: this.still(),
      night: this.night(),
      hour: v.hour + getSession().clock.fraction,
    });
  };

  /** El hospital se centra en el hueco que dejan los paneles, no en la ventana entera. */
  private sendInset(): void {
    const rect = document.querySelector('.map-layer')?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const x = (rect.left + rect.width / 2) / window.innerWidth - 0.5;
    // En el móvil vertical la hoja tapa la mitad de abajo: el hueco libre acaba donde empieza ella.
    const sheet = document.querySelector('.sidepanel.open .panel-body')?.getBoundingClientRect();
    const covered = sheet && sheet.width >= window.innerWidth * 0.9 && sheet.top > rect.top + 80;
    const bottom = covered ? Math.min(rect.bottom, sheet.top) : rect.bottom;
    const y = (rect.top + bottom) / 2 / window.innerHeight - 0.5;
    const key = `${x.toFixed(3)},${y.toFixed(3)}`;
    if (key === this.lastInset) return;
    this.lastInset = key;
    this.send({ type: 'inset', x, y });
  }

  /** En el recorrido, W/S o ↑/↓ avanzan, A/D se desplazan y Q/E o ←/→ giran. */
  private sendWalkKeys(): void {
    const h = (k: string) => (this.held.has(k) ? 1 : 0);
    const stick = walkStick.value;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    this.send({
      type: 'walkkeys',
      fwd: clamp(h('w') + h('arrowup') - h('s') - h('arrowdown') - stick.y),
      strafe: clamp(h('d') - h('a') + stick.x),
      turn: h('e') + h('arrowright') - h('q') - h('arrowleft'),
    });
  }

  private setupKeys(): void {
    const onUp = (e: KeyboardEvent) => {
      if (this.held.delete(e.key.toLowerCase())) this.sendWalkKeys();
    };
    window.addEventListener('keyup', onUp);
    this.disposers.push(() => window.removeEventListener('keyup', onUp));
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsBlocked(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (walkMode.value) {
        const k = e.key.toLowerCase();
        if (k === 'escape') {
          walkMode.value = false;
          return;
        }
        if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
          e.preventDefault();
          if (!this.held.has(k)) {
            this.held.add(k);
            this.sendWalkKeys();
          }
          return;
        }
      }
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
      else if (key === 'r') moveCamera('higher');
      else if (key === 'f') moveCamera('lower');
      else if (key === 'i') {
        outside.value = false;
        detective.value = !detective.value;
      } else if (key === 'c') heatLayer.value = !heatLayer.value;
      else if (key === 'x' && rookie.value === null) goOutside(!outside.value, this.unit);
      else if (key === 'escape') {
        if (outside.value) goOutside(false, this.unit);
        else selectedBed.value = null;
      }
    };
    window.addEventListener('keydown', onKey);
    this.disposers.push(() => window.removeEventListener('keydown', onKey));
  }
}
