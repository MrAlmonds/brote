import Phaser from 'phaser';
import type { ParsedMap, SimView } from '../../engine';
import { clockState, getSession, heatLayer, selectedBed, view } from '../../app/store';
import { SPEEDS } from '../../app/clock';
import { StaffAgent, visitsFromEvents, type AgentContext } from '../logic/agents';
import { buildLayout, wallVariant, type BedLayout, type Layout } from '../logic/layout';
import { PathCache } from '../logic/pathfinding';
import { bedVisual } from '../logic/bedState';
import { STAFF_VARIANTS, TILE, staffKey } from '../sprites/defs';
import { paletteNumber } from '../sprites/palette';
import { ProceduralSprites, type SpriteSource } from '../sprites/source';
import { prefersReducedMotion, shortcutsBlocked } from '../keyboard';

/** Pasos de zoom de la cámara (×3 y ×4 son los de referencia del SPEC; menos para pantallas pequeñas). */
const ZOOMS = [0.625, 0.75, 1, 1.5, 2, 3, 4, 5, 6];
/** La animación va algo más rápida a ×2 y ×4, pero no al mismo ritmo que la simulación. */
const VISUAL_SPEED: Record<number, number> = { 1: 1, 2: 1.5, 4: 2.5 };
const D = { map: 0, heat: 900, halo: 950, badge: 960, select: 970, fx: 980 };

interface StaffSprite {
  agent: StaffAgent;
  sprite: Phaser.GameObjects.Image;
  missed: Phaser.GameObjects.Image;
  rubSeen: number;
}

interface BedSprites {
  layout: BedLayout;
  bed: Phaser.GameObjects.Image;
  patient: Phaser.GameObjects.Image;
  vent: Phaser.GameObjects.Image;
  cart: Phaser.GameObjects.Image;
  sign: Phaser.GameObjects.Image | null;
  badge: Phaser.GameObjects.Image;
  pending: Phaser.GameObjects.Image;
}

export class HospitalScene extends Phaser.Scene {
  private map!: ParsedMap;
  private layout!: Layout;
  private ctx!: AgentContext;
  private staff = new Map<string, StaffSprite>();
  private beds = new Map<string, BedSprites>();
  private halos!: Phaser.GameObjects.Graphics;
  private heat!: Phaser.GameObjects.Graphics;
  private selection!: Phaser.GameObjects.Graphics;
  private lastTick = -1;
  private zoomIndex = 3;
  private readonly reduceMotion = prefersReducedMotion();
  private drag: { x: number; y: number; moved: boolean } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private time0 = 0;

  constructor(private readonly sprites: SpriteSource = new ProceduralSprites()) {
    super('hospital');
  }

  create(): void {
    this.map = getSession().map;
    this.layout = buildLayout(this.map);
    this.ctx = { layout: this.layout, paths: new PathCache(this.layout.walkable) };
    this.loadTextures();
    this.drawStatic();
    this.createBeds();
    this.heat = this.add.graphics().setDepth(D.heat);
    this.halos = this.add.graphics().setDepth(D.halo);
    this.selection = this.add.graphics().setDepth(D.select);
    this.setupCamera();
    this.setupInput();
    // Se reencuadra en el fotograma siguiente: así la interfaz HTML ya ha recolocado la barra y el
    // panel (cambian de forma al pasar de escritorio a móvil) y el hueco libre se mide bien.
    this.scale.on('resize', () => requestAnimationFrame(() => this.fitCamera()));
  }

  // ── Texturas generadas por código ─────────────────────────────────────────

  private loadTextures(): void {
    for (const img of this.sprites.images()) {
      if (this.textures.exists(img.key)) continue;
      const tex = this.textures.createCanvas(img.key, img.w, img.h);
      if (!tex) continue;
      tex.getContext().putImageData(new ImageData(new Uint8ClampedArray(img.data), img.w, img.h), 0, 0);
      tex.refresh();
    }
  }

  // ── Plano estático ────────────────────────────────────────────────────────

