// Vista del hospital dibujada por Godot. Hace el mismo papel que HospitalView (Three.js): solo LEE el
// snapshot conocido del store y escribe en `selectedBed`. Godot recibe mensajes por una cola en `window`.

import { batch, effect } from '@preact/signals';
import { arcade, openArcade } from '../../app/arcade';
import { minigame, openMinigame } from '../../app/minigames';
import { SPEEDS } from '../../app/clock';
import { locale, t } from '../../app/i18n';
import { cinematic, dayNight, sound } from '../../app/settings';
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
  nextDialog,
  onMissionFloor,
  walkAim,
  walkMode,
  walkStick,
  walkVeil,
  sheetOpen,
  outside,
  rookie,
  selectedBed,
  streetLook,
  view,
} from '../../app/store';
import { goOutside } from '../../app/travel';
import { lamp, settleLamp } from '../../app/tools';
import { foundMark, toggleLamp, useAim, visitBed } from '../../app/walk';
import { hear, startWalkSound, stopWalkSound, walkCue, type WalkCue } from '../../app/walkSound';
import { parseMap, type ParsedMap, type SimView } from '../../engine';
import { scenarios } from '../../scenarios';
import { buildAreaMap } from '../../scenarios/common-areas';
import { prefersReducedMotion, shortcutsBlocked } from '../keyboard';
import { LookFinger } from '../logic/lookFinger';
import { StaffAgent, visitsFromEvents, type AgentContext } from '../logic/agents';
import { bedChips, bedVisual, HEAT_COLOR, heatRect, needsDecision } from '../logic/bedState';
import { areaKey, areaScene, floorKey, levelOf } from '../logic/floors';
import { streetItems, streetMoments } from '../logic/exterior';
import { Crowd } from '../logic/crowd';
import { buildLayout, type Layout } from '../logic/layout';
import { PathCache } from '../logic/pathfinding';
import { DETECTIVE_COLORS } from '../logic/statusGlyphs';
import { occupancy, transfers } from '../logic/transfers';
import { drawIcon, type IconKind } from '../statusIcons';
import { isLite, signWords } from './common';
import { attach, detach, nextShown, sampleFrame, sceneShown, skipFrames, type Host } from './engine';
import { bedBoard, signFontReady, signSheet } from './signage';

/** Las chapas de estado se dibujan aquí, con los mismos símbolos que la leyenda, y Godot las usa tal cual. */
const ICONS: IconKind[] = [
  'unknown',
  'negative',
  'colonized',
  'infected',
  'pending',
  'missed',
  'closed',
  'watched',
  'act',
];
let icons: Record<string, string> | null = null;

function iconImages(): Record<string, string> {
  return (icons ??= Object.fromEntries(ICONS.map((k) => [k, drawIcon(k).toDataURL().split(',')[1]!])));
}

/** Lo que tarda en bajar el velo que tapa el cambio al recorrido, y cuánto se espera como mucho a verlo dibujado. */
const VEIL_MS = 170;
const VEIL_LIMIT_MS = 4000;

/** La animación acompaña a la velocidad elegida, pero a ×2 y ×4 no va al mismo ritmo que la simulación. */
const VISUAL_SPEED: Record<number, number> = { 1: 0.5, 2: 1.5, 4: 2.5 };

export class GodotView {
  private readonly host: Host;
  private readonly unit: string;
  private readonly layout: Layout;
  private readonly tiles: unknown;
  private readonly rooms: ParsedMap['rooms'];
  private readonly ctx: AgentContext;
  private readonly agents = new Map<string, StaffAgent>();
  private readonly crowd: Crowd;
  private readonly disposers: (() => void)[] = [];
  private occupied: ReturnType<typeof occupancy> | null = null;
  private lastTick = -1;
  private lastCommand = cameraCommand.value.n;
  private wasReady = false;
  private sinceStaff = 0;
  private lastFrame = 0;
  private lastInset = '';
  private lastLook = streetLook.value.n;
  private momentsTick = view.value?.tick ?? -1;
  private raf = 0;
  private picked: string | null = null;
  /** A pie: por una planta, por la calle o nada. */
  private walking: '' | 'floor' | 'street' = '';
  /** Lo último que se ha mandado de la linterna. */
  private lit = '';
  private gone = false;
  /** Por dónde se llega a pie (ascensor o puerta): de eso depende dónde empieza el recorrido. */
  private arriving: string;
  private staged: string | null = null;
  private signs = '';
  /** Los rótulos esperan a su letra: sobre un lienzo no se cambia sola al llegar. */
  private lettered = false;
  private board = '';
  private readonly held = new Set<string>();
  private readonly finger = new LookFinger();

