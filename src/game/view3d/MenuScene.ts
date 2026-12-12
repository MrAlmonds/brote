// Diorama del menú: un box con su paciente y el equipo, hecho con las mismas piezas que la planta.
// Es decorativo: no lee el estado del juego.

import * as THREE from 'three';
import { prefersReducedMotion } from '../keyboard';
import { Chibi, type ChibiPose } from './characters';
import { G, bake, block, disposeTree } from './kit';
import { MonitorScreen, buildBed, dripStand, headwall, iconSprite, plant, windowPane } from './models';

const AZ = THREE.MathUtils.degToRad(32);
const EL = THREE.MathUtils.degToRad(26);
/** Caja del mundo que debe caber en el lienzo (ancho × alto en pantalla). */
const VIEW_W = 6.6;
const VIEW_H = 4.5;

interface Actor {
  chibi: Chibi;
  pose: ChibiPose;
  yaw: number;
}

export class MenuScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private readonly screen = new MonitorScreen();
  private readonly actors: Actor[] = [];
  private readonly badge = iconSprite('unknown', 0.62);
  private readonly still = prefersReducedMotion();
  private readonly ro: ResizeObserver;
  private raf = 0;
  private last = 0;

  constructor(private readonly parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const el = this.renderer.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%';
    el.setAttribute('aria-hidden', 'true');
    parent.appendChild(el);

    this.scene.add(new THREE.HemisphereLight('#fbf9ff', '#6f6a8c', 1.6));
    const sun = new THREE.DirectionalLight('#fff4ea', 1.6);
    sun.position.set(-4, 8, 6);
    sun.target.position.set(2.5, 0, 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 24 });
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    this.scene.add(sun, sun.target);
    this.build();

    const target = new THREE.Vector3(2.55, 0.55, 2.05);
    const dir = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
    this.camera.position.copy(target).addScaledVector(dir, 20);
    this.camera.lookAt(target);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(parent);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    disposeTree(this.scene);
    this.screen.texture.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private build(): void {
    const set = new THREE.Group();
    this.scene.add(set);
    // Suelo en ajedrez sobre un zócalo y dos paredes al fondo.
    block(set, 5.3, 0.26, 4.1, G.lavD, 2.5, -0.17, 2.1, 0.1);
    for (let x = 0; x < 5; x++)
      for (let z = 0; z < 4; z++)
        block(set, 1, 0.05, 1, (x + z) % 2 ? '#bec3e2' : '#c9cdea', x + 0.5, -0.025, z + 0.6, 0);
    block(set, 5.2, 0.95, 0.3, G.lav, 2.5, 0.47, 0.5, 0.04);
    block(set, 5.26, 0.07, 0.36, ['#e4e2f4', '#cfcce6'], 2.5, 0.96, 0.5, 0.025);
    block(set, 0.3, 0.95, 3.6, G.lav, 0.05, 0.47, 2.2, 0.04);
    block(set, 0.36, 0.07, 3.66, ['#e4e2f4', '#cfcce6'], 0.05, 0.96, 2.2, 0.025);
    headwall(set, 1.7);
    windowPane(set, 3.1);
    windowPane(set, 4.1);
    dripStand(set, 2.35, 1.0);
    plant(set, 4.65, 1.05, 0);
    plant(set, 0.55, 3.65, 2);

    const bed = buildBed(
      { id: 'a', roomId: 'menu', x: 0, y: 0, headDown: false, side: { x: 1, y: 0 }, door: null },
      { tiles: [['floor', 'floor']] },
      this.screen,
    );
    bed.root.position.set(1.7, 0, 1.35);
    bed.root.scale.setScalar(1.25);
    bed.monitor.rotation.y = AZ;
    bed.vent.visible = false;
    bed.cart.visible = false;
    this.scene.add(bed.root);
    bake(set);

    this.badge.position.set(1.7, 1.55, 1.35);
    this.scene.add(this.badge);

    const add = (
      role: ConstructorParameters<typeof Chibi>[0],
      variant: number,
      x: number,
      z: number,
      yaw: number,
      pose: ChibiPose,
    ) => {
      const chibi = new Chibi(role, variant);
      chibi.root.scale.setScalar(1.45);
      chibi.root.position.set(x, 0, z);
      this.scene.add(chibi.root);
      this.actors.push({ chibi, pose, yaw });
    };
    add('nurse', 0, 2.75, 1.5, 0.35, 'rub');
    add('doctor', 2, 0.85, 2.75, 0.8, 'stand');
    add('cleaner', 1, 4.3, 2.75, 0.2, 'stand');
    add('aux', 5, 2.5, 3.4, 0.5, 'stand');
  }

  private resize(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    const k = Math.max(VIEW_W / w, VIEW_H / h) / 2;
    Object.assign(this.camera, { left: -w * k, right: w * k, top: h * k, bottom: -h * k });
    this.camera.updateProjectionMatrix();
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = now / 1000;
    for (const a of this.actors) a.chibi.update(a.pose, t, a.yaw, this.still ? 1 : dt, this.still);
    this.badge.position.y = 1.55 + (this.still ? 0 : Math.sin(t * 2.4) * 0.04);
    this.screen.draw(this.still ? 0 : t);
    this.renderer.render(this.scene, this.camera);
  };
}
