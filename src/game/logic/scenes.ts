// Qué escenas de personajes tocan, a partir de lo que ha cambiado en lo que sabe el jugador. Puro.

import type { SimView } from '../../engine';

export interface SceneState {
  campaigns: number;
  management: number | null;
  trust: number;
  resolved: number;
}

export interface SceneCues {
  /** Campaña de higiene de manos recién lanzada: el equipo se reúne en el control. */
  huddle: boolean;
  /** Se ha informado a dirección: baja el jefe, alarmado si la señal era sólida y molesto si no. */
  boss: 'alarmed' | 'annoyed' | null;
  /** Se ha atendido a la prensa con transparencia: sales del despacho a dar la cara. */
  press: boolean;
}

export function sceneState(v: SimView): SceneState {
  return {
    campaigns: v.levers.campaigns.length,
    management: v.levers.communications.management,
    trust: v.meters.trust,
    resolved: v.dialogs.resolved.length,
  };
}

export function sceneCues(before: SceneState, v: SimView): SceneCues {
  const told = v.levers.communications.management;
  return {
    huddle: v.levers.campaigns.length > before.campaigns,
    boss:
      told !== null && told !== before.management
        ? v.meters.trust < before.trust
          ? 'annoyed'
          : 'alarmed'
        : null,
    press: v.dialogs.resolved
      .slice(before.resolved)
      .some((d) => d.eventId === 'journalist' && d.option === 'transparent'),
  };
}

/** Semana de auditoría ya cerrada más reciente: es la que se entrega como informe. */
export function closedAudit(v: Pick<SimView, 'audits' | 'tick'>): SimView['audits'][number] | null {
  const week = Math.floor(v.tick / (24 * 7));
  return v.audits.filter((a) => a.week < week && a.opportunities > 0).at(-1) ?? null;
}
