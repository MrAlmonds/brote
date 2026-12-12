// Vista 3D de la UCI (Three.js): diorama isométrico con modelos propios generados por código.
// Igual que la vista anterior, solo LEE el snapshot conocido del motor (signals del store) y escribe
// en `selectedBed` y `heatLayer`; las acciones van por el reloj y el store.

import * as THREE from 'three';
import type { ParsedMap, SimView } from '../../engine';
import {
  cameraCommand,
  clockState,
  getSession,
  heatLayer,
  moveCamera,
  selectedBed,
  view,
} from '../../app/store';
import { SPEEDS } from '../../app/clock';
import { StaffAgent, visitsFromEvents, type AgentContext } from '../logic/agents';
import { buildLayout, type BedLayout, type Layout } from '../logic/layout';
import { PathCache } from '../logic/pathfinding';
import { bedVisual, type BedVisualState } from '../logic/bedState';
import { prefersReducedMotion, shortcutsBlocked } from '../keyboard';
import { BG, G, disposeTree, type Grad } from './kit';
import { Chibi, yawFor } from './characters';
import {
  MonitorScreen,
  buildBed,
  buildStatic,
  floorLetter,
  frameRing,
  iconMaterial,
  iconSprite,
  plateMaterial,
  type BedModel,
  type IconKind,
} from './models';

/** La animación va algo más rápida a ×2 y ×4, pero no al mismo ritmo que la simulación. */
const VISUAL_SPEED: Record<number, number> = { 1: 1, 2: 1.5, 4: 2.5 };
/** Variantes de aspecto del personal (piel, pelo, peinado). */
const STAFF_VARIANTS = 9;
/**
 * Cámara: acimut desde +z hacia +x y elevación sobre el suelo, en grados. La planta es alargada: en un
 * hueco vertical (móvil) se mira casi desde el lateral para que su lado largo ocupe el alto.
 */
const LANDSCAPE = { azimuth: 24, elevation: 40 };
const PORTRAIT = { azimuth: 79, elevation: 50 };
/** Píxeles por unidad de mundo (1 unidad = 1 baldosa). */
const ZOOM_MIN = 8;
const ZOOM_MAX = 220;
/** Zoom mínimo al enfocar una cama con la hoja inferior abierta (móvil). */
const FOCUS_ZOOM = 44;
/** Los personajes se dibujan algo mayores que su baldosa para que se lean con la planta entera. */
const STAFF_SCALE = 1.22;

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
}

interface BedView3D {
  model: BedModel;
  rings: Map<BedVisualState, THREE.Group>;
  heat: THREE.Mesh;
  badge: THREE.Sprite;
  pending: THREE.Sprite;
  letter: THREE.Mesh;
}

interface Particle {
  sprite: THREE.Sprite;
  vy: number;
  life: number;
  age: number;
}

