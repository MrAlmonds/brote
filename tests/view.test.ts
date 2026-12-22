import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type BedView, type ObservableEvent } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import * as THREE from 'three';
import { G, box, paint } from '../src/game/view3d/kit';
import { Chibi, HEAD_SCALE, PATIENT_HEAD_SCALE, STAFF_SCALE } from '../src/game/view3d/characters';
import { buildStatic } from '../src/game/view3d/models';
import { findPath, PathCache } from '../src/game/logic/pathfinding';
import { buildLayout } from '../src/game/logic/layout';
import { StaffAgent, TIMING, visitsFromEvents } from '../src/game/logic/agents';
import { STATUS_GLYPHS } from '../src/game/logic/statusGlyphs';
import { bedChips, bedVisual, needsDecision } from '../src/game/logic/bedState';
import { GameClock, MS_PER_TICK } from '../src/app/clock';

const sim = createSim(uciKpc, 11);
const layout = buildLayout(sim.map);

describe('vista 3D: kit y modelos', () => {
  it('cada estado conocido tiene símbolo y color propios, los mismos en la planta y en la leyenda', () => {
    const states = ['unknown', 'negative', 'colonized', 'infected', 'pending'] as const;
    expect(new Set(states.map((s) => STATUS_GLYPHS[s].d)).size).toBe(states.length);
    expect(new Set(states.map((s) => STATUS_GLYPHS[s].color)).size).toBe(states.length);
  });

  it('cada pieza se pinta con un degradado vertical: claro arriba, oscuro abajo', () => {
    const geo = paint(box(1, 1, 1), G.lav);
    const pos = geo.attributes.position!;
    const col = geo.attributes.color!;
    const top = new THREE.Color(G.lav[0]);
    const bottom = new THREE.Color(G.lav[1]);
    for (let i = 0; i < pos.count; i++) {
      const target = pos.getY(i) > 0.499 ? top : pos.getY(i) < -0.499 ? bottom : null;
      if (target) expect(col.getX(i)).toBeCloseTo(target.r, 5);
    }
  });

  it('los personajes son chibi: ~0,8 de alto y el cráneo ronda el 48 % de la altura', () => {
    for (const role of ['nurse', 'aux', 'doctor', 'cleaner'] as const) {
      const c = new Chibi(role, 0);
      c.update('stand', 0, 0, 0, true);
      c.root.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(c.root, true);
      const h = bb.max.y - bb.min.y;
      expect(h).toBeGreaterThan(0.72);
      expect(h).toBeLessThan(0.9);
    }
    // Cráneo respecto al cuerpo sin pelo ni gorro (piernas 0,2 + torso 0,24 − 0,05 de hombros bajo la cabeza):
    // entre el 45 % y el 50 %, y no el ~60 % de antes.
    const skull = 0.42 * HEAD_SCALE;
    expect(skull / (0.39 + skull)).toBeGreaterThan(0.45);
    expect(skull / (0.39 + skull)).toBeLessThan(0.5);
  });

  it('el paciente tumbado y el personal comparten cabeza: el mismo tamaño aparente', () => {
    const staffHead = HEAD_SCALE * STAFF_SCALE;
    expect(PATIENT_HEAD_SCALE / staffHead).toBeGreaterThan(0.85);
    expect(PATIENT_HEAD_SCALE / staffHead).toBeLessThan(1.05);
    // Y la cabeza del personal ya no es el chibi extremo de antes (60 %).
    expect(HEAD_SCALE).toBeLessThan(0.9);
    expect(HEAD_SCALE).toBeGreaterThan(0.7);
  });

  it('el plano 3D cubre el mapa entero y nada queda fuera', () => {
    const { group: g, walls } = buildStatic(sim.map, layout);
    g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g);
    expect(bb.min.x).toBeGreaterThanOrEqual(-0.5);
    expect(bb.min.z).toBeGreaterThanOrEqual(-0.5);
    expect(bb.max.x).toBeLessThanOrEqual(sim.map.width + 0.5);
    expect(bb.max.z).toBeLessThanOrEqual(sim.map.height + 0.5);
    expect(bb.max.y).toBeLessThan(1.2);
    expect(new Set(walls.map((w) => w.side)).size).toBe(6);
  });
});

