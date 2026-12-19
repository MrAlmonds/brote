import { t } from '../../app/i18n';
// Vista 3D de la UCI (Three.js): diorama con modelos propios generados por código y cámara libre.
// Solo LEE el snapshot conocido del motor (signals del store) y escribe en `selectedBed`, `heatLayer` y
// `detective`; las acciones van por el reloj y el store.

import * as THREE from 'three';
import type { BedId, Dialog, ParsedMap, PatientId, SimView } from '../../engine';
import {
  cameraCommand,
  clockState,
  commonFloor,
  detective,
  floorView,
  getSession,
  heatLayer,
  hospitalView,
  missionPathogen,
  moveCamera,
  nextDialog,
  rookie,
  screen,
  selectedBed,
  view,
  viewedUnit,
} from '../../app/store';
import { autoLevel, cinematic, dayNight, graphics } from '../../app/settings';
import { SPEEDS } from '../../app/clock';
import { CAMPAIGN_ORDER } from '../../scenarios';
import { EVENT_SPEAKERS } from '../../scenarios/uci-kpc/characters';
import { StaffAgent, visitsFromEvents, type AgentContext } from '../logic/agents';
import { sceneCues, sceneState, type SceneState } from '../logic/scenes';
import { Scenes } from './Scenes';
import { NOON, daylight } from '../logic/daylight';
import type { Findings } from '../logic/investigation';
import { buildLayout, type BedLayout, type Layout } from '../logic/layout';
import {
  EL_MAX,
  EL_MIN,
  focal,
  nearestAzimuth,
  project,
  rad,
  type Area,
  type Shot,
  type Vec3,
} from '../logic/orbit';
import { PathCache } from '../logic/pathfinding';
import { bedVisual, bundleVisual, type BedVisualState } from '../logic/bedState';
import { occupancy, transfers, type Transfer } from '../logic/transfers';
import { prefersReducedMotion, shortcutsBlocked } from '../keyboard';
import { G, SCREEN_GLOW_MAT, bake, disposeTree, type Grad } from './kit';
import * as P from './props';
import { themeFor } from './themes';
import { buildSurroundings } from './surroundings';
import { AreaCrowd, dressArea } from './areas';
import { buildAreaMap } from '../../scenarios/common-areas';
import { parseMap } from '../../engine';
import { buildLowerStoreys } from './building';
import { groundDrop, levelOf } from '../logic/floors';
import { CameraRig, PACE } from './CameraRig';
import { Chibi, STAFF_SCALE, yawFor, type ChibiPose } from './characters';
import { DetectiveLayer } from './DetectiveLayer';
import { Lighting, type LampSpot } from './Lighting';
import { PORTRAIT_LOOKS } from './portraits';
import { Post } from './Post';
import { Transport } from './Transport';
import {
  MONITOR_LEVELS,
  MonitorScreen,
  PATIENT_LOOKS,
  HEAD_OF_BED,
  showLook,
  buildGurney,
  blob,
  buildBed,
  buildStatic,
  floorLetter,
  frameRing,
  iconMaterial,
  iconSprite,
  plateMaterial,
  setWallHeight,
  wallGoal,
  type BedModel,
  type IconKind,
  type Wall,
} from './models';

/** La animación va algo más rápida a ×2 y ×4, pero no al mismo ritmo que la simulación. */
const VISUAL_SPEED: Record<number, number> = { 1: 1, 2: 1.5, 4: 2.5 };
/** Variantes de aspecto del personal (piel, pelo, peinado). */
const STAFF_VARIANTS = 9;
const WARM_ROLES = ['nurse', 'doctor', 'aux'] as const;
/**
 * Vista general: acimut desde +z hacia +x y elevación sobre el suelo. La planta es alargada: en un hueco
 * vertical (móvil) se mira casi desde el lateral para que su lado largo ocupe el alto.
 */
/** Distancia mínima (casillas) entre dos personas del personal en la vista. */
const STAFF_GAP = 0.55;
/** Segundos reales que la cama queda cubierta tras un fallecimiento. */
const LANDSCAPE = { az: rad(4), el: rad(57) };
const PORTRAIT = { az: rad(87), el: rad(60) };
/** El investigador mira desde más arriba: los vínculos se leen como un mapa. */
const DETECTIVE_EL = rad(60);
/** Zoom mínimo al enfocar una cama con la hoja inferior abierta (móvil). */
const FOCUS_ZOOM = 44;
/** Positivos conocidos a la vez con los que el ambiente llega a su punto más frío. */
const COLD_AT = 6;
/** Nivel de calidad: 2 = todo, 1 = sin desenfoque y con sombras más ligeras, 0 = sin sombras. */
const QUALITY = [
  { ratio: 1, shadow: 0 },
  { ratio: 1.4, shadow: 1024 },
  { ratio: 1.8, shadow: 2048 },
] as const;
const LEVEL = { low: 0, medium: 1, high: 2 } as const;
/** Moral por debajo de la cual se ve agotado a medio equipo (a todo, por debajo de la mitad). */
const TIRED_AT = 45;

const STATE_GRAD: Partial<Record<BedVisualState, Grad>> = {
  unknown: ['#8d90a8', '#686c85'],
  negative: G.grn,
  colonized: G.ora,
  infected: G.red,
};
const HEAT_COLOR: Partial<Record<BedVisualState, string>> = {
  unknown: '#4e5068',
  negative: '#2f9e6c',
  colonized: '#ff6a2c',
  infected: '#d23a3a',
};

interface StaffModel {
  agent: StaffAgent;
  chibi: Chibi;
  missed: THREE.Sprite;
  rubSeen: number;
  /** Desplazamiento visual para no pisar a un compañero (objetivo y valor suavizado). */
  push: { x: number; z: number };
  sep: { x: number; z: number };
}

interface BedView3D {
  model: BedModel;
  rings: Map<BedVisualState, THREE.Group>;
  heat: THREE.Mesh;
  badge: THREE.Sprite;
  pending: THREE.Sprite;
  letter: THREE.Mesh;
  blanket: THREE.Object3D;
  occupied: boolean;
}

interface Particle {
  sprite: THREE.Sprite;
  vy: number;
  life: number;
  age: number;
}

interface Effect {
  object: THREE.Object3D;
  age: number;
  life: number;
  update(k: number): void;
}