  private drawStatic(): void {
    const m = this.map;
    const rt = this.add
      .renderTexture(0, 0, m.width * TILE, m.height * TILE)
      .setOrigin(0)
      .setDepth(D.map);
    const roomKind = new Map(m.rooms.map((r) => [r.id, r.kind]));
    let desk = 0;
    for (let y = 0; y < m.height; y++)
      for (let x = 0; x < m.width; x++) {
        const kind = m.tiles[y]![x]!;
        const X = x * TILE;
        const Y = y * TILE;
        if (kind === 'wall') {
          rt.draw(`tile-wall-${wallVariant(m, x, y)}`, X, Y);
          continue;
        }
        const room = this.layout.roomAt[y]![x];
        const rk = room ? roomKind.get(room) : undefined;
        const floor = rk === 'single' || rk === 'bay' ? 'tile-room' : 'tile-floor';
        rt.draw(`${floor}-${(x + y) % 2}`, X, Y);
        if (kind === 'door') rt.draw('obj-door', X, Y);
        else if (kind === 'sink') rt.draw('obj-sink', X, Y);
        else if (kind === 'rub') rt.draw('obj-rub', X, Y);
        else if (kind === 'nurse') rt.draw(`obj-nurse-${desk++ % 2}`, X, Y);
        else if (kind === 'storage') rt.draw('obj-storage', X, Y);
        else if (kind === 'entrance') rt.draw('obj-entrance', X, Y);
      }
  }

  private createBeds(): void {
    for (const b of this.layout.beds) {
      const X = b.x * TILE;
      const Y = b.y * TILE;
      const depth = Y + TILE;
      const sfx = b.headDown ? '-down' : '';
      const bed = this.add.image(X, Y, `bed${sfx}`).setOrigin(0).setDepth(depth);
      const patient = this.add
        .image(X, Y, `patient-${b.x % 4}${sfx}`)
        .setOrigin(0)
        .setDepth(depth + 0.1);
      // Respirador al lado contrario de donde se pone el personal (o a los pies si ese lado es pared).
      const opposite = b.side.x > b.x ? -1 : 1;
      const free = this.map.tiles[b.y]?.[b.x + opposite] !== 'wall';
      const vent = this.add
        .image(free ? X + (opposite < 0 ? -3 : 13) : X + 9, free ? Y + 2 : Y + (b.headDown ? -9 : 13), 'vent')
        .setOrigin(0)
        .setDepth(depth + 0.2);
      // Carro de precauciones: en el pasillo junto a la puerta del box, o a los pies de la cama en la sala.
      const cartPos = b.door
        ? { x: b.door.x * TILE + 9, y: (b.door.y + (b.door.y > b.y ? 1 : -1)) * TILE + 2 }
        : { x: X + 12, y: Y + (b.headDown ? -10 : 16) };
      const cart = this.add
        .image(cartPos.x, cartPos.y, 'cart')
        .setOrigin(0)
        .setDepth(cartPos.y + 10);
      const sign = b.door
        ? this.add
            .image(b.door.x * TILE + 4, b.door.y * TILE + (b.door.y > b.y ? 1 : 10), 'sign-isolation')
            .setOrigin(0)
            .setDepth(D.badge)
        : null;
      const badge = this.add
        .image(X + 12, Y + (b.headDown ? 0 : 12), 'badge-unknown')
        .setOrigin(0)
        .setDepth(D.badge);
      const pending = this.add
        .image(X - 2, Y + (b.headDown ? 0 : 12), 'badge-pending')
        .setOrigin(0)
        .setDepth(D.badge);
      this.beds.set(b.id, { layout: b, bed, patient, vent, cart, sign, badge, pending });
    }
  }

  // ── Actualización ─────────────────────────────────────────────────────────

  override update(time: number, delta: number): void {
    const v = view.value;
    if (!v) return;
    if (v.tick !== this.lastTick) {
      this.onNewHour(v);
      this.lastTick = v.tick;
    }
    const { paused, speed } = clockState.value;
    const dt = paused ? 0 : (delta / 1000) * (VISUAL_SPEED[speed] ?? 1);
    if (!paused) this.time0 += dt;
    for (const [id, s] of this.staff) {
      s.agent.update(dt, this.ctx);
      if (s.agent.gone) {
        s.sprite.destroy();
        s.missed.destroy();
        this.staff.delete(id);
        continue;
      }
      this.drawAgent(s, v);
    }
    this.drawOverlays(v, time);
  }