  constructor(parent: HTMLElement, from: string, enter: (door: string) => void) {
    this.arriving = from;
    this.host = attach(this, parent, {
      pick: (bed) => {
        if (lamp.peek()) return;
        if (bed === 'pc') {
          openArcade();
          return;
        }
        if (bed === 'autoclave' || bed === 'cart' || bed === 'bins') {
          openMinigame(bed === 'autoclave' ? 'trace' : bed === 'cart' ? 'clean' : 'waste');
          return;
        }
        if (!walkMode.value) selectedBed.value = bed || null;
        // A pie se abre la ficha de la cama que ya se tiene delante; a las demás, Godot va andando.
        else if (bed && walkAim.peek() === `bed:${bed}`) visitBed(bed);
      },
      cue: (kind, pan, force) => walkCue(kind as WalkCue, { pan, force }),
      sense: (aim, beepPan, beep, ventPan, vent) => {
        if (walkAim.value !== aim) walkAim.value = aim;
        hear({ pan: beepPan, force: beep }, { pan: ventPan, force: vent });
      },
      found: foundMark,
      door: (way, which) => {
        if (way === 'in') enter(which);
        else this.stepOut(which);
      },
    });
    if (from) walkMode.value = true;

    const session = getSession();
    const level = commonFloor.value;
    this.unit = level === null ? (floor.value ?? session.sim.focus) : areaScene(level);
    const map =
      level === null
        ? session.sim.units[this.unit]!.map
        : parseMap(
            buildAreaMap(level, Math.max(...Object.values(session.sim.units).map((u) => u.map.width))),
          );
    this.layout = buildLayout(map);
    this.crowd = new Crowd(this.layout.walkable);
    this.tiles = map.tiles;
    this.rooms = map.rooms;
    this.ctx = { layout: this.layout, paths: new PathCache(this.layout.walkable) };

    this.send({ type: 'icons', images: iconImages() });
    let gone = false;
    void signFontReady().then(() => {
      if (gone) return;
      this.lettered = true;
      const v = view.peek();
      if (this.host.ready && v) this.sendSigns(floorView.peek() ?? v);
    });
    this.disposers.push(
      () => (gone = true),
      effect(() => {
        const v = floorView.value ?? view.value;
        if (v && this.host.ready && v.tick !== this.lastTick) this.sendScene(v);
      }),
      effect(() => {
        const bed = selectedBed.value;
        if (this.host.ready && bed !== this.picked)
          this.send({ type: 'select', bed: bed ?? '', near: cinematic.peek() });
        this.picked = bed;
      }),
    );
    // Abrir la ficha de una cama desde un panel devuelve dentro.
    this.disposers.push(
      effect(() => {
        // Mientras se juega en un ordenador, la planta está tapada: no se dibuja.
        this.send({ type: 'sleep', on: arcade.value || minigame.value !== null });
      }),
      effect(() => {
        if (selectedBed.value && outside.peek()) outside.value = false;
      }),
      effect(() => this.sendStreet()),
      effect(() => this.sendHeat()),
      effect(() => this.sendClues()),
      effect(() => this.sendStage()),
      effect(() => this.sendWalk()),
      effect(() => {
        const v = floorView.value ?? view.value;
        if (v) settleLamp(v);
      }),
      // La linterna se guarda al salir del recorrido o al abrir la ficha de una cama.
      effect(() => {
        if (!walkMode.value || selectedBed.value) lamp.value = null;
      }),
      effect(() => this.sendLamp()),
      effect(() => {
        void walkStick.value;
        this.sendWalkKeys();
      }),
      effect(() => {
        void locale.value;
        const v = floorView.value ?? view.value;
        if (this.host.ready && v) this.sendSigns(v);
      }),
      // El ambiente suena mientras se va a pie (y el sonido esté activado).
      effect(() => {
        if (walkMode.value && !outside.value && sound.value) startWalkSound(() => clockState.peek().paused);
        else stopWalkSound();
      }),
    );
    this.setupKeys();
    this.setupLook(parent);
    // Con el motor ya en marcha, los efectos de arriba acaban de mandarlo todo.
    this.wasReady = this.host.ready;
    skipFrames(4);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    // Primero se desconecta del store: lo que se apague ahora ya no es cosa de esta vista.
    for (const d of this.disposers) d();
    walkMode.value = false;
    walkVeil.value = false;
    walkAim.value = '';
    walkStick.value = { x: 0, y: 0 };
    lamp.value = null;
    stopWalkSound();
    detach(this);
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
          return { ...b, ...visual, chips: bedChips(visual, needsDecision(b, pathogen)), heat };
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
      words: signWords(),
      lite: isLite(),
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
    const words = signWords();
    if (!v || !this.host.ready) return;
    const state: Record<string, unknown> = {};
    for (const id of streetItems(v, hospitalView.value)) state[id] = true;
    if (v.tick !== this.momentsTick) Object.assign(state, streetMoments(v));
    this.momentsTick = v.tick;
    this.send({ type: 'street', on, words, lite: isLite(), still, hour: this.streetHour(v), state });
  }