export class HospitalView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly rig: CameraRig;
  private readonly lighting: Lighting;
  private readonly post: Post;
  private readonly clues: DetectiveLayer;
  private readonly walls: Wall[];
  private readonly ground: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly map: ParsedMap;
  private readonly layout: Layout;
  private readonly ctx: AgentContext;
  private readonly screens = Array.from(
    { length: MONITOR_LEVELS },
    (_, l) => new MonitorScreen(l, [t('echo.monitor'), t('echo.monitorShort')]),
  );
  /** Mesa de cada quirófano (con el paciente cuando se está operando). */
  private readonly orTables = new Map<string, { patient: THREE.Object3D; look: number }>();
  private readonly staff = new Map<string, StaffModel>();
  /** Carro de limpieza y equipo de luz ultravioleta de cada limpiadora con una limpieza en curso. */
  private readonly cleaningKit = new Map<string, { cart: THREE.Group; uv: THREE.Group }>();
  private readonly leaving: { chibi: Chibi; t: number }[] = [];
  private readonly parked = new Map<string, Chibi[]>();
  private warm = 0;
  private warmWait = 0;
  private readonly poolKey = new WeakMap<Chibi, string>();
  private readonly gurneys: { look: number; group: THREE.Group; busy: boolean }[] = [];
  private readonly beds = new Map<string, BedView3D>();
  private readonly particles: Particle[] = [];
  private readonly effects: Effect[] = [];
  private readonly transports: Transport[] = [];
  private occupied: Map<PatientId, BedId> | null = null;
  private readonly selection: THREE.Group;
  private readonly hover: THREE.Group;
  /** Centro del control de enfermería y sitio donde se coloca quien presenta un aviso. */
  private readonly desk: { x: number; z: number };
  private readonly stage: { x: number; z: number };
  private guest: { chibi: Chibi; dialogId: string; scale: number; leaving: boolean } | null = null;
  /** Encuadre previo a que la cámara se moviera sola, para volver a él. */
  private before: Shot | null = null;
  /** Qué está encuadrando la cámara por su cuenta: una cama, un aviso o nada. */
  private cue = '';
  /** La cámara de cine está en un primer plano (con desenfoque y luz propia). */
  private filming = false;
  /** Se ve la planta entera: al girar con los botones se vuelve a encuadrar completa. */
  private general = true;
  private cueWait = 0;
  private lastCommand = cameraCommand.value.n;
  private lastDetective = false;
  private detectiveWait = 0;
  private cluesKey = '';
  private found: Findings | null = null;
  private readonly reduceMotion = prefersReducedMotion();
  private autoLevel: 0 | 1 | 2 = autoLevel.value ?? (matchMedia('(pointer: coarse)').matches ? 1 : 2);
  private level: 0 | 1 | 2 = 2;
  private pace = { sum: 0, n: 0 };
  private lastTick = -1;
  private time0 = 0;
  private lastFrame = 0;
  private oddFrame = false;
  private raf = 0;
  private screenTimer = 0;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; moved: boolean; turn: boolean } | null = null;
  /** Punto del suelo alrededor del que se gira, y encuadre al empezar el gesto. */
  private grip: { p: Vec3; x: number; y: number; zoom: number; shot: Shot } | null = null;
  private pinch: { dist: number; angle: number; mid: { x: number; y: number } } | null = null;
  private readonly cleanups: (() => void)[] = [];

  /** Planta (unidad) que dibuja esta vista: cada cambio de planta crea una vista nueva. */
  private readonly unitId: string;
  private readonly isMission: boolean;
  /** Nivel de las zonas comunes, si es lo que dibuja esta vista (sin camas ni personal del motor). */
  private readonly area = commonFloor.value;
  private crowd: AreaCrowd | null = null;
  private readonly scenes: Scenes | null = null;
  private sceneBefore: SceneState | null = null;

  constructor(private readonly parent: HTMLElement) {
    const session = getSession();
    this.unitId = viewedUnit();
    this.isMission = this.area === null && this.unitId === session.sim.focus;
    const unit = session.sim.units[this.unitId]!;
    const scenarioId = unit.scenario.id;
    this.map =
      this.area === null ? unit.map : parseMap(buildAreaMap(this.area, Math.max(31, unit.map.width)));
    this.layout = buildLayout(this.map);
    this.ctx = { layout: this.layout, paths: new PathCache(this.layout.walkable) };
    const { width: w, height: d } = this.map;
    this.rig = new CameraRig({ w, d, height: 1.05 });

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    parent.appendChild(this.renderer.domElement);
    this.post = new Post(this.renderer);

    const n = this.map.nurseStation;
    const deskX = n.length ? n.reduce((sum, p) => sum + p.x + 0.5, 0) / n.length : w / 2;
    const deskY = n.length ? n[0]!.y : Math.floor(d / 2);
    this.desk = { x: deskX, z: deskY + 0.5 };
    this.stage = { x: (n.length ? Math.max(...n.map((p) => p.x)) : w / 2) + 3.5, z: deskY + 0.6 };
    this.lighting = new Lighting(this.scene, { w, d }, this.desk, this.lampSpots());
    const basement = this.area !== null && this.area < 0;
    this.ground = basement ? backdrop('#4a4254', '#514959') : backdrop();
    this.scene.add(this.ground);
    const surroundings = buildSurroundings(
      this.map.width,
      this.map.height,
      this.map.entrances[0] ?? null,
      themeFor(scenarioId).surroundings,
    ).group;
    // Bajo tierra no hay calle ni jardín.
    if (!basement) this.scene.add(surroundings);
    // La planta se ve a su altura: la calle queda abajo y debajo están las plantas inferiores.
    const level = this.area ?? levelOf(hospitalView.value, this.unitId);
    const drop = groundDrop(level);
    if (drop > 0) {
      this.ground.position.y -= drop;
      surroundings.position.y = -drop;
      this.scene.add(buildLowerStoreys(w, d, level, this.map.entrances[0] ?? null));
    }
    const ward = buildStatic(
      this.map,
      this.layout,
      Math.max(0, CAMPAIGN_ORDER.indexOf(scenarioId)),
      themeFor(scenarioId),
      this.area,
    );
    this.walls = ward.walls;
    this.scene.add(ward.group);
    for (const b of this.layout.beds) this.createBed(b);
    this.createOperatingRooms();
    if (this.area !== null) {
      const set = dressArea(this.area, this.map.width);
      this.crowd = new AreaCrowd(this.layout, set.blocked, this.area === 0 ? 14 : 6);
      this.scene.add(set.group, this.crowd.group);
    }
    if (this.area === null)
      this.scenes = new Scenes(
        this.scene,
        this.map,
        this.layout,
        this.ctx.paths,
        this.reduceMotion,
        this.isMission,
        { x: Math.floor(this.stage.x), y: Math.floor(this.stage.z) },
      );
    this.clues = new DetectiveLayer(this.layout);
    this.scene.add(this.clues.group);
    this.selection = frameRing(1.22, 1.22, 0.1, G.yel);
    this.hover = frameRing(1.18, 1.18, 0.06, ['#ffffff', '#e8e6f6']);
    this.selection.visible = this.hover.visible = false;
    this.scene.add(this.selection, this.hover);

    this.setupInput();
    // Se reencuadra al cambiar el tamaño del contenedor o de la ventana (la interfaz cambia de forma al
    // pasar de escritorio a móvil, así que se mide en el fotograma siguiente).
    let pending = 0;
    const onResize = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => this.fit());
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(parent);
    window.addEventListener('resize', onResize);
    // La interfaz (Preact) se pinta y cambia de tamaño después de crear la vista: si el hueco libre cambia
    // mientras la cámara sigue en la vista general, se reencuadra (nunca se pisa una cámara movida a mano).
    const uiRo = new ResizeObserver(() => {
      if (!this.general) return;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        if (this.general) this.fit();
      });
    });
    const watchUi = () => {
      for (const sel of ['.topbar', '.sidepanel', '.tabbar', '.clues']) {
        const el = document.querySelector(sel);
        if (el) uiRo.observe(el);
      }
    };
    watchUi();
    const uiMo = new MutationObserver(watchUi);
    uiMo.observe(document.getElementById('ui') ?? document.body, { childList: true, subtree: true });
    this.cleanups.push(() => {
      uiRo.disconnect();
      uiMo.disconnect();
      ro.disconnect();
      cancelAnimationFrame(pending);
      window.removeEventListener('resize', onResize);
    });
    // Se encuadra en el fotograma siguiente: así la interfaz HTML ya está colocada y se mide bien.
    requestAnimationFrame(() => this.fit());
    this.fit();
    for (const wall of this.walls) setWallHeight(wall, wallGoal(wall, this.rig.shot.az));
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const c of this.cleanups) c();
    this.scenes?.dispose();
    this.clues.dispose();
    this.lighting.dispose();
    this.post.dispose();
    this.ground.material.map?.dispose();
    disposeTree(this.scene);
    for (const list of this.parked.values()) for (const c of list) disposeTree(c.root);
    for (const g of this.gurneys) disposeTree(g.group);
    for (const sc of this.screens) sc.texture.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ── Escena ────────────────────────────────────────────────────────────────

  /** Charcos de luz nocturna: cabeceros, control, pasillo y almacén. */
  private lampSpots(): LampSpot[] {
    const out: LampSpot[] = this.layout.beds.map((b) => ({
      x: b.x + 0.5,
      z: b.y + (b.headDown ? 0.75 : 0.25),
      r: 2.45,
    }));
    out.push({ ...this.desk, r: 3 });
    for (const r of this.map.rooms) {
      const { x, y, w, h } = r.rect;
      const step = r.kind === 'corridor' ? 6 : r.kind === 'support' ? 5 : 0;
      if (step)
        for (let lx = x + (r.kind === 'corridor' ? 14 : 2.5); lx < x + w - 1; lx += step)
          out.push({ x: lx, z: y + h / 2, r: 1.9 });
    }
    return out;
  }

  private addChibi(role: ConstructorParameters<typeof Chibi>[0], variant: number): Chibi {
    const key = `${role}:${variant}`;
    let chibi = this.parked.get(key)?.pop();
    if (!chibi) {
      chibi = new Chibi(role, variant);
      chibi.root.add(blob(0.62, 0.56));
      this.poolKey.set(chibi, key);
    }
    chibi.setGown(0);
    chibi.root.visible = true;
    chibi.root.scale.setScalar(STAFF_SCALE);
    this.scene.add(chibi.root);
    return chibi;
  }

  /** Construye la reserva de personajes de uno en uno, para que el primer relevo no dé un tirón. */
  private warmUp(): void {
    if (this.warm >= WARM_ROLES.length * STAFF_VARIANTS || ++this.warmWait < 12) return;
    this.warmWait = 0;
    const role = WARM_ROLES[this.warm % WARM_ROLES.length]!;
    const variant = Math.floor(this.warm++ / WARM_ROLES.length);
    if (!this.parked.has(`${role}:${variant}`)) this.park(this.addChibi(role, variant));
  }

  /** Retira un personaje de la planta y lo guarda: construirlo de nuevo en cada relevo daba tirones. */
  /**
   * Mientras limpia, la limpiadora tiene su carro detrás; en la desinfección con luz ultravioleta, el
   * equipo queda a los pies de la cama.
   */
  private updateKit(id: string, s: StaffModel): void {
    const job = s.agent.cleaningJob;
    let kit = this.cleaningKit.get(id);
    if (!job) {
      if (kit) kit.cart.visible = kit.uv.visible = false;
      return;
    }
    if (!kit) {
      kit = { cart: P.cleaningCart(), uv: P.uvTower() };
      bake(kit.cart);
      bake(kit.uv);
      kit.cart.add(blob(0.65, 0.45));
      kit.uv.add(blob(0.4, 0.4));
      this.scene.add(kit.cart, kit.uv);
      this.cleaningKit.set(id, kit);
    }
    const root = s.chibi.root;
    const yaw = root.rotation.y;
    kit.cart.visible = root.visible;
    kit.cart.position.set(root.position.x - Math.sin(yaw) * 0.5, 0, root.position.z - Math.cos(yaw) * 0.5);
    kit.cart.rotation.y = yaw + Math.PI / 2;
    const bed = job.kind === 'uv' ? this.beds.get(job.bedId) : undefined;
    kit.uv.visible = !!bed;
    if (bed) {
      const foot = bed.model.frame.localToWorld(new THREE.Vector3(0, 0, 0.85));
      kit.uv.position.set(foot.x, 0, foot.z);
    }
  }

  private dropKit(id: string): void {
    const kit = this.cleaningKit.get(id);
    if (!kit) return;
    this.scene.remove(kit.cart, kit.uv);
    this.cleaningKit.delete(id);
  }

  private park(chibi: Chibi): void {
    this.scene.remove(chibi.root);
    const key = this.poolKey.get(chibi)!;
    const list = this.parked.get(key);
    if (list) list.push(chibi);
    else this.parked.set(key, [chibi]);
  }

  private createBed(b: BedLayout): void {
    const model = buildBed(b, this.map, this.screens[0]!);
    this.scene.add(model.root);
    const rings = new Map<BedVisualState, THREE.Group>();
    for (const [state, grad] of Object.entries(STATE_GRAD) as [BedVisualState, Grad][]) {
      const r = frameRing(1.19, 1.52, 0.06, grad);
      r.position.set(b.x + 0.5, 0.02, b.y + 0.5);
      r.visible = false;
      this.scene.add(r);
      rings.set(state, r);
    }
    const rect = heatRect(b, this.map);
    const heat = new THREE.Mesh(new THREE.PlaneGeometry(rect.w, rect.h), plateMaterial('#ffffff', false, 0));
    heat.rotation.x = -Math.PI / 2;
    heat.position.set(rect.x + rect.w / 2, 0.015, rect.y + rect.h / 2);
    heat.visible = false;
    heat.renderOrder = 1;
    this.scene.add(heat);
    const letter = floorLetter(b.id.replace(/^\D*0*/, ''));
    letter.position.set(b.x + 0.5, 0.019, b.y + 0.5 + (b.headDown ? -1 : 1) * 1.13);
    letter.scale.setScalar(0.68);
    letter.renderOrder = 2;
    this.scene.add(letter);
    const badge = iconSprite('unknown', 0.4);
    badge.position.set(b.x + 0.5, 1.05, b.y + 0.5);
    const pending = iconSprite('pending', 0.3);
    pending.position.set(b.x + 0.5 - 0.33, 0.98, b.y + 0.5);
    badge.layers.set(1);
    pending.layers.set(1);
    this.scene.add(badge, pending);
    const blanket = model.patient.getObjectByName('blanket')!;
    this.beds.set(b.id, { model, rings, heat, badge, pending, letter, blanket, occupied: false });
  }

  /** Mesa quirúrgica de cada quirófano: con el paciente tumbado mientras se opera. */
  private createOperatingRooms(): void {
    for (const room of this.map.rooms) {
      if (room.kind !== 'operating') continue;
      const table = buildGurney(0);
      table.position.set(room.rect.x + 2.5, 0.08, room.rect.y + 1.55);
      table.rotation.y = Math.PI / 2;
      table.scale.setScalar(1.25);
      const patient = table.children.find((c) => c.type === 'Group')!;
      patient.visible = false;
      this.scene.add(table);
      this.orTables.set(room.id, { patient, look: 0 });
    }
  }

  // ── Bucle ─────────────────────────────────────────────────────────────────

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    // Detrás del informe final la planta no se ve: no se dibuja.
    if (screen.value === 'debrief') {
      this.lastFrame = now;
      return;
    }
    const raw = now - this.lastFrame;
    const delta = THREE.MathUtils.clamp(raw / 1000, 0, 0.1);
    this.lastFrame = now;
    this.watchPace(raw);
    // En las zonas comunes solo corren la hora y la cámara: no hay camas ni personal simulado.
    const shown = floorView.value ?? view.value;
    const v = this.area === null || !shown ? shown : { ...shown, beds: [], staff: [] };
    const mission = view.value;
    let focus: number | null = null;
    if (v) {
      if (v.tick !== this.lastTick) {
        this.onNewHour(v);
        this.lastTick = v.tick;
      }
      const { paused, speed } = clockState.value;
      const dt = paused ? 0 : delta * (VISUAL_SPEED[speed] ?? 1);
      this.time0 += dt;
      // Quien presenta un aviso viene a la planta de la misión; en las demás plantas no aparece nadie.
      const dialog = this.isMission && mission ? this.openDialog(mission) : null;
      this.updateGuest(dialog, now / 1000, delta);
      this.updateCamera(dialog, delta);
      this.updateStaff(v, dt, delta);
      this.updateScenes(v, dialog, delta, now / 1000);
      this.crowd?.update(dt, this.time0, this.reduceMotion);
      this.updateTransports(dt, delta);
      this.updateEffects(delta);
      this.updateClues(v, now / 1000);
      this.updateOverlays(v, now);
      this.updateParticles(delta);
      this.updateWorld(v, delta);
      this.screenTimer -= dt;
      if (this.screenTimer <= 0) {
        for (const sc of this.screens) sc.draw(this.reduceMotion ? 0 : this.time0);
        this.screenTimer = this.reduceMotion ? Infinity : 1 / (this.level === 2 ? 18 : 10);
      }
      const at = this.filming ? this.cuePoint() : null;
      if (this.tracking) focus = this.rig.distance;
      if (at) focus = project(at, this.rig.shot, this.rig.view.H).depth;
    }
    this.warmUp();
    // Las sombras se recalculan un fotograma de cada dos: no se nota y ahorra mucho dibujo.
    this.oddFrame = !this.oddFrame;
    if (this.oddFrame) this.renderer.shadowMap.needsUpdate = true;
    this.post.render(
      this.scene,
      this.rig.camera,
      this.lighting.background,
      focus,
      delta,
      !this.reduceMotion && this.level === 2,
    );
  };

  /** Luz del día, ambiente, muros y orientación de lo que mira a la cámara. */
  private updateWorld(v: SimView, dt: number): void {
    const { speed } = clockState.value;
    const { az } = this.rig.shot;
    // La visita guiada (reloj parado a medianoche) y el sótano se ven con luz fija.
    const light =
      dayNight.value && rookie.value === null && !(this.area !== null && this.area < 0)
        ? daylight(v.hour + getSession().clock.fraction, speed)
        : NOON;
    const pathogen = missionPathogen();
    // Solo cuentan los positivos conocidos: el ambiente no delata lo que el jugador no ha detectado.
    let known = 0;
    for (const b of v.beds) {
      const k = b.patient?.known[pathogen];
      if (k === 'colonized' || k === 'infected') known++;
    }
    this.lighting.update(
      dt,
      { light, mood: Math.min(1, known / COLD_AT), noir: detective.value },
      this.rig.camera,
      this.rig.distance,
      this.reduceMotion,
    );
    this.lighting.tint(this.ground.material.color);
    // El halo de las pantallas es un adorno: con calidad baja no se dibuja.
    if (this.level === 0) SCREEN_GLOW_MAT.visible = false;
    const k = this.reduceMotion ? 1 : 1 - Math.exp(-dt * 8);
    for (const w of this.walls) {
      const goal = wallGoal(w, az);
      if (w.h !== goal) setWallHeight(w, Math.abs(goal - w.h) < 0.004 ? goal : w.h + (goal - w.h) * k);
    }
    for (const b of this.beds.values()) {
      const back = b.model.back;
      const goal = (back.userData.goal as number | undefined) ?? 0;
      if (back.rotation.x !== goal)
        back.rotation.x =
          Math.abs(goal - back.rotation.x) < 0.002 ? goal : back.rotation.x + (goal - back.rotation.x) * k;
      b.model.monitor.rotation.y = az + 0.12;
      if (b.model.sign) b.model.sign.rotation.y = az;
      b.letter.rotation.y = az;
      if (!this.reduceMotion)
        b.blanket.scale.y = 1 + 0.045 * (0.5 + 0.5 * Math.sin(this.time0 * 1.7 + b.model.layout.x));
    }
  }

  // ── Calidad ───────────────────────────────────────────────────────────────

  /** En automático, si el equipo no llega a unos 25 fotogramas por segundo se baja un nivel. */
  private watchPace(ms: number): void {
    const chosen = graphics.value;
    if (chosen === 'auto' && !document.hidden && ms > 0) {
      this.pace.sum += Math.min(ms, 150);
      if (++this.pace.n >= 40) {
        if (this.pace.sum / this.pace.n > 40 && this.autoLevel > 0) {
          this.autoLevel = this.autoLevel === 2 ? 1 : 0;
          autoLevel.value = this.autoLevel;
        }
        this.pace = { sum: 0, n: 0 };
      }
    }
    const level = chosen === 'auto' ? this.autoLevel : LEVEL[chosen];
    if (level !== this.level) {
      this.level = level;
      const { shadow } = QUALITY[level];
      this.lighting.setShadows(shadow > 0, shadow || 1024);
      this.resize();
    }
  }

  private resize(): void {
    const { W, H } = this.size();
    const el = this.renderer.domElement;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.level].ratio));
    this.renderer.setSize(W, H, false);
    el.style.width = `${W}px`;
    el.style.height = `${H}px`;
    this.rig.resize(W, H);
  }

  private onNewHour(v: SimView): void {
    // Relevo de turno en el sitio: quien sale se encoge y desaparece, y quien entra aparece donde
    // estaba alguien de su mismo rol (un turno dura pocos segundos reales).
    const onDuty = new Set(v.staff.map((s) => s.id));
    const handover: Partial<Record<string, { x: number; y: number }[]>> = {};
    for (const [id, s] of this.staff)
      if (!onDuty.has(id)) {
        (handover[s.agent.role] ??= []).push(s.agent.tile);
        this.staff.delete(id);
        this.dropKit(id);
        this.scene.remove(s.missed);
        this.leaving.push({ chibi: s.chibi, t: 0 });
      }
    v.staff.forEach((s, i) => {
      if (this.staff.has(s.id)) return;
      const spot = this.layout.idleSpots[i % this.layout.idleSpots.length]!;
      const variant = hashId(s.id) % STAFF_VARIANTS;
      const start = handover[s.role]?.shift() ?? spot;
      const agent = new StaffAgent(s.id, s.role, variant, start, spot);
      const chibi = this.addChibi(s.role, variant);
      const missed = iconSprite('missed', 0.3);
      missed.layers.set(1);
      missed.visible = false;
      this.scene.add(missed);
      this.staff.set(s.id, { agent, chibi, missed, rubSeen: 0, push: { x: 0, z: 0 }, sep: { x: 0, z: 0 } });
    });
    for (const [id, visits] of visitsFromEvents(v.events, v.beds, v.staff))
      this.staff.get(id)?.agent.enqueue(visits);
    if (this.occupied) for (const t of transfers(this.occupied, v)) this.startTransport(t);
    this.occupied = occupancy(v);
    for (const e of v.events)
      if (e.type === 'cleaning' && !this.reduceMotion) {
        const b = this.layout.bedById.get(e.bedId);
        if (b && e.kind === 'uv') this.ultraviolet(b);
        else if (b && e.kind !== 'routine') this.sparkle(b.x + 0.5, 0.6, b.y + 0.5, 9, 0.9);
      }
    this.refreshBeds(v);
    this.refreshOperatingRooms(v);
  }

  // ── Escenas ───────────────────────────────────────────────────────────────

  private updateScenes(v: SimView, dialog: Dialog | null, dt: number, time: number): void {
    if (!this.scenes) return;
    const cues = this.sceneBefore ? sceneCues(this.sceneBefore, v) : null;
    this.sceneBefore = sceneState(v);
    if (cues?.huddle) {
      // Todo el equipo de turno, en corro alrededor del control.
      const spots = this.layout.idleSpots;
      let i = 0;
      for (const s of this.staff.values()) s.agent.gather(spots[i++ % spots.length]!, 6, this.ctx);
    }
    this.scenes.update(v, cues, dialog?.eventId === 'journalist', dt, time);
  }

  // ── Traslados en camilla ──────────────────────────────────────────────────

  private startTransport(t: Transfer): void {
    if (this.reduceMotion || this.transports.length >= 3) return;
    const spot = (id: BedId | null) => (id ? this.layout.bedById.get(id)?.side : this.layout.entrance);
    const [from, to] = [spot(t.from), spot(t.to)];
    const path = from && to ? this.ctx.paths.get(from, to) : null;
    if (!path || path.length < 2) return;
    const porter = this.addChibi('aux', hashId(t.patientId) % STAFF_VARIANTS);
    const look = hashId(t.patientId) % PATIENT_LOOKS;
    let g = this.gurneys.find((x) => x.look === look && !x.busy);
    if (!g) this.gurneys.push((g = { look, group: buildGurney(look), busy: false }));
    g.busy = true;
    const tr = new Transport(path, porter, g.group, t.to);
    this.scene.add(tr.gurney);
    this.transports.push(tr);
  }

  private updateTransports(dt: number, realDt: number): void {
    for (let i = this.transports.length - 1; i >= 0; i--) {
      const t = this.transports[i]!;
      t.update(dt, realDt, this.time0);
      if (!t.done) continue;
      this.scene.remove(t.gurney);
      for (const g of this.gurneys) if (g.group === t.gurney) g.busy = false;
      this.leaving.push({ chibi: t.porter, t: 0 });
      this.transports.splice(i, 1);
    }
    // El paciente no está en la cama hasta que llega su camilla (su ficha y su símbolo, sí).
    // Al abrir la ficha se da por llegado: no se examina una cama vacía.
    const open = selectedBed.value;
    for (const t of this.transports) t.gurney.visible = t.bedId === null || t.bedId !== open;
    for (const [id, b] of this.beds) {
      b.model.patient.visible = b.occupied && (id === open || !this.transports.some((t) => t.bedId === id));
      for (const look of b.model.looks)
        if (look.userData.head) look.userData.head.visible = look.visible && b.model.patient.visible;
    }
  }

  private refreshOperatingRooms(v: SimView): void {
    for (const or of v.operatingRooms) {
      const table = this.orTables.get(or.roomId);
      if (!table) continue;
      table.patient.visible = or.patientId !== null;
      if (or.patientId) {
        const look = hashId(or.patientId) % PATIENT_LOOKS;
        if (look !== table.look) {
          table.look = look;
          table.patient.children.slice(0, PATIENT_LOOKS).forEach((g, i) => (g.visible = i === look));
        }
      }
    }
  }

  private refreshBeds(v: SimView): void {
    const pathogen = missionPathogen();
    for (const bv of v.beds) {
      const b = this.beds.get(bv.id);
      if (!b) continue;
      const vis = bedVisual(bv, pathogen);
      const m = b.model;
      const p = bv.patient;
      // En quirófano, la cama queda sin su paciente (está en la mesa quirúrgica).
      const away = p?.surgery?.status === 'inOr';
      b.occupied = p !== null && !away;
      if (p) showLook(m.looks, hashId(p.id) % PATIENT_LOOKS);
      // Un fallecido sigue en la cama, tapado, hasta que el personal se lo lleva.
      const mourning = !p && bv.deceased;
      m.shroud.visible = mourning;
      m.monitor.visible = (p !== null && !away) || mourning;
      m.iv.visible = p !== null && !away;
      // Un monitor rojo y rápido es visible en planta: también cuando el paciente empeora (sin decir por qué).
      const level = mourning ? 4 : !p ? 0 : vis.state === 'infected' || p.deteriorating ? 3 : p.severity - 1;
      const scr = m.monitor.getObjectByName('screen') as THREE.Mesh | undefined;
      if (scr) scr.material = this.screens[level]!.material;
      m.vent.visible = (p?.devices.mv ?? false) && !away;
      // Bundles: dispositivos conocidos y lo que ha decidido el jugador (nunca el riesgo real).
      const bundle = bundleVisual(p && !away ? p.devices : null, v.levers.bundles);
      m.back.userData.goal = bundle.headOfBed === 'raised' ? HEAD_OF_BED : 0;
      if (this.reduceMotion) m.back.rotation.x = m.back.userData.goal as number;
      m.circuit.raised.visible = bundle.headOfBed === 'raised';
      m.circuit.flat.visible = !m.circuit.raised.visible;
      m.urineBag.hung.visible = bundle.urineBag === 'hung';
      m.urineBag.floor.visible = bundle.urineBag === 'floor';
      m.dressing.clean.visible = bundle.cvcDressing === 'clean';
      m.dressing.worn.visible = bundle.cvcDressing === 'worn';
      m.cart.visible = p?.precautions.contact ?? false;
      if (m.sign) m.sign.visible = p?.precautions.isolation ?? false;
      m.frame.scale.y = bv.open ? 1.15 : 1.06;
      m.frame.visible = bv.open || p !== null || mourning;
      for (const [state, r] of b.rings) r.visible = state === vis.state;
      const icon: IconKind | null = vis.state === 'empty' ? null : vis.state;
      b.badge.visible = icon !== null;
      if (icon) b.badge.material = iconMaterial(icon);
      b.pending.visible = vis.pending;
      const color = HEAT_COLOR[vis.state];
      b.heat.userData.color = color ?? null;
      if (color)
        b.heat.material = plateMaterial(color, vis.state === 'unknown', vis.state === 'unknown' ? 0.85 : 0.6);
    }
  }

  private updateStaff(v: SimView, dt: number, realDt: number): void {
    const still = this.reduceMotion;
    for (const [id, s] of this.staff) {
      const a = s.agent;
      a.update(dt, this.ctx);
      if (a.gone) {
        this.scene.remove(s.missed);
        this.park(s.chibi);
        this.staff.delete(id);
        this.dropKit(id);
        continue;
      }
      s.chibi.root.position.set(a.x + 0.5, 0, a.y + 0.5);
      // Durante un aviso nadie se cruza entre la cámara y quien habla.
      s.chibi.root.visible = !this.blocksStage(a.x + 0.5, a.y + 0.5);
      s.chibi.setGown(a.gownAmount);
      let pose: ChibiPose = a.pose;
      let yaw = yawFor(a.facing, a.flip);
      if (a.gathered && pose === 'stand') {
        // En la reunión de la campaña todos miran al control.
        pose = 'rub';
        yaw = Math.atan2(this.deskX(a.x + 0.5) - a.x - 0.5, this.desk.z - a.y - 0.5);
      } else if (a.idle && pose === 'stand') {
        // En el control: quien puede escribe la historia; con la moral por los suelos, se apaga.
        pose = v.meters.morale < (a.variant % 2 ? TIRED_AT : TIRED_AT / 2) ? 'tired' : 'write';
        yaw = Math.atan2(this.deskX(a.x + 0.5) - a.x - 0.5, this.desk.z - a.y - 0.5);
      }
      s.chibi.update(pose, this.time0, yaw, dt > 0 ? realDt : 0, still || dt === 0, a.phaseProgress);
      if (a.rubCount !== s.rubSeen) {
        s.rubSeen = a.rubCount;
        if (!still) this.sparkle(a.x + 0.5, 0.55, a.y + 0.5);
      }
      this.updateKit(id, s);
      // Higiene omitida: solo visible con auditoría activa (observación directa del cumplimiento).
      s.missed.visible = a.missedHygiene && v.levers.audit.active;
      s.missed.position.set(a.x + 0.5, 1.2, a.y + 0.5);
    }
    this.separateStaff(realDt);
    this.shrinkLeaving(realDt);
  }

  /**
   * Dos personas en la misma casilla se pisaban: se apartan un poco (solo en la vista; el motor no se
   * entera), con un desplazamiento suave para que no den saltos.
   */
  private separateStaff(realDt: number): void {
    const list = [...this.staff.values()];
    for (const s of list) s.push = { x: 0, z: 0 };
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        const dx = a.agent.x - b.agent.x;
        const dz = a.agent.y - b.agent.y;
        const d = Math.hypot(dx, dz);
        if (d >= STAFF_GAP) continue;
        // Si coinciden del todo, cada pareja se separa en un ángulo fijo (no aleatorio).
        const ang = (i * 7 + j * 3) * 0.9;
        const [ux, uz] = d < 1e-3 ? [Math.cos(ang), Math.sin(ang)] : [dx / d, dz / d];
        const k = (STAFF_GAP - d) / 2;
        a.push.x += ux * k;
        a.push.z += uz * k;
        b.push.x -= ux * k;
        b.push.z -= uz * k;
      }
    const f = Math.min(1, realDt * 6);
    for (const s of list) {
      s.sep.x += (s.push.x - s.sep.x) * f;
      s.sep.z += (s.push.z - s.sep.z) * f;
      s.chibi.root.position.x += s.sep.x;
      s.chibi.root.position.z += s.sep.z;
    }
  }

  private blocksStage(x: number, z: number): boolean {
    if (!this.filming || !this.cue.startsWith('event:')) return false;
    const { az } = this.rig.destination;
    const [dx, dz] = [x - this.stage.x, z - this.stage.z];
    const front = dx * Math.sin(az) + dz * Math.cos(az);
    const side = dx * Math.cos(az) - dz * Math.sin(az);
    return front > -1.2 && front < 8 && Math.abs(side) < 1.9;
  }

  /** Punto del mostrador más cercano, para mirarlo de frente. */
  private deskX(x: number): number {
    const xs = this.map.nurseStation.map((p) => p.x + 0.5);
    return THREE.MathUtils.clamp(x, Math.min(...xs), Math.max(...xs));
  }

  private shrinkLeaving(realDt: number): void {
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const l = this.leaving[i]!;
      l.t += realDt;
      const k = Math.max(0, 1 - l.t / 0.4);
      l.chibi.root.scale.setScalar(k * STAFF_SCALE);
      if (k <= 0) {
        this.park(l.chibi);
        this.leaving.splice(i, 1);
      }
    }
  }

  private updateOverlays(v: SimView, now: number): void {
    const showHeat = heatLayer.value;
    for (const b of this.beds.values()) b.heat.visible = showHeat && b.heat.userData.color !== null;
    const sel = selectedBed.value ? this.layout.bedById.get(selectedBed.value) : undefined;
    this.selection.visible = sel !== undefined && v.beds.some((b) => b.id === sel.id);
    if (sel) {
      const pulse = this.reduceMotion ? 1 : 1 + 0.035 * Math.sin(now / 160);
      this.selection.position.set(sel.x + 0.5, 0.03, sel.y + 0.5);
      this.selection.scale.set(pulse, 1, pulse);
    }
    // Los iconos flotan un poco (salvo con movimiento reducido).
    // Tamaño mínimo en pantalla: con la planta entera a la vista siguen leyéndose.
    const bob = this.reduceMotion ? 0 : Math.sin(now / 420) * 0.03;
    const f = focal(this.rig.view.H);
    const cam = this.rig.camera.position;
    for (const b of this.beds.values()) {
      const { x, y } = b.model.layout;
      const dist = Math.hypot(cam.x - x - 0.5, cam.y - 1, cam.z - y - 0.5);
      const big = THREE.MathUtils.clamp((27 * dist) / f, 0.3, 1.25);
      b.badge.position
        .set(x + 0.5, 0.93 + big / 2 + bob, y + 0.5)
        .addScaledVector(this.rig.right, Math.max(0.62, big * 0.87));
      b.badge.scale.setScalar(big);
      // «Pendiente» va pegado a la izquierda del estado, sea cual sea la orientación de la cámara.
      b.pending.position.copy(b.badge.position).addScaledVector(this.rig.right, -big * 0.82);
      b.pending.scale.setScalar(big * 0.78);
    }
    for (const s of this.staff.values())
      s.missed.scale.setScalar(THREE.MathUtils.clamp((21 * cam.distanceTo(s.missed.position)) / f, 0.24, 1));
  }

  // ── Visión de investigador ────────────────────────────────────────────────

  private updateClues(v: SimView, now: number): void {
    if (!detective.value) {
      this.clues.update(null, 0, true);
      this.cluesKey = '';
      return;
    }
    const key = `${v.tick}|${selectedBed.value}`;
    if (key !== this.cluesKey) {
      this.cluesKey = key;
      const { log, sim } = getSession();
      this.found = log.findings(v, sim.scenario.pathogens[0]!.id, selectedBed.value);
    }
    this.clues.update(this.found, now, this.reduceMotion);
  }

  // ── Personajes de los avisos ──────────────────────────────────────────────

  /** Aviso abierto que aún no se ha contestado. */
  private openDialog(v: SimView): Dialog | null {
    // Solo el aviso que está en pantalla: los dejados para luego no traen a nadie a hablar.
    return v.ending ? null : (nextDialog(v) ?? null);
  }

  /** Quien presenta el aviso aparece junto al control y habla a cámara. */
  private updateGuest(dialog: Dialog | null, now: number, dt: number): void {
    const g = this.guest;
    if (g && g.dialogId !== dialog?.id) g.leaving = true;
    const speaker = dialog && EVENT_SPEAKERS[dialog.eventId];
    const look = speaker ? PORTRAIT_LOOKS[speaker] : undefined;
    if (!g && dialog && look) {
      const chibi = new Chibi('doctor', 1, { pants: G.slate, shoes: G.ink, ...look });
      chibi.root.position.set(this.stage.x, 0, this.stage.z);
      chibi.root.add(blob(0.62, 0.56));
      this.scene.add(chibi.root);
      this.guest = { chibi, dialogId: dialog.id, scale: this.reduceMotion ? 1 : 0.01, leaving: false };
    }
    const guest = this.guest;
    if (!guest) return;
    const k = this.reduceMotion ? 1 : 1 - Math.exp(-dt * 9);
    guest.scale += ((guest.leaving ? 0 : 1) - guest.scale) * k;
    if (guest.leaving && guest.scale < 0.03) {
      this.scene.remove(guest.chibi.root);
      disposeTree(guest.chibi.root);
      this.guest = null;
      return;
    }
    guest.chibi.root.scale.setScalar(guest.scale * STAFF_SCALE * 1.1);
    guest.chibi.update('talk', now, this.rig.destination.az + 0.22, dt, this.reduceMotion);
  }

  // ── Efectos ───────────────────────────────────────────────────────────────

  /** Desinfección ultravioleta: una torre violeta que sube y baja despacio de intensidad (sin destellos). */
  private ultraviolet(b: BedLayout): void {
    const rect = heatRect(b, this.map);
    const group = new THREE.Group();
    group.position.set(rect.x + rect.w / 2, 0, rect.y + rect.h / 2);
    const mat = () =>
      new THREE.MeshBasicMaterial({
        color: '#9a6bff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(rect.w, rect.h), mat());
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.02;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 12), mat());
    tower.position.y = 0.55;
    group.add(floor, tower);
    this.scene.add(group);
    this.effects.push({
      object: group,
      age: 0,
      life: 3.2,
      update(k) {
        const on = Math.sin(Math.PI * k);
        floor.material.opacity = 0.55 * on;
        tower.material.opacity = on;
      },
    });
  }

  private updateEffects(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i]!;
      e.age += dt;
      if (e.age >= e.life) {
        this.scene.remove(e.object);
        disposeTree(e.object);
        this.effects.splice(i, 1);
      } else e.update(e.age / e.life);
    }
  }

  // ── Partículas de higiene de manos ────────────────────────────────────────

  private sparkle(x: number, y: number, z: number, count = 4, spread = 0.36): void {
    const { right } = this.rig;
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(sparkleMaterial().clone());
      const off = (i / Math.max(1, count - 1) - 0.5) * spread;
      s.position.set(x + right.x * off, y, z + right.z * off);
      s.scale.setScalar(i % 2 ? 0.12 : 0.16);
      s.renderOrder = 11;
      this.scene.add(s);
      this.particles.push({ sprite: s, vy: 0.5 + (i % 4) * 0.12, life: 0.7, age: -i * 0.06 });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += dt;
      if (p.age < 0) continue;
      p.sprite.position.y += p.vy * dt;
      const k = 1 - p.age / p.life;
      p.sprite.material.opacity = Math.max(0, k);
      if (k <= 0) {
        this.scene.remove(p.sprite);
        p.sprite.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  // ── Cámara ────────────────────────────────────────────────────────────────

  private size(): { W: number; H: number } {
    return { W: Math.max(1, this.parent.clientWidth), H: Math.max(1, this.parent.clientHeight) };
  }

  /** Hueco de la pantalla que deja libre la interfaz (la hoja inferior solo cuenta si se pide). */
  private freeArea(withSheet = false): { left: number; top: number; w: number; h: number; side: boolean } {
    const { W, H } = this.size();
    const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
    const panel = document.querySelector('.sidepanel')?.getBoundingClientRect();
    const side = panel !== undefined && panel.left > W / 2;
    const tabs = withSheet ? panel : document.querySelector('.tabbar')?.getBoundingClientRect();
    const right = side ? panel.left : W;
    const bottom = !side && tabs ? Math.max(tabs.top, top + 60) : H;
    // El cuaderno del investigador ocupa la izquierda en escritorio y la parte de arriba en móvil.
    const clues = document.querySelector('.clues')?.getBoundingClientRect();
    const left = clues && side ? clues.right : 0;
    const y = clues && !side ? Math.min(clues.bottom, bottom - 120) : top;
    return { left, top: y, w: Math.max(right - left, W * 0.4), h: Math.max(bottom - y, 60), side };
  }

  /** Encuadra la planta entera en el hueco libre, con la orientación que más la aprovecha. */
  private tracking: StaffModel | null = null;
  private trackIndex = 0;
  private trackAngle = 0;
  private opening = true;
  private fit(animate = false): void {
    this.tracking = null;
    this.resize();
    this.before = null;
    this.filming = false;
    this.cue = '';
    let shot = this.overview();
    this.rig.minZoom = shot.zoom * 0.6;
    if (animate) this.opening = false;
    // La primera toma prioriza las camas. Centrar recupera el perímetro completo.
    if (this.opening && (this.layout.beds.length || this.area !== null) && !detective.value) {
      const area = this.freeArea();
      const vertical = area.h > area.w && this.parent.clientWidth < 768;
      const length = vertical ? area.h : area.w;
      const depth = vertical ? area.w : area.h;
      const zoom = Math.max(shot.zoom, depth / (this.map.height + 1), length / this.map.width);
      const x = Math.min(this.map.width / 2, length / (2 * zoom) - 0.3);
      shot = this.rig.frame(
        { x, y: 0.4, z: this.map.height / 2 + (vertical ? 0 : 0.5) },
        area,
        zoom,
        shot.az,
        shot.el,
      );
    }
    if (animate) this.rig.moveTo(shot, PACE.quick);
    else this.rig.jump(shot);
  }

  private overview(turn?: { az: number; el: number }): Shot {
    const area = this.freeArea();
    // La vista vertical es para el móvil: en escritorio el cuaderno estrecha el hueco, pero no gira la planta.
    const portrait = area.h > area.w && this.parent.clientWidth < 768;
    const { az, el } = portrait ? PORTRAIT : LANDSCAPE;
    this.general = true;
    const pad = portrait ? 6 : 22;
    if (turn) return this.rig.overview(area, turn.az, turn.el, pad);
    return this.rig.overview(area, az, detective.value ? DETECTIVE_EL : el, pad);
  }

  /** Lo que la cámara está enfocando por su cuenta. */
  private cuePoint(): Vec3 | null {
    if (this.cue.startsWith('event:')) return { x: this.stage.x, y: 0.55, z: this.stage.z };
    const b = this.cue.startsWith('bed:') ? this.layout.bedById.get(this.cue.slice(4)) : undefined;
    return b ? { x: b.x + 0.5, y: 0.45, z: b.y + 0.5 } : null;
  }

  /** Órdenes de la interfaz, guion de la cámara y avance suave hacia el destino. */
  private updateCamera(dialog: Dialog | null, dt: number): void {
    const { cmd, n } = cameraCommand.value;
    if (n !== this.lastCommand) {
      this.lastCommand = n;
      this.command(cmd);
    }
    if (detective.value !== this.lastDetective) {
      this.lastDetective = detective.value;
      this.takeOver();
      // El cuaderno tarda un par de fotogramas en colocarse: se mide después.
      this.detectiveWait = 3;
    }
    if (this.detectiveWait > 0 && --this.detectiveWait === 0) this.rig.moveTo(this.overview(), PACE.cinema);
    const film = cinematic.value && !detective.value;
    const cue = film && dialog ? `event:${dialog.id}` : selectedBed.value ? `bed:${selectedBed.value}` : '';
    if (cue !== this.cue) {
      this.tracking = null;
      this.cue = cue;
      // La ficha o el aviso tardan un par de fotogramas en colocarse: se miden después.
      this.cueWait = cue ? 3 : 0;
      if (!cue) {
        if (this.before) this.rig.moveTo(this.before, film ? PACE.cinema : PACE.quick);
        this.before = null;
        this.filming = false;
      }
    }
    if (this.cueWait > 0 && --this.cueWait === 0) this.playCue(film);
    if (this.tracking) {
      const actor = this.tracking.chibi.root;
      if (!actor.visible || !actor.parent || !Array.from(this.staff.values()).includes(this.tracking)) {
        this.fit(true);
      } else {
        const p = { x: actor.position.x, y: 0.56, z: actor.position.z };
        const a = this.freeArea(true);
        const aim = this.rig.frame(p, a, Math.min(a.h / 1.26, a.w / 1.53), this.trackAngle, rad(18));
        this.rig.moveTo(aim, PACE.cinema);
      }
    }
    this.lighting.focusOn(this.tracking?.chibi.root.position ?? (this.filming ? this.cuePoint() : null));
    this.rig.step(dt, this.reduceMotion);
  }

  private command(cmd: typeof cameraCommand.value.cmd): void {
    if (cmd === 'facade') {
      const drop = groundDrop(levelOf(hospitalView.value, this.unitId));
      if (this.area !== null || !drop) return;
      this.takeOver();
      this.cueWait = 0;
      const area = this.freeArea();
      const p = { x: this.map.width / 2, y: -drop * 0.52, z: this.map.height };
      const zoom = Math.min(area.w / Math.min(21, Math.max(12, (area.w / area.h) * 16)), area.h / (drop + 6));
      this.rig.moveTo(this.rig.frame(p, area, zoom, rad(3), rad(6)), PACE.cinema);
      return;
    }
    if (cmd === 'staff') {
      const people = Array.from(this.staff.values()).filter((s) => s.chibi.root.visible);
      if (!people.length) return;
      this.takeOver();
      this.cueWait = 0;
      this.tracking = people[this.trackIndex++ % people.length]!;
      this.trackAngle = this.tracking.chibi.root.rotation.y + 0.37;
      return;
    }
    if (cmd === 'center') {
      // Se queda en la vista general aunque haya una cama elegida.
      const { cue } = this;
      this.fit(true);
      this.cue = cue;
      return;
    }
    const area = this.freeArea(true);
    const [x, y] = [area.left + area.w / 2, area.top + area.h / 2];
    const from = this.rig.destination;
    const p = this.rig.groundAt(x, y, from);
    if (!p) return;
    const zoom = this.rig.zoomAt(p, from) * (cmd === 'in' ? 1.45 : cmd === 'out' ? 1 / 1.45 : 1);
    const az = from.az + (cmd === 'left' ? -1 : cmd === 'right' ? 1 : 0) * rad(45);
    const el = from.el + (cmd === 'higher' ? 1 : cmd === 'lower' ? -1 : 0) * rad(12);
    const whole = this.general && cmd !== 'in' && cmd !== 'out';
    this.takeOver();
    if (whole)
      this.rig.moveTo(this.overview({ az, el: THREE.MathUtils.clamp(el, EL_MIN, EL_MAX) }), PACE.quick);
    else this.rig.moveTo(this.rig.hold(p, x, y, zoom, az, el), PACE.quick);
  }

  private playCue(film: boolean): void {
    const p = this.cuePoint();
    if (!p) return;
    if (this.cue.startsWith('event:')) {
      const area = this.besideDialog();
      const az = nearestAzimuth(this.rig.shot.az, rad(26), rad(44));
      // El aviso se encuadra como un plano de escena: algo más cercano y bajo que la vista táctica,
      // dejando aire junto al diálogo y una transición más pausada.
      const zoom = Math.min(area.h / (area.side ? 1.76 : 1.32), area.w / 1.68);
      this.film(this.rig.frame(p, area, zoom, az, rad(24)));
      return;
    }
    const b = this.layout.bedById.get(this.cue.slice(4))!;
    const area = this.freeArea(true);
    if (film) {
      // Desde los pies de la cama, sin girar más de lo necesario.
      const az = nearestAzimuth(this.rig.shot.az, b.headDown ? Math.PI : 0, rad(58));
      const zoom = Math.min(area.h / 1.94, area.w / 2.38);
      this.film(this.rig.frame(p, area, zoom, az, rad(32)));
      return;
    }
    // Sin cámara de cine (o investigando) solo se mueve si la interfaz tapa la cama o se ve muy pequeña.
    const { W, H } = this.size();
    const { shot } = this.rig;
    const at = project(p, shot, H);
    const [x, y] = [W / 2 + at.x, H / 2 - at.y];
    const pad = detective.value ? 12 : 50;
    const seen =
      x > area.left + pad &&
      x < area.left + area.w - pad &&
      y > area.top + pad &&
      y < area.top + area.h - (area.side ? pad : 20);
    const now = this.rig.zoomAt(p);
    const zoom = area.side ? now : Math.max(now, FOCUS_ZOOM);
    if (seen && zoom === now) return;
    this.before ??= this.rig.destination;
    this.rig.moveTo(this.rig.frame(p, area, zoom, shot.az, shot.el), PACE.quick);
  }

  private film(shot: Shot): void {
    this.before ??= this.rig.destination;
    this.general = false;
    this.filming = true;
    this.rig.moveTo(shot, PACE.cinema);
  }

  /** Hueco que deja libre la ventana del aviso (a su lado en escritorio, encima en móvil). */
  private besideDialog(): Area & { side: boolean } {
    const { W, H } = this.size();
    const r = document.querySelector('.modal.event')?.getBoundingClientRect();
    if (!r) return this.freeArea();
    const free = this.freeArea();
    const { top } = free;
    if (r.left > W * 0.35) return { left: 0, top, w: r.left, h: H - top, side: true };
    return { left: 0, top, w: free.side ? free.w : W, h: Math.max(90, r.top - top), side: false };
  }

  /** El jugador toma la cámara: se abandona el guion y ya no se vuelve al encuadre anterior. */
  private takeOver(): void {
    this.tracking = null;
    this.rig.stop();
    this.before = null;
    this.general = false;
    this.filming = false;
  }

  private setZoom(factor: number, at: { x: number; y: number }): void {
    this.takeOver();
    const p = this.rig.groundAt(at.x, at.y);
    if (!p) return;
    const { az, el } = this.rig.shot;
    this.rig.jump(this.rig.hold(p, at.x, at.y, this.rig.zoomAt(p) * factor, az, el));
    this.rig.keepInside(this.freeArea());
  }

  /** Empieza un giro alrededor del punto del suelo que hay bajo el píxel. */
  private seize(at: { x: number; y: number }): void {
    this.takeOver();
    const p = this.rig.groundAt(at.x, at.y);
    this.grip = p ? { p, ...at, zoom: this.rig.zoomAt(p), shot: this.rig.shot } : null;
  }

  // ── Entrada ───────────────────────────────────────────────────────────────

  private setupInput(): void {
    const el = this.renderer.domElement;
    const local = (e: PointerEvent | WheelEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const listen = <K extends keyof HTMLElementEventMap>(
      t: HTMLElement | Window,
      type: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions,
    ) => {
      t.addEventListener(type, fn as EventListener, opts);
      this.cleanups.push(() => t.removeEventListener(type, fn as EventListener));
    };

    listen(
      el,
      'wheel',
      (e) => {
        e.preventDefault();
        this.setZoom(Math.pow(1.0012, -THREE.MathUtils.clamp(e.deltaY, -120, 120)), local(e));
      },
      { passive: false },
    );
    listen(el, 'pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size > 1) return;
      // Botón derecho o central, o mayúsculas: girar e inclinar. El izquierdo desplaza.
      const turn = e.button > 0 || e.shiftKey || e.ctrlKey;
      this.drag = { ...p, moved: false, turn };
    });
    listen(el, 'contextmenu', (e) => e.preventDefault());
    listen(el, 'pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') this.hoverAt(local(e));
        return;
      }
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size >= 2) {
        this.twoFingers();
        return;
      }
      const { drag } = this;
      if (!drag) return;
      if (!drag.moved) {
        if (Math.hypot(p.x - drag.x, p.y - drag.y) < 6) return;
        drag.moved = true;
        this.hover.visible = false;
        el.style.cursor = 'grabbing';
        if (drag.turn) {
          const area = this.freeArea(true);
          this.seize({ x: area.left + area.w / 2, y: area.top + area.h / 2 });
        }
      }
      if (drag.turn) {
        const g = this.grip;
        if (!g) return;
        const az = g.shot.az - (p.x - drag.x) * 0.0065;
        const elev = g.shot.el + (p.y - drag.y) * 0.005;
        this.rig.jump(this.rig.hold(g.p, g.x, g.y, g.zoom, az, elev));
        return;
      }
      this.takeOver();
      this.rig.pan(drag, p);
      this.rig.keepInside(this.freeArea());
      drag.x = p.x;
      drag.y = p.y;
    });
    const end = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = this.grip = null;
      el.style.cursor = 'grab';
      if (this.pointers.size === 0) {
        if (this.drag && !this.drag.moved && !this.drag.turn && e.type === 'pointerup')
          this.selectAt(local(e));
        this.drag = null;
      } else {
        // Al levantar un dedo del pellizco se sigue arrastrando con el otro, sin saltos.
        const rest = [...this.pointers.values()][0]!;
        this.drag = { ...rest, moved: true, turn: false };
      }
    };
    listen(el, 'pointerup', end);
    listen(el, 'pointercancel', end);
    listen(el, 'pointerleave', () => (this.hover.visible = false));

    listen(window, 'keydown', (e) => {
      if (shortcutsBlocked(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const clock = getSession().clock;
      if (e.key === ' ') {
        e.preventDefault();
        clock.togglePause();
      } else if (e.key === '1' || e.key === '2' || e.key === '3') clock.setSpeed(SPEEDS[Number(e.key) - 1]!);
      else if (e.key === 'c' || e.key === 'C') heatLayer.value = !heatLayer.value;
      else if (e.key === '+') moveCamera('in');
      else if (e.key === '-') moveCamera('out');
      else if (e.key === '0') moveCamera('center');
      else if (e.key === 'q' || e.key === 'Q') moveCamera('left');
      else if (e.key === 'e' || e.key === 'E') moveCamera('right');
      else if (e.key === 'r' || e.key === 'R') moveCamera('higher');
      else if (e.key === 'f' || e.key === 'F') moveCamera('lower');
      else if (e.key === 'i' || e.key === 'I') detective.value = !detective.value;
      else if (e.key === 'Escape') {
        if (selectedBed.value) selectedBed.value = null;
        else detective.value = false;
      }
    });
  }

  /** Dos dedos: separar amplía, girar rota y subir o bajar ambos inclina. */
  private twoFingers(): void {
    const [a, b] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (this.drag) this.drag.moved = true;
    if (!this.pinch) {
      this.pinch = { dist, angle, mid };
      this.seize(mid);
      return;
    }
    const g = this.grip;
    if (!g) return;
    const dead = (v: number, d: number) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
    const turn = Math.atan2(Math.sin(angle - this.pinch.angle), Math.cos(angle - this.pinch.angle));
    const az = g.shot.az + dead(turn, rad(9));
    const el = g.shot.el + dead(mid.y - this.pinch.mid.y, 22) * 0.004;
    this.rig.jump(this.rig.hold(g.p, mid.x, g.y, g.zoom * (dist / this.pinch.dist), az, el));
    this.rig.keepInside(this.freeArea());
  }

  private readonly ray = new THREE.Raycaster();

  private hoverAt(p: { x: number; y: number }): void {
    const id = this.bedAt(p);
    const b = id ? this.layout.bedById.get(id) : undefined;
    this.hover.visible = b !== undefined && id !== selectedBed.value;
    if (b) this.hover.position.set(b.x + 0.5, 0.028, b.y + 0.5);
    this.renderer.domElement.style.cursor = b ? 'pointer' : 'grab';
  }

  private selectAt(p: { x: number; y: number }): void {
    this.hover.visible = false;
    selectedBed.value = this.bedAt(p);
  }

  private bedAt(p: { x: number; y: number }): string | null {
    const { W, H } = this.size();
    this.ray.setFromCamera(new THREE.Vector2((p.x / W) * 2 - 1, -(p.y / H) * 2 + 1), this.rig.camera);
    // Primero, si el rayo toca una cama; si no, la cama más cercana al punto del suelo (los dedos
    // no son precisos).
    const roots = [...this.beds.values()].map((b) => b.model.root);
    const hit = this.ray.intersectObjects(roots, true)[0];
    let id: string | null = null;
    let o: THREE.Object3D | null = hit?.object ?? null;
    while (o && !id) {
      id = (o.userData.bedId as string | undefined) ?? null;
      o = o.parent;
    }
    if (!id) {
      const ground = new THREE.Vector3();
      if (this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), ground)) {
        let bestD = Infinity;
        for (const b of this.layout.beds) {
          const d = Math.max(Math.abs(b.x + 0.5 - ground.x), Math.abs(b.y + 0.5 - ground.z));
          if (d < bestD) {
            bestD = d;
            id = b.id;
          }
        }
        if (bestD > 1.1) id = null;
      }
    }
    return id;
  }
}