  private onNewHour(v: SimView): void {
    // Relevo de turno en el sitio: un turno dura pocos segundos reales, así que no da tiempo a cruzar
    // la UCI. Quien sale se desvanece y quien entra aparece donde estaba alguien de su mismo rol.
    const onDuty = new Set(v.staff.map((s) => s.id));
    const handover: Partial<Record<string, { x: number; y: number }[]>> = {};
    for (const [id, s] of this.staff)
      if (!onDuty.has(id)) {
        (handover[s.agent.role] ??= []).push(s.agent.tile);
        this.staff.delete(id);
        this.tweens.add({
          targets: s.sprite,
          alpha: 0,
          duration: 400,
          onComplete: () => s.sprite.destroy(),
        });
        s.missed.destroy();
      }
    v.staff.forEach((s, i) => {
      if (this.staff.has(s.id)) return;
      const spot = this.layout.idleSpots[i % this.layout.idleSpots.length]!;
      const variant = hashId(s.id) % STAFF_VARIANTS;
      const start = handover[s.role]?.shift() ?? spot;
      const agent = new StaffAgent(s.id, s.role, variant, start, spot);
      const sprite = this.add.image(0, 0, staffKey(s.role, variant, false, 'down', 0)).setOrigin(0.5, 1);
      const missed = this.add.image(0, 0, 'icon-missed').setOrigin(0.5, 1).setDepth(D.fx).setVisible(false);
      this.staff.set(s.id, { agent, sprite, missed, rubSeen: 0 });
    });
    for (const [id, visits] of visitsFromEvents(v.events, v.beds, v.staff))
      this.staff.get(id)?.agent.enqueue(visits);
    this.refreshBeds(v);
  }

  private refreshBeds(v: SimView): void {
    const pathogen = getSession().sim.scenario.pathogens[0]!.id;
    for (const bv of v.beds) {
      const s = this.beds.get(bv.id);
      if (!s) continue;
      const vis = bedVisual(bv, pathogen);
      s.patient.setVisible(bv.patient !== null);
      s.vent.setVisible(bv.patient?.devices.mv ?? false);
      s.cart.setVisible(bv.patient?.precautions.contact ?? false);
      s.sign?.setVisible(bv.patient?.precautions.isolation ?? false);
      s.badge.setVisible(vis.state !== 'empty' && vis.state !== 'closed');
      if (vis.state !== 'empty' && vis.state !== 'closed') s.badge.setTexture(`badge-${vis.state}`);
      s.pending.setVisible(vis.pending);
      s.bed.setAlpha(bv.open ? 1 : 0.45);
    }
  }

  private drawAgent(s: StaffSprite, v: SimView): void {
    const a = s.agent;
    const x = a.x * TILE + TILE / 2;
    const y = a.y * TILE + TILE - 1;
    let key: string;
    if (a.pose === 'rub') key = staffKey(a.role, a.variant, a.gown, 'rub', Math.floor(this.time0 * 8) % 2);
    else if (a.pose === 'walk')
      key = staffKey(a.role, a.variant, a.gown, a.facing, [0, 1, 0, 2][Math.floor(a.walkTime * 8) % 4]!);
    else key = staffKey(a.role, a.variant, a.gown, a.facing, 0);
    s.sprite
      .setTexture(key)
      .setPosition(Math.round(x), Math.round(y))
      .setFlipX(a.flip && a.facing === 'side')
      .setDepth(y);
    // Higiene de manos: partículas al empezar a frotarse.
    if (a.rubCount !== s.rubSeen) {
      s.rubSeen = a.rubCount;
      this.sparkle(x, y - 9);
    }
    // Higiene omitida: solo visible con auditoría activa (observación directa del cumplimiento).
    s.missed
      .setVisible(a.missedHygiene && v.levers.audit.active)
      .setPosition(Math.round(x), Math.round(y - 17));
  }

