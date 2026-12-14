import { describe, expect, it } from 'vitest';
import { isUnlockedByStars as isUnlocked, requiredScenario } from '../src/app/campaign';
import { parseMap } from '../src/engine/map';
import { createSim, replay } from '../src/engine/sim';
import { playStrategy } from '../src/engine/strategies';
import { dictionaries, LOCALES } from '../src/i18n';
import { CAMPAIGN_ORDER, scenarios } from '../src/scenarios';
import { EVENT_SPEAKERS } from '../src/scenarios/uci-kpc/characters';

describe('escenarios de la campaña', () => {
  it('todos los escenarios de la campaña están registrados y con textos en los tres idiomas', () => {
    for (const id of CAMPAIGN_ORDER) {
      expect(scenarios[id], id).toBeDefined();
      for (const l of LOCALES) {
        const sc = (dictionaries[l] as unknown as Record<string, Record<string, Record<string, string>>>)
          .scenarios?.[id];
        for (const k of ['title', 'body', 'unit', 'pathogen', 'briefing'])
          expect(sc?.[k], `${l}.${id}.${k}`).toBeTruthy();
      }
    }
  });

  it('cada evento de cada escenario tiene quien lo presente y textos', () => {
    for (const id of CAMPAIGN_ORDER)
      for (const ev of scenarios[id]!.events) {
        expect(EVENT_SPEAKERS[ev.id], `${id}:${ev.id}`).toBeDefined();
        for (const l of LOCALES) {
          const evs = (dictionaries[l] as unknown as { events: Record<string, { title?: string }> }).events;
          expect(evs[ev.id]?.title, `${l}:${ev.id}`).toBeTruthy();
        }
      }
  });

  it('el mapa de medicina tiene 30 camas, 2 individuales y una cohorte de 8', () => {
    const sc = scenarios['medicina-sarm']!;
    const map = parseMap(sc.map);
    expect(map.beds).toHaveLength(30);
    expect(map.rooms.filter((r) => r.kind === 'single')).toHaveLength(2);
    const sim = createSim(sc, 1);
    expect(sim.state.beds.filter((b) => b.cohortArea)).toHaveLength(8);
    // En la UCI la sala abierta de 4 camas sigue siendo la cohorte.
    expect(createSim(scenarios['uci-kpc']!, 1).state.beds.filter((b) => b.cohortArea)).toHaveLength(4);
  });

  it('geriatría: 24 camas, 4 individuales y una cohorte de 4', () => {
    const sc = scenarios['geriatria-cdiff']!;
    expect(parseMap(sc.map).beds).toHaveLength(24);
    expect(sc.map.rooms.filter((r) => r.kind === 'single')).toHaveLength(4);
    expect(createSim(sc, 1).state.beds.filter((b) => b.cohortArea)).toHaveLength(4);
  });

  it('el agua y jabón corta la vía de las esporas y solo la usan las estrategias donde hace falta', () => {
    const sc = scenarios['geriatria-cdiff']!;
    const log = (s: ReturnType<typeof playStrategy>) => s.state.actionLog.map((a) => a.action.type);
    expect(log(playStrategy(sc, 2, 'expert', 20 * 24))).toContain('setSoapWater');
    expect(log(playStrategy(scenarios['uci-kpc']!, 2, 'expert', 20 * 24))).not.toContain('setSoapWater');
  });

  it('el motor aplica la palanca de agua y jabón y la cobra', () => {
    const sim = createSim(scenarios['geriatria-cdiff']!, 3);
    sim.dispatch({ type: 'setSoapWater', enabled: true });
    sim.step();
    expect(sim.state.levers.soapWater).toBe(true);
    expect(sim.state.meters.pciHours).toBe(34 - 1);
  });

  it('cirugía: 26 camas y una cohorte de 8', () => {
    const sc = scenarios['cirugia-isq']!;
    expect(parseMap(sc.map).beds).toHaveLength(26);
    expect(createSim(sc, 1).state.beds.filter((b) => b.cohortArea)).toHaveLength(8);
  });

  it('tras el alta aparecen infecciones que solo se conocen si se hace seguimiento', () => {
    const sc = scenarios['cirugia-isq']!;
    const run = (followUp: boolean) => {
      const sim = createSim(sc, 5);
      if (followUp) sim.dispatch({ type: 'setFollowUp', enabled: true });
      sim.run(84 * 24);
      const known = sim.state.lab.results.filter(
        (r) => r.positive && r.reason === 'infection' && r.site === 'surgicalSite',
      ).length;
      return { late: sim.state.stats.lateInfections, known };
    };
    const without = run(false);
    const withIt = run(true);
    expect(without.late).toBeGreaterThan(0);
    expect(withIt.known).toBeGreaterThan(without.known);
  });

  it('el seguimiento tras el alta solo existe donde hay infecciones en casa', () => {
    const sim = createSim(scenarios['uci-kpc']!, 3);
    sim.dispatch({ type: 'setFollowUp', enabled: true });
    sim.step();
    expect(sim.state.levers.followUp).toBe(false);
  });

  it('medicina: misma semilla y mismas acciones dan la misma partida, y se puede rehacer', () => {
    const sc = scenarios['medicina-sarm']!;
    const a = playStrategy(sc, 5, 'reasonable', 30 * 24);
    const b = playStrategy(sc, 5, 'reasonable', 30 * 24);
    expect(a.hash()).toBe(b.hash());
    expect(replay(sc, 5, a.state.actionLog, a.state.tick).hash()).toBe(a.hash());
  });

  it('medicina: el traslado guionizado llega y no hacer nada pierde', () => {
    const sc = scenarios['medicina-sarm']!;
    const sim = playStrategy(sc, 3, 'nothing');
    expect(sim.state.stats.acquisitions.scripted).toBeGreaterThanOrEqual(1);
    expect(sim.state.dialogs.resolved.some((d) => d.eventId === 'mrsaTransfer')).toBe(true);
  });

  it('desbloqueos: el primero siempre, y cada uno al sacar una estrella en el anterior', () => {
    const [first, second] = CAMPAIGN_ORDER as readonly [string, string];
    expect(isUnlocked(first, {})).toBe(true);
    expect(isUnlocked(second, {})).toBe(false);
    expect(isUnlocked(second, { [first]: 0 })).toBe(false);
    expect(isUnlocked(second, { [first]: 1 })).toBe(true);
    expect(requiredScenario(second)).toBe(first);
    expect(requiredScenario(first)).toBeNull();
    expect(isUnlocked('no-existe', { [first]: 3 })).toBe(false);
  });
});
