import { describe, expect, it } from 'vitest';
import { buildDebrief, createSim, TICKS_PER_DAY, type Action } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { CHARACTER_IDS, EVENT_SPEAKERS } from '../src/scenarios/uci-kpc/characters';
import { EVENT_SPECS } from '../src/engine';
import * as THREE from 'three';
import { PORTRAIT_LOOKS, buildBust } from '../src/game/view3d/portraits';
import { CARD_IDS, exportSummary, pickLessons, usedCards } from '../src/ui/debriefData';
import { parseSeed } from '../src/ui/seed';
import { stepDue, TUTORIAL_STEPS } from '../src/ui/tutorialSteps';
import { spreadLabels } from '../src/ui/charts/scale';
import { dictionaries } from '../src/i18n';

describe('personajes', () => {
  it('cada personaje tiene retrato válido, nombre y cargo en los tres idiomas', () => {
    for (const id of CHARACTER_IDS) {
      const look = PORTRAIT_LOOKS[id];
      expect(look, id).toBeDefined();
      // El busto cabe en el encuadre del retrato: cabeza centrada y hombros por debajo.
      const bb = new THREE.Box3().setFromObject(buildBust(look!));
      expect(bb.max.y, id).toBeLessThan(0.36);
      expect(bb.min.y, id).toBeLessThan(-0.4);
      for (const dict of Object.values(dictionaries)) {
        const c = (dict as { characters: Record<string, { name: string; role: string }> }).characters[id];
        expect(c?.name, id).toBeTruthy();
        expect(c?.role, id).toBeTruthy();
      }
    }
  });

  it('cada evento del motor tiene quien lo presente', () => {
    for (const id of Object.keys(EVENT_SPECS)) expect(EVENT_SPEAKERS[id], id).toBeDefined();
  });
});

describe('semilla del menú', () => {
  it('vacía → aleatoria; entero de 32 bits → válida; lo demás → inválida', () => {
    expect(parseSeed('')).toBeNull();
    expect(parseSeed(' 42 ')).toBe(42);
    expect(parseSeed('4294967295')).toBe(4294967295);
    expect(parseSeed('4294967296')).toBe('invalid');
    expect(parseSeed('-1')).toBe('invalid');
    expect(parseSeed('1.5')).toBe('invalid');
    expect(parseSeed('abc')).toBe('invalid');
  });
});

describe('tutorial', () => {
  it('los pasos van en orden y caben en los tres primeros días', () => {
    for (let i = 1; i < TUTORIAL_STEPS.length; i++)
      expect(TUTORIAL_STEPS[i]!.tick).toBeGreaterThanOrEqual(TUTORIAL_STEPS[i - 1]!.tick);
    expect(TUTORIAL_STEPS.at(-1)!.tick).toBeLessThan(3 * TICKS_PER_DAY);
  });

  it('un paso no aparece antes de su hora ni encima de un aviso', () => {
    const late = TUTORIAL_STEPS.findIndex((s) => s.tick > 0);
    expect(stepDue(late, 0, false)).toBe(false);
    expect(stepDue(late, TUTORIAL_STEPS[late]!.tick, false)).toBe(true);
    expect(stepDue(late, TUTORIAL_STEPS[late]!.tick, true)).toBe(false);
    expect(stepDue(TUTORIAL_STEPS.length, 9999, false)).toBe(false);
  });
});

describe('etiquetas finales de las líneas', () => {
  it('se separan como mínimo el hueco pedido y conservan el orden', () => {
    const out = spreadLabels([50, 52, 100, 51], 10);
    const sorted = [...out].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]! - sorted[i - 1]!).toBeGreaterThanOrEqual(10);
    expect(out[2]).toBe(100);
  });
});

describe('informe final', () => {
  const sim = createSim(uciKpc, 9);
  const plan: Action[] = [
    { type: 'setAdmissionScreening', enabled: true },
    { type: 'hygieneCampaign' },
    { type: 'setBundle', bundle: 'cvc', enabled: true },
  ];
  for (const a of plan) sim.dispatch(a);
  sim.run(TICKS_PER_DAY * 28);
  const d = buildDebrief(sim, { withExpert: true });

  it('las medidas usadas salen de las decisiones aceptadas', () => {
    const used = usedCards(d.decisions);
    expect(used.has('screening')).toBe(true);
    expect(used.has('handHygiene')).toBe(true);
    expect(used.has('bundles')).toBe(true);
    expect(used.has('admissions')).toBe(false);
    for (const c of used) expect(CARD_IDS).toContain(c);
    const rejected = usedCards([
      { tick: 0, action: { type: 'setAudit', enabled: true }, rejected: 'noHours' },
    ]);
    expect(rejected.size).toBe(0);
  });

  it('las lecciones salen de lo que pasó de verdad', () => {
    const lessons = pickLessons(d, 70);
    expect(lessons.some((l) => l.key === 'smallNumbers')).toBe(true);
    const small = lessons.find((l) => l.key === 'smallNumbers');
    expect(small).toEqual({ key: 'smallNumbers', pd: 70, step: 14 });
    if (d.detection.neverDetected > 0) expect(lessons.some((l) => l.key === 'hidden')).toBe(true);
    if (d.alerts.some((a) => a.verdict === 'falsePositive'))
      expect(lessons.some((l) => l.key === 'falsePositive')).toBe(true);
  });

  it('el resumen exportado es JSON serializable, lleva la semilla y cuadra con el informe', () => {
    const s = exportSummary(d, { scenario: 'uci-kpc', seed: 9, locale: 'es', version: '1' });
    const round = JSON.parse(JSON.stringify(s));
    expect(round.seed).toBe(9);
    expect(round.timeline).toHaveLength(d.timeline.length);
    expect(round.you.acquired).toBe(d.result.player.acquired);
    expect(round.timeline.at(-1).cumAcquired).toBe(d.timeline.at(-1)!.real.cumAcquired);
    expect(round.expert).not.toBeNull();
  });
});