  /** Del vestíbulo a la calle: se sigue a pie, sin ascensor ni botones. */
  private stepOut(door: string): void {
    if (!walkMode.peek() || outside.peek()) return;
    this.arriving = door;
    batch(() => {
      selectedBed.value = null;
      sheetOpen.value = false;
      outside.value = true;
    });
  }

  /** Recorrido en primera persona: se entra desde el botón del plano y se sale con Esc, al subir o al cambiar de sitio. */
  private sendWalk(): void {
    const on = !walkMode.value ? '' : outside.value ? 'street' : 'floor';
    if (!this.host.ready || on === this.walking) return;
    this.walking = on;
    const go = (): void => {
      // Un doble toque rápido puede haberlo deshecho mientras bajaba el velo, o ya se ha cambiado de planta.
      if (this.gone || this.walking !== on) return;
      this.send({ type: 'walk', on: on !== '', street: on === 'street', from: this.arriving });
      this.arriving = '';
      if (!on) {
        this.send({ type: 'walkkeys', turn: 0, fwd: 0, strafe: 0 });
        walkAim.value = '';
      }
    };
    // Las puertas del ascensor ya tapan el cambio.
    if (this.arriving === 'lift' || this.still()) {
      if (this.arriving === 'lift') walkCue('lift');
      go();
      return;
    }
    walkVeil.value = true;
    setTimeout(() => {
      go();
      const limit = new Promise((resolve) => setTimeout(resolve, VEIL_LIMIT_MS));
      void Promise.race([nextShown(), limit]).then(() => (walkVeil.value = false));
    }, VEIL_MS);
  }

  /** Linterna UV: se enciende al pedirla, y las marcas llegan cuando el motor responde. */
  private sendLamp(): void {
    const l = lamp.value;
    const key = l ? `${l.bed} ${l.marks?.join() ?? '?'}` : '';
    if (!this.host.ready || key === this.lit) return;
    const same = l !== null && this.lit.startsWith(`${l.bed} `);
    this.lit = key;
    if (l) this.send({ type: 'lamp', on: true, bed: l.bed, marks: l.marks ?? [], near: !same });
    else this.send({ type: 'lamp', on: false });
  }

