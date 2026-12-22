// El recorrido a pie: higiene de manos de quien visita y qué hace cada cosa que se tiene delante.

import { beforeEach, describe, expect, it, vi } from 'vitest';

// La capa de la aplicación mira el documento al cargar: aquí basta con uno de mentira.
vi.hoisted(() => {
  const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
  Object.assign(globalThis, {
    document: { ...quiet, documentElement: {}, hidden: false },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => undefined,
  });
});

import {
  activeTab,
  floorView,
  getSession,
  selectedBed,
  sheetOpen,
  startSession,
  view,
  walkAim,
} from '../src/app/store';
import { bedBySink, findMark, lamp, lightLamp, recentCleaning, settleLamp } from '../src/app/tools';
import {
  canCoach,
  cleanHands,
  hands,
  handsNote,
  lastVisited,
  toggleLamp,
  useAim,
  visitBed,
} from '../src/app/walk';

const firstBed = () => view.value!.beds.find((b) => b.patient)!.id;

describe('las manos de quien recorre la planta', () => {
  beforeEach(() => {
    startSession('geriatria-cdiff', 5);
    hands.value = 'clean';
    lastVisited.value = null;
    selectedBed.value = null;
  });

  it('visitar a un paciente las ensucia y el gel las limpia', () => {
    visitBed(firstBed());
    expect(selectedBed.value).toBe(firstBed());
    expect(hands.value).toBe('used');
    cleanHands('gel');
    expect(hands.value).toBe('clean');
    expect(handsNote.value).toBe('done');
    expect(lastVisited.value).toBeNull();
  });

  it('tras un caso conocido de C. difficile el gel no basta: hace falta el lavabo', () => {
    const { sim } = getSession();
    const id = firstBed();
    const patient = view.value!.beds.find((b) => b.id === id)!.patient!.id;
    // Conocido, no solo real: lo que se sabe es lo que cambia la visita.
    sim.state.lab.known[patient]!.status.cdiff = 'infected';
    floorView.value = view.value = sim.getView();
    visitBed(id);
    expect(hands.value).toBe('spores');
    cleanHands('gel');
    expect(hands.value).toBe('spores');
    expect(handsNote.value).toBe('spores');
    cleanHands('sink');
    expect(hands.value).toBe('clean');
  });

  it('nada de esto toca la partida', () => {
    const { sim } = getSession();
    const before = JSON.stringify(sim.state);
    visitBed(firstBed());
    cleanHands('gel');
    expect(JSON.stringify(sim.state)).toBe(before);
  });
});

describe('usar lo que se tiene delante', () => {
  beforeEach(() => {
    startSession('uci-kpc', 5);
    selectedBed.value = null;
    sheetOpen.value = false;
  });

  it('la cama abre su ficha y la pizarra, la lista de camas', () => {
    walkAim.value = `bed:${firstBed()}`;
    useAim();
    expect(selectedBed.value).toBe(firstBed());
    walkAim.value = 'board';
    useAim();
    expect(activeTab.value).toBe('ward');
    expect(sheetOpen.value).toBe(true);
  });

  it('sin nada delante no pasa nada', () => {
    walkAim.value = '';
    useAim();
    expect(selectedBed.value).toBeNull();
  });
});

/** Avanza hasta que haya una cama recién limpiada que cumpla lo que se pide y devuelve cuál. */
function cleanedBed(ok: (missed: readonly string[]) => boolean = () => true): string {
  const { sim, clock } = getSession();
  if (!clock.paused) clock.togglePause();
  for (let i = 0; i < 24 * 20; i++) {
    const v = view.value!;
    for (const b of v.beds)
      if (b.terminal?.checkable && ok(sim.state.bedside.terminal[b.id]!.missed)) return b.id;
    clock.advance();
  }
  throw new Error('no se ha limpiado ninguna cama');
}

describe('la linterna, a pie', () => {
  beforeEach(() => {
    startSession('uci-kpc', 5);
    lamp.value = null;
    selectedBed.value = null;
  });

  it('se enciende sobre una cama recién limpia, gasta una hora y las marcas se van encontrando', () => {
    const id = cleanedBed((m) => m.length >= 2);
    const { tick } = view.value!;
    walkAim.value = `bed:${id}`;
    toggleLamp();
    expect(view.value!.tick).toBe(tick + 1);
    settleLamp(view.value!);
    const { marks } = lamp.value!;
    expect(marks!.length).toBeGreaterThanOrEqual(2);
    expect(marks).toEqual(view.value!.beds.find((b) => b.id === id)!.terminal!.missed);

    expect(findMark('lo que no brilla')).toBeNull();
    expect(findMark(marks![0]!)).toBeCloseTo(1 / marks!.length, 9);
    // La misma marca no cuenta dos veces.
    expect(findMark(marks![0]!)).toBeNull();
    marks!.slice(1).forEach(findMark);
    expect(lamp.value!.found).toHaveLength(marks!.length);
    expect(recentCleaning(view.value!)).toMatchObject({ checks: 1 });
    // F, con la linterna encendida, la guarda: no abre la ficha.
    useAim();
    expect(lamp.value).toBeNull();
    expect(selectedBed.value).toBeNull();
  });

  it('no se enciende donde no hay nada que mirar', () => {
    const none = view.value!.beds.find((b) => !b.terminal?.checkable)!.id;
    toggleLamp(none);
    expect(lamp.value).toBeNull();
  });

  it('si la comprobación no puede ser, se apaga sola', () => {
    const id = cleanedBed();
    getSession().sim.state.meters.pciHours = 0;
    lightLamp(id);
    settleLamp(view.value!);
    expect(lamp.value).toBeNull();
    expect(view.value!.bedside.checks).toHaveLength(0);
  });
});

describe('el personal y el lavabo, a pie', () => {
  beforeEach(() => {
    startSession('uci-kpc', 5);
    lamp.value = null;
    const { clock } = getSession();
    if (!clock.paused) clock.togglePause();
  });

  it('se acompaña a quien se tiene delante, de uno en uno y no dos veces el mismo día', () => {
    const [who, other] = view.value!.staff.filter((s) => s.role === 'nurse');
    expect(canCoach(view.value!, who!)).toBe(true);
    walkAim.value = `staff:${who!.id}`;
    useAim();
    expect(view.value!.bedside.watching?.staffId ?? view.value!.bedside.sessions[0]?.staffId).toBe(who!.id);
    if (view.value!.bedside.watching) expect(canCoach(view.value!, other!)).toBe(false);
    for (let i = 0; i < 10 && view.value!.bedside.watching; i++) getSession().clock.advance();
    expect(view.value!.bedside.sessions).toHaveLength(1);
    expect(canCoach(view.value!, who!)).toBe(false);
    expect(canCoach(view.value!, other!)).toBe(true);
  });

  it('a limpieza no se la acompaña: para eso está la linterna', () => {
    // De noche no hay nadie de limpieza: se espera al turno de mañana.
    for (let i = 0; i < 10; i++) getSession().clock.advance();
    const cleaner = view.value!.staff.find((s) => s.role === 'cleaner')!;
    expect(canCoach(view.value!, cleaner)).toBe(false);
  });

  it('el hisopo de un lavabo va a nombre de una cama de su habitación', () => {
    const { map } = getSession().sim.units['uci-kpc']!;
    for (const room of map.rooms)
      for (const s of room.sinks) {
        const bed = bedBySink(`sink:${s.x},${s.y}`);
        if (room.bedIds.length === 0) expect(bed).toBeNull();
        else expect(room.bedIds).toContain(bed);
      }
    expect(bedBySink('sink:-1,-1')).toBeNull();
  });
});
