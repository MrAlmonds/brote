import { describe, expect, it } from 'vitest';
import type { SimView } from '../src/engine';
import { closedAudit, sceneCues, sceneState } from '../src/game/logic/scenes';

const view = (over: {
  campaigns?: number;
  management?: number | null;
  trust?: number;
  resolved?: { eventId: string; option: string }[];
}): SimView =>
  ({
    levers: {
      campaigns: Array.from({ length: over.campaigns ?? 0 }, () => ({ tick: 0, strength: 1 })),
      communications: { management: over.management ?? null, publicHealth: null },
    },
    meters: { trust: over.trust ?? 60 },
    dialogs: { resolved: over.resolved ?? [] },
  }) as unknown as SimView;

describe('escenas de personajes', () => {
  const before = sceneState(view({}));

  it('sin cambios no pasa nada', () => {
    expect(sceneCues(before, view({}))).toEqual({ huddle: false, boss: null, press: false });
  });

  it('una campaña reúne al equipo', () => {
    expect(sceneCues(before, view({ campaigns: 1 })).huddle).toBe(true);
  });

  it('informar a dirección baja al jefe, con ánimo según la confianza', () => {
    expect(sceneCues(before, view({ management: 5, trust: 68 })).boss).toBe('alarmed');
    expect(sceneCues(before, view({ management: 5, trust: 55 })).boss).toBe('annoyed');
  });

  it('solo la transparencia con la prensa te saca del despacho', () => {
    const answer = (option: string) =>
      sceneCues(before, view({ resolved: [{ eventId: 'journalist', option }] })).press;
    expect(answer('transparent')).toBe(true);
    expect(answer('noComment')).toBe(false);
  });

  it('el informe del auditor llega cuando se cierra la semana', () => {
    const audits = [{ week: 0, compliance: 0.5, opportunities: 40 }] as SimView['audits'];
    expect(closedAudit({ audits, tick: 100 })).toBeNull();
    expect(closedAudit({ audits, tick: 170 })?.week).toBe(0);
  });
});
