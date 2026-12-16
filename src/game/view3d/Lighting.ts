// Iluminación de la planta: sol que recorre el día, luz de cielo, relleno desde la cámara, lámparas de
// noche y ambiente. El ambiente se enfría con los positivos CONOCIDOS, nunca con el estado real.

import * as THREE from 'three';
import type { Daylight } from '../logic/daylight';
import { BG, LAMP_MAT, SCREEN_GLOW_MAT, WINDOW_MAT } from './kit';

const c = (hex: string) => new THREE.Color(hex);
const SKY = { day: c('#fbf9ff'), night: c('#8fa0e6'), warm: c('#ffd9bd'), cold: c('#c3d6ff') };
const GROUND = { day: c('#6f6a8c'), night: c('#37386a') };
const SUN = { day: c('#fff4ea'), night: c('#9fb4ff'), warm: c('#ffb27a'), cold: c('#dfeaff') };
const BACK = { day: c(BG), night: c('#23233c'), noir: c('#14152a') };
const WINDOW = { day: c('#9cc6f2'), night: c('#1b2250'), warm: c('#ffb070') };
const WARM_LAMP = '#ffca7a';
/** De día, la planta se ilumina con fluorescentes fríos; de noche quedan las lámparas cálidas. */
const FLUORESCENT = c('#e9f0ff');

export interface LampSpot {
  x: number;
  z: number;
  r: number;
}

export class Lighting {
  readonly background = new THREE.Color(BG);
  private readonly hemi = new THREE.HemisphereLight('#fbf9ff', '#6f6a8c', 1.4);
  readonly sun = new THREE.DirectionalLight('#fff4ea', 1.55);
  private readonly fill = new THREE.DirectionalLight('#eef0ff', 0.35);
  /** Única lámpara real: está en el control o en la cama enfocada. El resto son charcos pintados. */
  private readonly lamp = new THREE.PointLight(WARM_LAMP, 0, 7, 1.6);
  private readonly lampGoal = new THREE.Vector3();
  private readonly pools: THREE.MeshBasicMaterial;
  private now: Daylight = { day: 1, warm: 0, sweep: 0 };
  private mood = 0;
  private noir = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly size: { w: number; d: number },
    private readonly deskAt: { x: number; z: number },
    lamps: readonly LampSpot[],
  ) {
    const { sun } = this;
    sun.target.position.set(size.w / 2, 0, size.d / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = Math.max(size.w, size.d) * 0.62;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 60 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    this.focusOn(null);
    this.lamp.position.copy(this.lampGoal);
    this.pools = new THREE.MeshBasicMaterial({
      map: poolTexture(),
      color: WARM_LAMP,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const l of lamps) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(l.r * 2, l.r * 2), this.pools);
      m.rotation.x = -Math.PI / 2;
      m.position.set(l.x, 0.01, l.z);
      scene.add(m);
    }
    scene.fog = new THREE.Fog(BG, 60, 160);
    scene.add(this.hemi, sun, sun.target, this.fill, this.fill.target, this.lamp);
  }

  setShadows(on: boolean, size: number): void {
    const { shadow } = this.sun;
    this.sun.castShadow = on;
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
    }
  }

  /** Cama que se ilumina de noche al acercarse a ella. */
  focusOn(p: { x: number; z: number } | null): void {
    const at = p ?? this.deskAt;
    this.lampGoal.set(at.x, 1.65, at.z + (p ? 0.2 : 0.8));
  }

  update(
    dt: number,
    target: { light: Daylight; mood: number; noir: boolean },
    camera: THREE.Camera,
    distance: number,
    instant: boolean,
  ): void {
    const k = instant ? 1 : 1 - Math.exp(-dt * 5);
    const slow = instant ? 1 : 1 - Math.exp(-dt * 1.2);
    const n = this.now;
    n.day += (target.light.day - n.day) * k;
    n.warm += (target.light.warm - n.warm) * k;
    // El sol no da la vuelta de golpe al pasar la medianoche.
    n.sweep += (target.light.sweep - n.sweep) * (instant ? 1 : 1 - Math.exp(-dt * 2));
    this.mood += (target.mood - this.mood) * slow;
    this.noir += ((target.noir ? 1 : 0) - this.noir) * k;
    const { mood, noir } = this;
    const night = 1 - n.day;
    const lit = 1 - noir * 0.74;

    this.hemi.color.lerpColors(SKY.night, SKY.day, n.day).lerp(SKY.warm, n.warm * 0.45);
    this.hemi.color.lerp(FLUORESCENT, n.day * (1 - n.warm) * 0.5);
    this.hemi.color.lerp(SKY.cold, mood * 0.6);
    this.hemi.groundColor.lerpColors(GROUND.night, GROUND.day, n.day);
    this.hemi.intensity = (0.85 + 0.5 * n.day - mood * 0.12) * lit;
    this.sun.color.lerpColors(SUN.night, SUN.day, n.day).lerp(SUN.warm, n.warm * 0.7);
    this.sun.color.lerp(SUN.cold, mood * 0.5);
    this.sun.intensity = (0.5 + 1.1 * n.day) * lit;
    const a = THREE.MathUtils.degToRad(-52 + n.sweep * 24);
    const low = Math.abs(n.sweep);
    this.sun.position.set(
      this.size.w / 2 + Math.sin(a) * (12 + low * 4),
      18 - low * 5,
      this.size.d / 2 + Math.cos(a) * (12 + low * 4),
    );
    this.fill.position.copy(camera.position);
    this.fill.target.position.copy(this.sun.target.position);
    this.fill.intensity = 0.38 * lit;

    const glow = night * (1 - noir * 0.8);
    this.lamp.intensity = 4.4 * glow;
    this.lamp.position.lerp(this.lampGoal, k);
    this.pools.opacity = 0.5 * glow;
    LAMP_MAT.emissiveIntensity = 0.15 + 1.3 * glow;
    SCREEN_GLOW_MAT.opacity = 0.5 * glow;
    // De día no hay halo que dibujar: el material se apaga y sus mallas no cuestan nada.
    SCREEN_GLOW_MAT.visible = glow > 0.02;
    WINDOW_MAT.emissive.lerpColors(WINDOW.night, WINDOW.day, n.day).lerp(WINDOW.warm, n.warm * 0.6);
    WINDOW_MAT.emissiveIntensity = (0.3 + 0.2 * n.warm) * (1 - noir * 0.7);

    this.background.lerpColors(BACK.night, BACK.day, n.day).lerp(BACK.noir, noir);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.background);
    fog.near = distance + 22;
    fog.far = distance + 95;
  }

  /** Cuánto hay que teñir el fondo pintado (no le afectan las luces). */
  tint(out: THREE.Color): void {
    const v = 0.5 + 0.5 * this.now.day;
    out.setRGB(v, v, v + (1 - v) * 0.35).multiplyScalar(1 - this.noir * 0.6);
  }

  dispose(): void {
    this.pools.map?.dispose();
    this.pools.dispose();
    this.sun.shadow.map?.dispose();
  }
}

function poolTexture(): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = 128;
  const g = el.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,0.85)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(el);
}