export class HospitalView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly map: ParsedMap;
  private readonly layout: Layout;
  private readonly ctx: AgentContext;
  private readonly screen = new MonitorScreen();
  private readonly staff = new Map<string, StaffModel>();
  private readonly leaving: { chibi: Chibi; t: number }[] = [];
  private readonly beds = new Map<string, BedView3D>();
  private readonly particles: Particle[] = [];
  private readonly selection: THREE.Group;
  private readonly hover: THREE.Group;
  private readonly sun = new THREE.DirectionalLight('#fff4ea', 1.55);
  private azimuth = 0;
  /** Media extensión de la planta en los ejes de la pantalla (con la cámara actual). */
  private extent = { r: 1, u: 1 };
  private fitZoom = 40;
  /** Destino de la cámara mientras se mueve sola (enfocar una cama, zoom con botones, centrar). */
  private goal: { target: THREE.Vector3; zoom: number } | null = null;
  /** Encuadre previo a enfocar una cama, para volver a él al cerrar la ficha. */
  private before: { target: THREE.Vector3; zoom: number } | null = null;
  private focused: string | null = null;
  private focusWait = 0;
  private lastCommand = cameraCommand.value.n;
  private readonly reduceMotion = prefersReducedMotion();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private zoom = 40;
  private lastTick = -1;
  private time0 = 0;
  private lastFrame = 0;
  private raf = 0;
  private screenTimer = 0;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private readonly cleanups: (() => void)[] = [];

  constructor(private readonly parent: HTMLElement) {
    const session = getSession();
    this.map = session.map;
    this.layout = buildLayout(this.map);
    this.ctx = { layout: this.layout, paths: new PathCache(this.layout.walkable) };

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    parent.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(BG);
    this.setupLights();
    this.scene.add(backdrop());
    this.scene.add(buildStatic(this.map, this.layout));
    for (const b of this.layout.beds) this.createBed(b);
    this.selection = frameRing(1.22, 1.22, 0.1, G.yel);
    this.hover = frameRing(1.18, 1.18, 0.06, ['#ffffff', '#e8e6f6']);
    this.selection.visible = this.hover.visible = false;
    this.scene.add(this.selection, this.hover);
    this.orient(LANDSCAPE);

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
    this.cleanups.push(() => {
      ro.disconnect();
      cancelAnimationFrame(pending);
      window.removeEventListener('resize', onResize);
    });
    // Se encuadra en el fotograma siguiente: así la interfaz HTML ya está colocada y se mide bien.
    requestAnimationFrame(() => this.fit());
    this.fit();
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const c of this.cleanups) c();
    disposeTree(this.scene);
    this.screen.texture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ── Escena ────────────────────────────────────────────────────────────────

  private setupLights(): void {
    this.scene.add(new THREE.HemisphereLight('#fbf9ff', '#6f6a8c', 1.5));
    const sun = this.sun;
    sun.target.position.set(this.map.width / 2, 0, this.map.height / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = Math.max(this.map.width, this.map.height) * 0.62;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 60 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    this.scene.add(sun, sun.target);
  }

  /** Orienta la cámara y todo lo que la mira: el sol, los monitores, los carteles y las letras. */
  private orient({ azimuth, elevation }: { azimuth: number; elevation: number }): void {
    const az = THREE.MathUtils.degToRad(azimuth);
    const el = THREE.MathUtils.degToRad(elevation);
    this.azimuth = az;
    this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    this.right.set(Math.cos(az), 0, -Math.sin(az));
    this.up.crossVectors(this.dir, this.right).normalize();
    this.camera.up.copy(this.up);
    // El sol entra siempre por la izquierda de la pantalla y un poco por delante.
    this.sun.position
      .copy(this.sun.target.position)
      .addScaledVector(this.right, -12)
      .add(new THREE.Vector3(Math.sin(az) * 3, 18, Math.cos(az) * 3));
    for (const b of this.beds.values()) {
      b.model.monitor.rotation.y = az + 0.12;
      if (b.model.sign) b.model.sign.rotation.y = az;
      b.letter.rotation.y = az;
    }
  }

  private createBed(b: BedLayout): void {
    const model = buildBed(b, this.map, this.screen);
    this.scene.add(model.root);
    const rings = new Map<BedVisualState, THREE.Group>();
    for (const [state, grad] of Object.entries(STATE_GRAD) as [BedVisualState, Grad][]) {
      const r = frameRing(1.0, 1.0, 0.06, grad);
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
    if (b.door) letter.position.set(b.x + 1.5, 0.012, b.y + 2.1);
    else letter.position.set(b.x + 2.45, 0.012, b.y + 0.5);
    letter.renderOrder = 2;
    this.scene.add(letter);
    const badge = iconSprite('unknown', 0.4);
    badge.position.set(b.x + 0.5, 1.05, b.y + 0.5);
    const pending = iconSprite('pending', 0.3);
    pending.position.set(b.x + 0.5 - 0.33, 0.98, b.y + 0.5);
    this.scene.add(badge, pending);
    this.beds.set(b.id, { model, rings, heat, badge, pending, letter });
  }

  // ── Bucle ─────────────────────────────────────────────────────────────────

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const delta = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const v = view.value;
    if (v) {
      if (v.tick !== this.lastTick) {
        this.onNewHour(v);
        this.lastTick = v.tick;
      }
      const { paused, speed } = clockState.value;
      const dt = paused ? 0 : delta * (VISUAL_SPEED[speed] ?? 1);
      this.time0 += dt;
      this.updateCamera(delta);
      this.updateStaff(v, dt, delta);
      this.updateOverlays(v, now);
      this.updateParticles(delta);
      this.screenTimer -= dt;
      if (this.screenTimer <= 0) {
        this.screen.draw(this.reduceMotion ? 0 : this.time0);
        this.screenTimer = 1 / 20;
      }
    }
    this.renderer.render(this.scene, this.camera);
  };

  private onNewHour(v: SimView): void {
    // Relevo de turno en el sitio: quien sale se encoge y desaparece, y quien entra aparece donde
    // estaba alguien de su mismo rol (un turno dura pocos segundos reales).
    const onDuty = new Set(v.staff.map((s) => s.id));
    const handover: Partial<Record<string, { x: number; y: number }[]>> = {};
    for (const [id, s] of this.staff)
      if (!onDuty.has(id)) {
        (handover[s.agent.role] ??= []).push(s.agent.tile);
        this.staff.delete(id);
        this.scene.remove(s.missed);
        this.leaving.push({ chibi: s.chibi, t: 0 });
      }
    v.staff.forEach((s, i) => {
      if (this.staff.has(s.id)) return;
      const spot = this.layout.idleSpots[i % this.layout.idleSpots.length]!;
      const variant = hashId(s.id) % STAFF_VARIANTS;
      const start = handover[s.role]?.shift() ?? spot;
      const agent = new StaffAgent(s.id, s.role, variant, start, spot);
      const chibi = new Chibi(s.role, variant);
      chibi.root.scale.setScalar(STAFF_SCALE);
      this.scene.add(chibi.root);
      const missed = iconSprite('missed', 0.3);
      missed.visible = false;
      this.scene.add(missed);
      this.staff.set(s.id, { agent, chibi, missed, rubSeen: 0 });
    });
    for (const [id, visits] of visitsFromEvents(v.events, v.beds, v.staff))
      this.staff.get(id)?.agent.enqueue(visits);
    this.refreshBeds(v);
  }

  private refreshBeds(v: SimView): void {
    const pathogen = getSession().sim.scenario.pathogens[0]!.id;
    for (const bv of v.beds) {
      const b = this.beds.get(bv.id);
      if (!b) continue;
      const vis = bedVisual(bv, pathogen);
      const m = b.model;
      const p = bv.patient;
      m.patient.visible = p !== null;
      m.monitor.visible = p !== null;
      m.vent.visible = p?.devices.mv ?? false;
      m.cart.visible = p?.precautions.contact ?? false;
      if (m.sign) m.sign.visible = p?.precautions.isolation ?? false;
      m.frame.scale.y = bv.open ? 1 : 0.92;
      m.frame.visible = bv.open || p !== null;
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
        this.scene.remove(s.chibi.root, s.missed);
        disposeTree(s.chibi.root);
        this.staff.delete(id);
        continue;
      }
      s.chibi.root.position.set(a.x + 0.5, 0, a.y + 0.5);
      s.chibi.setGown(a.gown);
      s.chibi.update(a.pose, this.time0, yawFor(a.facing, a.flip), dt > 0 ? realDt : 0, still || dt === 0);
      if (a.rubCount !== s.rubSeen) {
        s.rubSeen = a.rubCount;
        if (!still) this.sparkle(a.x + 0.5, 0.55, a.y + 0.5);
      }
      // Higiene omitida: solo visible con auditoría activa (observación directa del cumplimiento).
      s.missed.visible = a.missedHygiene && v.levers.audit.active;
      s.missed.position.set(a.x + 0.5, 1.2, a.y + 0.5);
    }
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const l = this.leaving[i]!;
      l.t += realDt;
      const k = Math.max(0, 1 - l.t / 0.4);
      l.chibi.root.scale.setScalar(k * STAFF_SCALE);
      if (k <= 0) {
        this.scene.remove(l.chibi.root);
        disposeTree(l.chibi.root);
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
    const big = THREE.MathUtils.clamp(26 / this.zoom, 0.5, 1.25);
    const small = big * 0.78;
    for (const b of this.beds.values()) {
      const { x, y } = b.model.layout;
      b.badge.position.set(x + 0.5, 0.85 + big / 2 + bob, y + 0.5);
      b.badge.scale.setScalar(big);
      // «Pendiente» va pegado a la izquierda del estado, sea cual sea la orientación de la cámara.
      b.pending.position.copy(b.badge.position).addScaledVector(this.right, -big * 0.82);
      b.pending.scale.setScalar(small);
    }
    for (const s of this.staff.values()) s.missed.scale.setScalar(small);
  }

  // ── Partículas de higiene de manos ────────────────────────────────────────

  private sparkle(x: number, y: number, z: number): void {
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(sparkleMaterial().clone());
      s.position.set(x + (i - 1.5) * 0.09, y, z + 0.12);
      s.scale.setScalar(i % 2 ? 0.12 : 0.16);
      s.renderOrder = 11;
      this.scene.add(s);
      this.particles.push({ sprite: s, vy: 0.5 + i * 0.12, life: 0.7, age: -i * 0.06 });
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
    return { left: 0, top, w: Math.max(right, W * 0.4), h: Math.max(bottom - top, 60), side };
  }

  /** Encuadra la planta entera en el hueco libre, con la orientación que más la aprovecha. */
  private fit(animate = false): void {
    const { W, H } = this.size();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(W, H, false);
    this.renderer.domElement.style.width = `${W}px`;
    this.renderer.domElement.style.height = `${H}px`;
    const area = this.freeArea();
    const portrait = area.h > area.w;
    this.orient(portrait ? PORTRAIT : LANDSCAPE);
    // Extensión de la planta proyectada en los ejes de la pantalla.
    const c = new THREE.Vector3(this.map.width / 2, 0.2, this.map.height / 2);
    let r = 0;
    let u = 0;
    for (const x of [0, this.map.width])
      for (const z of [0, this.map.height])
        for (const y of [0, 0.7]) {
          const d = new THREE.Vector3(x, y, z).sub(c);
          r = Math.max(r, Math.abs(d.dot(this.right)));
          u = Math.max(u, Math.abs(d.dot(this.up)));
        }
    this.extent = { r, u };
    const margin = portrait ? 0.5 : 1.1;
    this.fitZoom = THREE.MathUtils.clamp(
      Math.min(area.w / (2 * r + margin), area.h / (2 * u + margin)),
      ZOOM_MIN,
      ZOOM_MAX,
    );
    this.before = null;
    const goal = this.framing(c, area, this.fitZoom);
    if (animate) this.goal = goal;
    else {
      this.goal = null;
      this.zoom = goal.zoom;
      this.target.copy(goal.target);
      this.applyCamera();
    }
  }

  /** Encuadre que pone el punto `p` en el centro de una zona de la pantalla. */
  private framing(
    p: THREE.Vector3,
    area: { left: number; top: number; w: number; h: number },
    zoom: number,
  ): { target: THREE.Vector3; zoom: number } {
    const { W, H } = this.size();
    const sx = area.left + area.w / 2;
    const sy = area.top + area.h / 2;
    const target = p
      .clone()
      .addScaledVector(this.right, (W / 2 - sx) / zoom)
      .addScaledVector(this.up, (sy - H / 2) / zoom);
    return { target, zoom };
  }

  /** Órdenes de la interfaz, enfoque de la cama elegida y avance suave hacia el destino. */
  private updateCamera(dt: number): void {
    const { cmd, n } = cameraCommand.value;
    if (n !== this.lastCommand) {
      this.lastCommand = n;
      if (cmd === 'center') this.fit(true);
      else {
        const from = this.goal ?? { target: this.target, zoom: this.zoom };
        const zoom = THREE.MathUtils.clamp(
          from.zoom * (cmd === 'in' ? 1.45 : 1 / 1.45),
          this.minZoom,
          ZOOM_MAX,
        );
        // Se amplía alrededor del centro del hueco libre, no del centro de la ventana.
        const area = this.freeArea(true);
        const { W, H } = this.size();
        const p = from.target
          .clone()
          .addScaledVector(this.right, (area.w / 2 - W / 2) / from.zoom)
          .addScaledVector(this.up, (H / 2 - area.top - area.h / 2) / from.zoom);
        this.goal = this.framing(p, area, zoom);
        this.before = null;
      }
    }
    const id = selectedBed.value;
    if (id !== this.focused) {
      this.focused = id;
      // La ficha tarda un par de fotogramas en colocarse: se mide después.
      this.focusWait = id ? 3 : 0;
      if (!id && this.before) {
        this.goal = this.before;
        this.before = null;
      }
    }
    if (this.focusWait > 0 && --this.focusWait === 0) this.focusSelected();
    if (!this.goal) return;
    const k = this.reduceMotion ? 1 : 1 - Math.exp(-dt * 9);
    this.target.lerp(this.goal.target, k);
    this.zoom += (this.goal.zoom - this.zoom) * k;
    if (Math.abs(this.goal.zoom - this.zoom) < 0.05 && this.target.distanceTo(this.goal.target) < 0.01) {
      this.target.copy(this.goal.target);
      this.zoom = this.goal.zoom;
      this.goal = null;
    }
    this.applyCamera();
  }

  /** Si la cama elegida queda tapada por la interfaz (o muy pequeña en móvil), la cámara va a ella. */
  private focusSelected(): void {
    const b = selectedBed.value ? this.layout.bedById.get(selectedBed.value) : undefined;
    if (!b) return;
    const { W, H } = this.size();
    const area = this.freeArea(true);
    const p = new THREE.Vector3(b.x + 0.5, 0.4, b.y + 0.5);
    const d = p.clone().sub(this.target);
    const x = W / 2 + d.dot(this.right) * this.zoom;
    const y = H / 2 - d.dot(this.up) * this.zoom;
    const pad = 50;
    const visible =
      x > pad && x < area.w - pad && y > area.top + pad && y < area.top + area.h - (area.side ? pad : 20);
    const zoom = area.side ? this.zoom : Math.max(this.zoom, FOCUS_ZOOM);
    if (visible && zoom === this.zoom) return;
    this.before ??= { target: this.target.clone(), zoom: this.zoom };
    this.goal = this.framing(p, area, zoom);
  }

  private get minZoom(): number {
    return this.fitZoom * 0.75;
  }

  private applyCamera(): void {
    const { W, H } = this.size();
    const hw = W / 2 / this.zoom;
    const hh = H / 2 / this.zoom;
    Object.assign(this.camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    this.camera.position.copy(this.target).addScaledVector(this.dir, 60);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }

  /** Punto del mundo (en el plano de la cámara que pasa por el objetivo) bajo un píxel. */
  private worldAt(px: number, py: number, zoom = this.zoom): THREE.Vector3 {
    const { W, H } = this.size();
    return this.target
      .clone()
      .addScaledVector(this.right, (px - W / 2) / zoom)
      .addScaledVector(this.up, (H / 2 - py) / zoom);
  }

  private setZoom(z: number, focus?: { x: number; y: number }): void {
    const nz = THREE.MathUtils.clamp(z, this.minZoom, ZOOM_MAX);
    this.goal = null;
    this.before = null;
    if (focus) {
      const before = this.worldAt(focus.x, focus.y);
      const { W, H } = this.size();
      this.target
        .copy(before)
        .addScaledVector(this.right, -(focus.x - W / 2) / nz)
        .addScaledVector(this.up, -(H / 2 - focus.y) / nz);
    }
    this.zoom = nz;
    this.clampTarget();
    this.applyCamera();
  }

  /** No deja que la planta se pierda fuera de la pantalla al desplazarse. */
  private clampTarget(): void {
    const c = new THREE.Vector3(this.map.width / 2, 0.2, this.map.height / 2);
    const d = this.target.clone().sub(c);
    const r = THREE.MathUtils.clamp(d.dot(this.right), -this.extent.r, this.extent.r);
    const u = THREE.MathUtils.clamp(d.dot(this.up), -this.extent.u, this.extent.u);
    const rest = d.dot(this.dir);
    this.target
      .copy(c)
      .addScaledVector(this.right, r)
      .addScaledVector(this.up, u)
      .addScaledVector(this.dir, rest);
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
        this.setZoom(this.zoom * Math.pow(1.0008, -THREE.MathUtils.clamp(e.deltaY, -120, 120)), local(e));
      },
      { passive: false },
    );
    listen(el, 'pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 1) this.drag = { ...p, moved: false };
    });
    listen(el, 'pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') this.hoverAt(local(e));
        return;
      }
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size >= 2) {
        // Pellizco: zoom continuo según la distancia entre los dos dedos.
        const [a, b] = [...this.pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (!this.pinch) this.pinch = { dist, zoom: this.zoom };
        this.setZoom(this.pinch.zoom * (dist / Math.max(1, this.pinch.dist)), {
          x: (a!.x + b!.x) / 2,
          y: (a!.y + b!.y) / 2,
        });
        if (this.drag) this.drag.moved = true;
        return;
      }
      if (!this.drag) return;
      const dx = p.x - this.drag.x;
      const dy = p.y - this.drag.y;
      if (!this.drag.moved && Math.hypot(dx, dy) < 6) return;
      this.drag.moved = true;
      this.goal = null;
      this.before = null;
      this.target.addScaledVector(this.right, -dx / this.zoom).addScaledVector(this.up, dy / this.zoom);
      this.clampTarget();
      this.applyCamera();
      this.drag.x = p.x;
      this.drag.y = p.y;
    });
    const end = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      if (this.pointers.size === 0) {
        if (this.drag && !this.drag.moved && e.type === 'pointerup') this.selectAt(local(e));
        this.drag = null;
      } else {
        // Al levantar un dedo del pellizco se sigue arrastrando con el otro, sin saltos.
        const rest = [...this.pointers.values()][0]!;
        this.drag = { ...rest, moved: true };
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
      else if (e.key === 'Escape') selectedBed.value = null;
    });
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
    this.ray.setFromCamera(new THREE.Vector2((p.x / W) * 2 - 1, -(p.y / H) * 2 + 1), this.camera);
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
function backdrop(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#48475a';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#4f4e62';
  g.fillRect(0, 0, 32, 32);
  g.fillRect(32, 32, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.rotation = Math.PI / 4;
  tex.magFilter = THREE.NearestFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ map: tex }));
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