function hashId(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** Zona del mapa de calor de una cama: el box entero, o un rectángulo alrededor en la sala abierta. */
function heatRect(b: BedLayout, map: ParsedMap): { x: number; y: number; w: number; h: number } {
  const room = map.rooms.find((r) => r.id === b.roomId);
  if (room && room.kind === 'single')
    return { x: room.rect.x, y: room.rect.y, w: room.rect.w, h: room.rect.h };
  return { x: b.x - 1, y: b.y - (b.headDown ? 1 : 0), w: 3, h: 2 };
}

/** Fondo: rejilla de rombos oscura alrededor del diorama. */
function backdrop(
  dark = '#5d8f86',
  light = '#639a8f',
): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = dark;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = light;
  g.fillRect(0, 0, 32, 32);
  g.fillRect(32, 32, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(126, 126);
  tex.rotation = Math.PI / 4;
  tex.magFilter = THREE.NearestFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(16, -0.25, 6);
  return m;
}

let sparkleMat: THREE.SpriteMaterial | null = null;

function sparkleMaterial(): THREE.SpriteMaterial {
  if (!sparkleMat) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 9 : 30;
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.fill();
    g.fillStyle = '#cee6fe';
    g.beginPath();
    g.arc(32, 32, 7, 0, Math.PI * 2);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    sparkleMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  }
  return sparkleMat;
}