describe('plano y rutas', () => {
  it('A* encuentra el camino más corto y no atraviesa paredes', () => {
    const w = [
      [true, true, true],
      [false, false, true],
      [true, true, true],
    ];
    const p = findPath(w, { x: 0, y: 0 }, { x: 0, y: 2 })!;
    expect(p).toHaveLength(7);
    for (const q of p) expect(w[q.y]![q.x]).toBe(true);
    expect(findPath(w, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeNull();
  });

  it('cada cama tiene un sitio al lado, en su habitación y accesible desde la entrada', () => {
    const paths = new PathCache(layout.walkable);
    expect(layout.beds).toHaveLength(12);
    for (const b of layout.beds) {
      expect(layout.walkable[b.side.y]![b.side.x], b.id).toBe(true);
      expect(layout.roomAt[b.side.y]![b.side.x], b.id).toBe(b.roomId);
      expect(Math.abs(b.side.x - b.x) + Math.abs(b.side.y - b.y)).toBeLessThanOrEqual(2);
      expect(paths.get(layout.entrance, b.side), b.id).not.toBeNull();
    }
  });

  it('los boxes individuales tienen puerta y la sala abierta no', () => {
    for (const b of layout.beds) {
      const kind = sim.map.rooms.find((r) => r.id === b.roomId)!.kind;
      if (kind === 'single') expect(b.door, b.id).not.toBeNull();
      else expect(b.door).toBeNull();
    }
  });
});

describe('animación del personal', () => {
  const day = createSim(uciKpc, 3);
  day.run(TICKS_PER_DAY + 10);
  const v = day.getView();

  it('cada contacto visible se convierte en una visita, con su higiene de manos', () => {
    const visits = visitsFromEvents(v.events, v.beds, v.staff);
    const contacts = v.events.filter((e) => e.type === 'contact').length;
    const hygiene = v.events.filter((e) => e.type === 'handHygiene').length;
    const all = [...visits.values()].flat().filter((x) => x.kind === 'care');
    expect(all).toHaveLength(contacts);
    const marked = all.reduce((s, x) => s + Number(x.hygieneBefore) + Number(x.hygieneAfter), 0);
    expect(marked).toBe(hygiene);
  });

  it('la bata depende de las precauciones de contacto conocidas de la cama', () => {
    const beds = v.beds.map((b) =>
      b.patient ? { ...b, patient: { ...b.patient, precautions: { contact: true, isolation: false } } } : b,
    ) as BedView[];
    const target = beds.find((b) => b.patient)!;
    const events: ObservableEvent[] = [
      { type: 'contact', tick: 1, staffId: 'N1-1', bedId: target.id, order: 0 },
    ];
    expect(visitsFromEvents(events, beds, v.staff).get('N1-1')![0]!.gown).toBe(true);
  });

  it('un agente va hasta la cama, atiende (con higiene si la hubo) y vuelve a su sitio', () => {
    const ctx = { layout, paths: new PathCache(layout.walkable) };
    const bed = layout.beds[0]!;
    const idle = layout.idleSpots[0]!;
    const a = new StaffAgent('x', 'nurse', 0, idle, idle);
    a.enqueue([{ bedId: bed.id, kind: 'care', hygieneBefore: true, hygieneAfter: false, gown: true }]);
    const poses = new Set<string>();
    let atBed = false;
    let gownSeen = false;
    for (let i = 0; i < 400; i++) {
      a.update(0.05, ctx);
      poses.add(a.pose);
      if (a.tile.x === bed.side.x && a.tile.y === bed.side.y) atBed = true;
      if (a.gown) gownSeen = true;
      if (a.gownAmount > 0 && a.gownAmount < 1) expect(a.pose).toBe('dress');
      if (a.pose === 'care') expect(a.gownAmount).toBe(1);
    }
    expect(poses).toContain('dress');
    expect(a.gownAmount).toBe(0);
    expect(atBed).toBe(true);
    expect(poses).toContain('walk');
    expect(poses).toContain('rub');
    expect(poses).toContain('care');
    expect(gownSeen).toBe(true);
    expect(a.rubCount).toBe(1);
    expect(a.tile).toEqual(idle);
    expect(a.gown).toBe(false);
  });

  it('la cola solo guarda las visitas más recientes', () => {
    const a = new StaffAgent('x', 'aux', 0, layout.entrance, layout.idleSpots[0]!);
    const v0 = {
      bedId: 'B01',
      kind: 'care' as const,
      hygieneBefore: false,
      hygieneAfter: false,
      gown: false,
    };
    a.enqueue([v0, v0, v0, v0, v0]);
    expect(a.queued).toBe(TIMING.maxQueue);
  });
});

describe('estado visible de la cama', () => {
  it('sale de lo conocido: sin cribar hasta que hay resultado, aunque el paciente sea portador', () => {
    const s = createSim(uciKpc, 21);
    s.run(10 * TICKS_PER_DAY);
    const v = s.getView();
    for (const b of v.beds) {
      const vis = bedVisual(b, 'kpc');
      if (!b.patient) expect(['empty', 'closed']).toContain(vis.state);
      else expect(vis.state).toBe(b.patient.known.kpc ?? 'unknown');
    }
    // Sin cribado al ingreso, los portadores importados no se ven (la verdad no llega a la vista).
    const truthCarriers = Object.values(s.getTruth().patients).filter((p) =>
      ['C', 'I'].includes(p.carriage.kpc!.status),
    ).length;
    const knownCarriers = v.beds.filter((b) =>
      ['colonized', 'infected'].includes(bedVisual(b, 'kpc').state),
    ).length;
    expect(knownCarriers).toBeLessThanOrEqual(truthCarriers);
  });
});

describe('reloj de juego', () => {
  it('a ×1 un día dura ~48 s, a ×2 ~12 s y a ×4 ~6 s; la pausa detiene', () => {
    let ticks = 0;
    const c = new GameClock(() => {
      ticks++;
      return true;
    });
    let now = 0;
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 16) c.frame((now += 16));
    };
    c.frame(now);
    run(48_000);
    expect(ticks).toBeGreaterThanOrEqual(23);
    expect(ticks).toBeLessThanOrEqual(25);
    ticks = 0;
    c.setSpeed(2);
    run(12_000);
    expect(ticks).toBeGreaterThanOrEqual(23);
    expect(ticks).toBeLessThanOrEqual(25);
    ticks = 0;
    c.setSpeed(4);
    run(24_000);
    expect(ticks).toBeGreaterThanOrEqual(94);
    ticks = 0;
    c.togglePause();
    run(5_000);
    expect(ticks).toBe(0);
    expect(MS_PER_TICK).toBeCloseTo(1_000);
  });

  it('se para sola cuando la partida termina', () => {
    let n = 0;
    const c = new GameClock(() => ++n < 3);
    let now = 0;
    c.frame(now);
    for (let i = 0; i < 800; i++) c.frame((now += 16));
    expect(n).toBe(3);
    expect(c.paused).toBe(true);
  });
});

