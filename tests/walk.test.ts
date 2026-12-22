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
import { cleanHands, hands, handsNote, lastVisited, useAim, visitBed } from '../src/app/walk';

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
