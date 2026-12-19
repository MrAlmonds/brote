// Cámara de la planta: perspectiva suave en órbita libre. Solo se ocupa de encuadrar y moverse; quién
// la mueve (ratón, dedos, botones, guion de cine) lo decide HospitalView.

import * as THREE from 'three';
import {
  EL_MAX,
  EL_MIN,
  FOV,
  angleDelta,
  axes,
  fitBox,
  focal,
  frameAt,
  groundAt,
  project,
  settle,
  type Area,
  type Shot,
  type Vec3,
} from '../logic/orbit';

const ZOOM_MAX = 820;
/** Velocidad con la que la cámara alcanza su destino (1/s). */
export const PACE = { quick: 8, cinema: 2.85 };

export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 500);
  readonly right = new THREE.Vector3();
  shot: Shot = { target: { x: 0, y: 0, z: 0 }, zoom: 40, az: 0, el: 0.7 };
  view = { W: 1, H: 1 };
  minZoom = 8;
  private goal: { shot: Shot; pace: number } | null = null;

  constructor(private readonly world: { w: number; d: number; height: number }) {
    this.camera.layers.enable(1);
  }

  /** Distancia de la cámara al objetivo, en baldosas. */
  get distance(): number {
    return focal(this.view.H) / this.shot.zoom;
  }

  /** Destino del movimiento en curso, o el encuadre actual si está quieta. */
  get destination(): Shot {
    return this.goal?.shot ?? this.shot;
  }

  get moving(): boolean {
    return this.goal !== null;
  }

  resize(W: number, H: number): void {
    this.view = { W, H };
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
  }

  /** Encuadre que hace caber la planta entera en la zona dada. */
  overview(area: Area, az: number, el: number, pad: number): Shot {
    return fitBox(this.world, area, this.view, az, el, pad);
  }

  /** Encuadre que centra un punto en una zona de la pantalla. */
  frame(p: Vec3, area: Area, zoom: number, az: number, el: number): Shot {
    const z = THREE.MathUtils.clamp(zoom, this.minZoom, ZOOM_MAX);
    return frameAt(p, area.left + area.w / 2, area.top + area.h / 2, this.view, z, az, el);
  }

  jump(s: Shot): void {
    this.goal = null;
    this.set(s);
  }

  moveTo(s: Shot, pace: number): void {
    this.goal = { shot: s, pace };
  }

  stop(): void {
    this.goal = null;
  }

  step(dt: number, instant: boolean): void {
    if (!this.goal) return;
    const { shot: g, pace } = this.goal;
    const s = this.shot;
    const k = instant ? 1 : 1 - Math.exp(-dt * pace);
    const dAz = angleDelta(s.az, g.az);
    const next: Shot = {
      target: {
        x: s.target.x + (g.target.x - s.target.x) * k,
        y: s.target.y + (g.target.y - s.target.y) * k,
        z: s.target.z + (g.target.z - s.target.z) * k,
      },
      zoom: s.zoom * Math.pow(g.zoom / s.zoom, k),
      az: s.az + dAz * k,
      el: s.el + (g.el - s.el) * k,
    };
    const far = Math.hypot(
      g.target.x - next.target.x,
      g.target.y - next.target.y,
      g.target.z - next.target.z,
    );
    if (far < 0.004 && Math.abs(g.zoom / next.zoom - 1) < 0.002 && Math.abs(dAz) < 0.002) {
      this.goal = null;
      this.set(g.target.y > 0.12 ? g : settle(g, this.view.H));
    } else this.set(next);
  }

  // ── Control directo ───────────────────────────────────────────────────────

  groundAt(px: number, py: number, s: Shot = this.shot): Vec3 | null {
    return groundAt(px, py, s, this.view);
  }

  /** Píxeles por baldosa en un punto del mundo. */
  zoomAt(p: Vec3, s: Shot = this.shot): number {
    return focal(this.view.H) / project(p, s, this.view.H).depth;
  }

  /** Sujeta el punto `p` bajo el píxel dado, con el zoom y los ángulos pedidos. */
  hold(p: Vec3, px: number, py: number, zoom: number, az: number, el: number): Shot {
    const z = THREE.MathUtils.clamp(zoom, this.minZoom, ZOOM_MAX);
    const e = THREE.MathUtils.clamp(el, EL_MIN, EL_MAX);
    return settle(frameAt(p, px, py, this.view, z, az, e), this.view.H);
  }

  /** Arrastra el suelo de un píxel a otro. */
  pan(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const a = this.groundAt(from.x, from.y);
    const b = this.groundAt(to.x, to.y);
    if (!a || !b) return;
    const t = this.shot.target;
    // Cerca del horizonte un píxel son muchas baldosas: se limita el salto.
    const dx = THREE.MathUtils.clamp(a.x - b.x, -3, 3);
    const dz = THREE.MathUtils.clamp(a.z - b.z, -3, 3);
    this.jump({ ...this.shot, target: { x: t.x + dx, y: t.y, z: t.z + dz } });
  }

  /** No deja que la planta se pierda: el centro de la zona libre siempre cae sobre ella. */
  keepInside(area: Area): void {
    const p = this.groundAt(area.left + area.w / 2, area.top + area.h / 2);
    if (!p) return;
    const dx = THREE.MathUtils.clamp(p.x, 0, this.world.w) - p.x;
    const dz = THREE.MathUtils.clamp(p.z, 0, this.world.d) - p.z;
    if (dx === 0 && dz === 0) return;
    const t = this.shot.target;
    this.set({ ...this.shot, target: { x: t.x + dx, y: t.y, z: t.z + dz } });
  }

  private set(s: Shot): void {
    this.shot = s;
    const { dir, right, up } = axes(s.az, s.el);
    const d = this.distance;
    this.right.set(right.x, right.y, right.z);
    this.camera.up.set(up.x, up.y, up.z);
    this.camera.position.set(s.target.x + dir.x * d, s.target.y + dir.y * d, s.target.z + dir.z * d);
    this.camera.lookAt(s.target.x, s.target.y, s.target.z);
    // El plano cercano sigue a la distancia: con un rango fijo (0,5–500) la profundidad pierde precisión
    // y las piezas casi coplanares (remates, sombras de contacto, líneas del suelo) parpadean al mover la cámara.
    const near = Math.max(0.5, d * 0.35);
    const far = d + 400;
    if (near !== this.camera.near || far !== this.camera.far) {
      this.camera.near = near;
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }
}
