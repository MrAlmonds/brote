import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type BedView, type ObservableEvent } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { buildCatalog, STAFF_DIRS, STAFF_ROLES, STAFF_VARIANTS, staffKey } from '../src/game/sprites/defs';
import { PALETTE } from '../src/game/sprites/palette';
import { rasterize, validateSprite } from '../src/game/sprites/raster';
import { ProceduralSprites } from '../src/game/sprites/source';
import { findPath, PathCache } from '../src/game/logic/pathfinding';
import { buildLayout } from '../src/game/logic/layout';
import { StaffAgent, TIMING, visitsFromEvents } from '../src/game/logic/agents';
import { bedVisual } from '../src/game/logic/bedState';
import { GameClock, MS_PER_TICK } from '../src/app/clock';

const sim = createSim(uciKpc, 11);
const layout = buildLayout(sim.map);

describe('sprites generados por código', () => {
  const catalog = buildCatalog();

  it('la paleta tiene entre 16 y 32 colores distintos', () => {
    const colors = new Set(Object.values(PALETTE));
    expect(colors.size).toBeGreaterThanOrEqual(16);
    expect(colors.size).toBeLessThanOrEqual(32);
  });

  it('todas las matrices tienen el tamaño declarado y solo colores de la paleta', () => {
    for (const [key, s] of Object.entries(catalog)) {
      expect(() => validateSprite(key, s)).not.toThrow();
      for (const pk of Object.values(s.map)) expect(PALETTE[pk], `${key}: ${pk}`).toBeDefined();
    }
  });

  it('hay sprite para cada rol, variante, bata, dirección y frame (4 direcciones, 3 frames)', () => {
    for (const role of STAFF_ROLES)
      for (let v = 0; v < STAFF_VARIANTS; v++)
        for (const gown of [false, true]) {
          for (const dir of STAFF_DIRS)
            for (let f = 0; f < 3; f++) expect(catalog[staffKey(role, v, gown, dir, f)]).toBeDefined();
          expect(catalog[staffKey(role, v, gown, 'rub', 0)]).toBeDefined();
        }
  });

  it('los uniformes de cada rol se distinguen', () => {
    const uniform = (role: (typeof STAFF_ROLES)[number]) =>
      catalog[staffKey(role, 0, false, 'down', 0)]!.map.u;
    expect(new Set(STAFF_ROLES.map(uniform)).size).toBe(STAFF_ROLES.length);
  });

  it('el rasterizado produce RGBA con transparencia', () => {
    const img = rasterize('badge-negative', catalog['badge-negative']!);
    expect(img.data.length).toBe(7 * 7 * 4);
    const bed = rasterize('bed', catalog['bed']!);
    expect(bed.data[3]).toBe(0); // esquina transparente
    expect(new ProceduralSprites().images().length).toBe(Object.keys(catalog).length);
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
    }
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
  it('a ×1 un día dura ~10 s; ×4 va cuatro veces más rápido; la pausa detiene', () => {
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
    run(10_000);
    expect(ticks).toBeGreaterThanOrEqual(23);
    expect(ticks).toBeLessThanOrEqual(25);
    ticks = 0;
    c.setSpeed(4);
    run(10_000);
    expect(ticks).toBeGreaterThanOrEqual(94);
    ticks = 0;
    c.togglePause();
    run(5_000);
    expect(ticks).toBe(0);
    expect(MS_PER_TICK).toBeCloseTo(10_000 / 24);
  });

  it('se para sola cuando la partida termina', () => {
    let n = 0;
    const c = new GameClock(() => ++n < 3);
    let now = 0;
    c.frame(now);
    for (let i = 0; i < 400; i++) c.frame((now += 16));
    expect(n).toBe(3);
    expect(c.paused).toBe(true);
  });
});