describe('chapas de las camas', () => {
  it('en grande solo van los positivos y lo que pide una decisión', () => {
    const quiet = (state: 'unknown' | 'negative' | 'closed', pending = false) =>
      bedChips({ state, pending }, false);
    expect(quiet('negative', true)).toEqual({ main: 'negative', corner: null, loud: false });
    expect(quiet('unknown', true)).toEqual({ main: 'pending', corner: null, loud: false });
    expect(quiet('closed').loud).toBe(false);
    expect(bedChips({ state: 'colonized', pending: true }, false)).toEqual({
      main: 'colonized',
      corner: 'pending',
      loud: true,
    });
    expect(bedChips({ state: 'infected', pending: true }, true).corner).toBe('act');
    expect(bedChips({ state: 'unknown', pending: false }, true)).toEqual({
      main: 'act',
      corner: 'unknown',
      loud: true,
    });
    expect(bedChips({ state: 'empty', pending: false }, false).main).toBeNull();
  });

  it('un positivo pide decisión hasta que lleva precauciones; un empeoramiento, hasta que se escala', () => {
    const bed = structuredClone(sim.getView().beds.find((b) => b.patient)!);
    const p = bed.patient!;
    Object.assign(p, { deteriorating: false, escalated: false, lines: null });
    p.precautions = { contact: false, isolation: false };
    p.known.kpc = 'unknown';
    expect(needsDecision(bed, 'kpc')).toBe(false);
    p.known.kpc = 'colonized';
    expect(needsDecision(bed, 'kpc')).toBe(true);
    p.precautions.contact = true;
    expect(needsDecision(bed, 'kpc')).toBe(false);
    p.deteriorating = true;
    expect(needsDecision(bed, 'kpc')).toBe(true);
    p.escalated = true;
    expect(needsDecision(bed, 'kpc')).toBe(false);
  });
});
