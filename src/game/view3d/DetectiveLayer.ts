// Visión de investigador: dibuja sobre la planta a oscuras los vínculos CONOCIDOS entre pacientes
// (logic/investigation.ts). Cada tipo tiene forma propia, no solo color: contactos en arcos de guiones,
// clones en arcos macizos con su letra y el recorrido del paciente en línea por el suelo.

import * as THREE from 'three';
import type { Findings } from '../logic/investigation';
import type { Layout } from '../logic/layout';
import { DETECTIVE_COLORS as C } from '../logic/statusGlyphs';

export class DetectiveLayer {
  readonly group = new THREE.Group();
  private readonly dash = dashTexture();
  private readonly letters = new Map<string, THREE.SpriteMaterial>();
  private readonly contact: THREE.MeshBasicMaterial;
  private readonly clone: THREE.MeshBasicMaterial;
  private readonly route: THREE.MeshBasicMaterial;
  private readonly beam: THREE.MeshBasicMaterial;
  private key = '';

  constructor(private readonly layout: Layout) {
    const base = { transparent: true, depthTest: false, depthWrite: false, fog: false } as const;
    this.contact = new THREE.MeshBasicMaterial({ ...base, color: C.contact, map: this.dash });
    this.clone = new THREE.MeshBasicMaterial({ ...base, color: C.clone, opacity: 0.95 });
    this.route = new THREE.MeshBasicMaterial({ ...base, color: C.route, map: this.dash });
    this.beam = new THREE.MeshBasicMaterial({
      ...base,
      color: C.positive,
      vertexColors: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.group.visible = false;
  }

  update(f: Findings | null, t: number, still: boolean): void {
    this.group.visible = f !== null;
    if (!f) return;
    const key = JSON.stringify(f);
    if (key !== this.key) {
      this.key = key;
      this.rebuild(f);
    }
    if (!still) this.dash.offset.x = -t * 0.9;
  }

  dispose(): void {
    this.clear();
    this.dash.dispose();
    for (const m of this.letters.values()) {
      m.map?.dispose();
      m.dispose();
    }
    for (const m of [this.contact, this.clone, this.route, this.beam]) m.dispose();
  }

  private clear(): void {
    for (const o of [...this.group.children]) {
      (o as THREE.Mesh).geometry?.dispose?.();
      o.removeFromParent();
    }
  }

  private at(bedId: string, y: number): THREE.Vector3 {
    const b = this.layout.bedById.get(bedId)!;
    return new THREE.Vector3(b.x + 0.5, y, b.y + 0.5);
  }

  private add(o: THREE.Object3D, order: number): void {
    o.layers.set(1);
    o.renderOrder = order;
    this.group.add(o);
  }

  private arc(a: string, b: string, radius: number, lift: number, m: THREE.Material, order: number): void {
    const [p, q] = [this.at(a, 0.6), this.at(b, 0.6)];
    const len = p.distanceTo(q);
    const mid = p.clone().lerp(q, 0.5);
    mid.y += lift + len * 0.22;
    const curve = new THREE.QuadraticBezierCurve3(p, mid, q);
    const geo = new THREE.TubeGeometry(curve, 28, radius, 6);
    scaleU(geo, len * 1.1);
    this.add(new THREE.Mesh(geo, m), order);
  }

  private rebuild(f: Findings): void {
    this.clear();
    for (const id of f.positives) {
      const beam = new THREE.Mesh(beamGeometry(), this.beam);
      beam.position.copy(this.at(id, 0));
      this.add(beam, 4);
    }
    const max = Math.max(1, ...f.links.map((l) => l.count));
    for (const l of f.links) this.arc(l.a, l.b, 0.03 + 0.06 * (l.count / max), 0.3, this.contact, 5);
    for (const c of f.clusters) {
      for (let i = 1; i < c.beds.length; i++) this.arc(c.beds[i - 1]!, c.beds[i]!, 0.06, 0.9, this.clone, 6);
      for (const id of c.beds) {
        const s = new THREE.Sprite(this.letter(c.label));
        s.position.copy(this.at(id, 1.75));
        s.scale.setScalar(0.85);
        this.add(s, 12);
      }
    }
    const route = f.focus?.route ?? [];
    for (let i = 1; i < route.length; i++) {
      const [p, q] = [this.at(route[i - 1]!, 0.08), this.at(route[i]!, 0.08)];
      const geo = new THREE.TubeGeometry(new THREE.LineCurve3(p, q), 1, 0.07, 6);
      scaleU(geo, p.distanceTo(q) * 1.1);
      this.add(new THREE.Mesh(geo, this.route), 5);
    }
  }

  /** Chapa con la letra del clon. */
  private letter(label: string): THREE.SpriteMaterial {
    let m = this.letters.get(label);
    if (!m) {
      const el = document.createElement('canvas');
      el.width = el.height = 128;
      const g = el.getContext('2d')!;
      g.fillStyle = C.clone;
      g.beginPath();
      g.roundRect(8, 8, 112, 112, 30);
      g.fill();
      g.fillStyle = '#2e2b45';
      g.font = `900 ${label.length > 1 ? 58 : 84}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, 64, 69);
      const map = new THREE.CanvasTexture(el);
      map.colorSpace = THREE.SRGBColorSpace;
      m = new THREE.SpriteMaterial({ map, depthTest: false, fog: false });
      this.letters.set(label, m);
    }
    return m;
  }
}

/** Repite los guiones según el largo del arco, para que todos midan lo mismo. */
function scaleU(geo: THREE.BufferGeometry, k: number): void {
  const uv = geo.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * k);
}

function dashTexture(): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = 64;
  el.height = 4;
  const g = el.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(0, 0, 64, 4);
  g.fillStyle = '#ffffff';
  g.fillRect(6, 0, 36, 4);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Haz de luz vertical que se desvanece hacia arriba. */
function beamGeometry(): THREE.BufferGeometry {
  const H = 3.2;
  const geo = new THREE.CylinderGeometry(0.5, 0.62, H, 20, 1, true);
  geo.translate(0, H / 2, 0);
  const pos = geo.attributes.position!;
  const col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) col.set([1, 1, 1, pos.getY(i) > H / 2 ? 0 : 0.5], i * 4);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return geo;
}