  private sparkle(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      const p = this.add
        .image(x + (i - 1) * 5, y, i === 1 ? 'fx-sparkle' : 'fx-drop')
        .setDepth(D.fx)
        .setAlpha(0.95);
      this.tweens.add({
        targets: p,
        y: y - 6 - i * 2,
        alpha: 0,
        duration: 650,
        delay: i * 80,
        onComplete: () => p.destroy(),
      });
    }
  }

  // ── Halos, mapa de calor y selección ──────────────────────────────────────

  private drawOverlays(v: SimView, time: number): void {
    const pathogen = getSession().sim.scenario.pathogens[0]!.id;
    this.halos.clear();
    this.heat.clear();
    this.selection.clear();
    const showHeat = heatLayer.value;
    for (const bv of v.beds) {
      const b = this.layout.bedById.get(bv.id);
      if (!b) continue;
      const vis = bedVisual(bv, pathogen);
      const X = b.x * TILE;
      const Y = b.y * TILE;
      if (vis.state === 'closed') {
        this.halos.lineStyle(2, paletteNumber('redDark'), 0.9);
        this.halos.lineBetween(X + 3, Y + 3, X + 13, Y + 13);
        this.halos.lineBetween(X + 13, Y + 3, X + 3, Y + 13);
      } else if (vis.state !== 'empty') {
        const color = paletteNumber(vis.color);
        if (vis.state === 'unknown') dashedRect(this.halos, X - 1, Y - 1, TILE + 2, TILE + 2, color);
        else {
          this.halos.lineStyle(1, color, 1);
          this.halos.strokeRect(X - 0.5, Y - 0.5, TILE + 1, TILE + 1);
        }
        if (showHeat) {
          const r = heatRect(b, this.map);
          if (vis.state === 'unknown') hatch(this.heat, r.x, r.y, r.w, r.h, color);
          else {
            this.heat.fillStyle(color, 0.38);
            this.heat.fillRect(r.x, r.y, r.w, r.h);
          }
        }
      }
      if (selectedBed.value === bv.id) {
        const pulse = this.reduceMotion ? 1 : 0.6 + 0.4 * Math.sin(time / 180);
        this.selection.lineStyle(1, paletteNumber('yellow'), pulse);
        this.selection.strokeRect(X - 3.5, Y - 3.5, TILE + 7, TILE + 7);
      }
    }
  }

  // ── Cámara y entrada ──────────────────────────────────────────────────────

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor('#1b1f2a');
    cam.setRoundPixels(true);
    this.fitCamera();
  }

  private fitCamera(): void {
    const cam = this.cameras.main;
    const w = this.map.width * TILE;
    const h = this.map.height * TILE;
    // Hueco libre que deja la interfaz HTML encima del lienzo: barra superior, panel lateral (escritorio)
    // o barra de pestañas inferior (móvil).
    const W = this.scale.width;
    const H = this.scale.height;
    const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
    const panel = document.querySelector('.sidepanel')?.getBoundingClientRect();
    const side = panel && panel.left > W / 2;
    const right = side ? panel.left : W;
    const bottom = panel && !side ? Math.max(panel.top, top + 100) : H;
    const availW = Math.max(right, W * 0.4);
    const availH = Math.max(bottom - top, H * 0.3);
    const fit = Math.min(availW / w, availH / h);
    let i = 0;
    for (let k = 0; k < ZOOMS.length; k++) if (ZOOMS[k]! <= fit) i = k;
    this.setZoom(i);
    const z = cam.zoom;
    // Centro del hueco libre, en coordenadas del mundo.
    cam.centerOn(w / 2 + (W / 2 - availW / 2) / z, h / 2 + (H / 2 - (top + availH / 2)) / z);
  }

  private setZoom(i: number, focus?: { x: number; y: number }): void {
    const cam = this.cameras.main;
    this.zoomIndex = Phaser.Math.Clamp(i, 0, ZOOMS.length - 1);
    const before = focus ? cam.getWorldPoint(focus.x, focus.y) : null;
    cam.setZoom(ZOOMS[this.zoomIndex]!);
    const w = this.map.width * TILE;
    const h = this.map.height * TILE;
    // Margen al menos del tamaño de la pantalla: si los límites fueran más pequeños que la vista,
    // Phaser recentraría la cámara e ignoraría el desplazamiento (y la UI taparía el plano).
    const margin = Math.max(4 * TILE, Math.max(this.scale.width, this.scale.height) / cam.zoom);
    cam.setBounds(-margin, -margin, w + 2 * margin, h + 2 * margin);
    if (focus && before) {
      const after = cam.getWorldPoint(focus.x, focus.y);
      cam.scrollX += before.x - after.x;
      cam.scrollY += before.y - after.y;
    }
  }

  private setupInput(): void {
    this.input.addPointer(1);
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      this.setZoom(this.zoomIndex + (dy > 0 ? -1 : 1), { x: p.x, y: p.y });
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.drag = { x: p.x, y: p.y, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        // Pellizco: zoom por pasos según la distancia entre los dos dedos.
        const dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
        if (!this.pinch) this.pinch = { dist, zoom: this.zoomIndex };
        const steps = Math.round(Math.log2(dist / this.pinch.dist) * 2);
        if (this.pinch.zoom + steps !== this.zoomIndex)
          this.setZoom(this.pinch.zoom + steps, { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 });
        if (this.drag) this.drag.moved = true;
        return;
      }
      if (!p.isDown || !this.drag) return;
      const cam = this.cameras.main;
      const dx = p.x - this.drag.x;
      const dy = p.y - this.drag.y;
      if (!this.drag.moved && Math.hypot(dx, dy) < 6) return;
      this.drag.moved = true;
      cam.scrollX -= dx / cam.zoom;
      cam.scrollY -= dy / cam.zoom;
      this.drag.x = p.x;
      this.drag.y = p.y;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) this.pinch = null;
      if (this.drag && !this.drag.moved) this.selectAt(p.worldX, p.worldY);
      this.drag = null;
    });
    const kb = this.input.keyboard;
    if (kb) {
      const on = (key: string, fn: () => void) =>
        kb.on(`keydown-${key}`, (e: KeyboardEvent) => {
          if (!shortcutsBlocked(e)) fn();
        });
      on('SPACE', () => getSession().clock.togglePause());
      SPEEDS.forEach((s, i) => on(['ONE', 'TWO', 'THREE'][i]!, () => getSession().clock.setSpeed(s)));
      on('C', () => (heatLayer.value = !heatLayer.value));
      on('ESC', () => (selectedBed.value = null));
    }
  }

  private selectAt(wx: number, wy: number): void {
    const tx = Math.floor(wx / TILE);
    const ty = Math.floor(wy / TILE);
    // Se acepta la cama o la baldosa junto a ella (los dedos no son precisos).
    let best: BedLayout | null = null;
    let bestD = Infinity;
    for (const b of this.layout.beds) {
      const d = Math.abs(b.x - tx) + Math.abs(b.y - ty);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    selectedBed.value = best && bestD <= 1 ? best.id : null;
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
    return { x: room.rect.x * TILE, y: room.rect.y * TILE, w: room.rect.w * TILE, h: room.rect.h * TILE };
  return { x: (b.x - 1) * TILE, y: (b.y - (b.headDown ? 1 : 0)) * TILE, w: 3 * TILE, h: 2 * TILE };
}

function dashedRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
) {
  g.fillStyle(color, 1);
  for (let i = 0; i < w; i += 3) {
    g.fillRect(x + i, y, 1.5, 1);
    g.fillRect(x + i, y + h - 1, 1.5, 1);
  }
  for (let j = 0; j < h; j += 3) {
    g.fillRect(x, y + j, 1, 1.5);
    g.fillRect(x + w - 1, y + j, 1, 1.5);
  }
}

/** Rayado diagonal: «sin cribar» se distingue por el patrón, no solo por el color. */
function hatch(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number) {
  g.fillStyle(color, 0.18);
  g.fillRect(x, y, w, h);
  g.lineStyle(1, color, 0.55);
  for (let k = -h; k < w; k += 5) {
    const x0 = Math.max(x, x + k);
    const y0 = y + Math.max(0, -k);
    const len = Math.min(w - Math.max(0, k), h - Math.max(0, -k));
    if (len > 0) g.lineBetween(x0, y0, x0 + len, y0 + len);
  }
}