  /** Rótulos y pizarra, los mismos desde arriba y a pie: se rehacen si cambia el idioma o lo que se sabe de las camas. */
  private sendSigns(v: SimView): void {
    if (!this.lettered) return;
    const common = commonFloor.peek();
    if (common !== null) {
      // En las zonas comunes no hay pizarra de camas: solo los rótulos, con el nombre del sitio.
      if (this.signs === locale.value) return;
      this.signs = locale.value;
      const area = t(`ui.floors.areas.${areaKey(common)}`);
      const sheet = signSheet(this.unit, this.rooms, '', floorKey(common), area);
      this.send({ type: 'signs', ...sheet });
      return;
    }
    if (this.signs !== locale.value) {
      this.signs = locale.value;
      const level = hospitalView.peek() ? floorKey(levelOf(hospitalView.peek()!, this.unit)) : '';
      const sheet = signSheet(this.unit, this.rooms, t(`scenarios.${this.unit}.pathogen`), level);
      this.send({ type: 'signs', ...sheet });
    }
    const pathogen = scenarios[this.unit]?.pathogens[0]?.id ?? missionPathogen();
    const title = t('ui.signs.beds.title', { unit: t(`ui.floors.names.${this.unit}`) });
    const board = bedBoard(v, pathogen, title);
    if (board.key === this.board) return;
    this.board = board.key;
    this.send({ type: 'board', image: board.image() });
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

  /** Cámara de cine: al abrirse un aviso se acerca a la cama de la que habla o al control, y al cerrarlo vuelve. */
  private sendStage(): void {
    const v = view.value;
    const dialog = v && cinematic.value && !detective.value ? nextDialog(v) : undefined;
    const id = dialog && onMissionFloor() ? dialog.id : null;
    if (!this.host.ready || id === this.staged) return;
    this.staged = id;
    const about = Object.values(dialog?.data ?? {});
    const bed = v?.beds.find((b) => about.includes(b.id) || (b.patient && about.includes(b.patient.id)));
    this.send({ type: 'stage', on: id !== null, bed: bed?.id ?? '' });
  }

  private still(): boolean {
    return prefersReducedMotion();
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
    const v = this.current();
    const audit = v?.levers.audit.active ?? false;
    const watched = v?.bedside.watching?.staffId;
    const tired = new Set(v?.staff.filter((s) => s.tired).map((s) => s.id));
    return [...this.agents.values()].map((a) => {
      const yaw = a.facing === 'down' ? 0 : a.facing === 'up' ? Math.PI : (a.flip ? -1 : 1) * (Math.PI / 2);
      const off = this.crowd.shift(a.id);
      const pose = this.crowd.settling(a.id) ? 'walk' : a.pose;
      return {
        id: a.id,
        role: a.role,
        frames: [[a.x + off.x + 0.5, a.y + off.y + 0.5, pose, yaw, a.gownAmount]],
        // La higiene omitida solo se ve con la auditoría activa (observación directa).
        missed: audit && a.missedHygiene,
        watched: a.id === watched,
        // El equipo nota el cansancio: también lo dice la ficha de la cama.
        tired: tired.has(a.id),
      };
    });
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const elapsed = now - (this.lastFrame || now);
    const dt = Math.min(0.1, elapsed / 1000);
    this.lastFrame = now;
    if (sceneShown.value) sampleFrame(elapsed);
    const v = this.current();
    if (!v || !this.host.ready) return;
    if (!this.wasReady) {
      this.wasReady = true;
      skipFrames(4);
      this.sendScene(v);
      this.sendSigns(v);
      this.sendStreet();
      this.sendHeat();
      this.sendClues();
    }
    const { speed, paused } = clockState.value;
    const step = paused ? 0 : dt * (VISUAL_SPEED[speed] ?? 1);
    for (const a of this.agents.values()) a.update(step, this.ctx);
    this.crowd.update(
      step,
      [...this.agents.values()].map((a) => ({
        id: a.id,
        x: a.x,
        y: a.y,
        walking: a.pose === 'walk',
        sideways: a.facing === 'side',
      })),
    );

    const swipe = this.finger.take();
    if (swipe && walkMode.value) this.send({ type: 'walklook', ...swipe });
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
      morale: v.meters.morale,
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

  /** A pie, en pantallas táctiles, la vista la mueve el primer dedo que se posa en el lienzo. */
  private setupLook(parent: HTMLElement): void {
    const on = (type: string, fn: (e: PointerEvent) => void) => {
      const run = (e: Event) => {
        const p = e as PointerEvent;
        if (p.pointerType === 'touch') fn(p);
      };
      parent.addEventListener(type, run);
      this.disposers.push(() => parent.removeEventListener(type, run));
    };
    on('pointerdown', (e) => {
      if (walkMode.peek() && e.target instanceof HTMLCanvasElement)
        this.finger.down(e.pointerId, e.clientX, e.clientY);
    });
    on('pointermove', (e) =>
      this.finger.move(
        e.pointerId,
        e.clientX,
        e.clientY,
        Math.min(parent.clientWidth, parent.clientHeight) || window.innerWidth,
      ),
    );
    for (const end of ['pointerup', 'pointercancel']) on(end, (e) => this.finger.up(e.pointerId));
    this.disposers.push(
      effect(() => {
        void walkMode.value;
        this.finger.reset();
      }),
    );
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
          if (lamp.value) toggleLamp();
          else if (selectedBed.value) selectedBed.value = null;
          else walkMode.value = false;
          return;
        }
        if (k === 'l') {
          if (!e.repeat) toggleLamp();
          return;
        }
        if (k === 'f' || k === 'enter') {
          e.preventDefault();
          if (!e.repeat) useAim();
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
