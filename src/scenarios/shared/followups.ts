// Avisos comunes a todos los escenarios: la reunión del equipo de cada lunes y los casos encadenados
// (una decisión de hace días que vuelve). Días, costes y efectos son diseño de juego.
//
// Las opciones por defecto no hacen nada: la partida sin intervenir es la misma con estos avisos o sin ellos.

import type { EventId, ScenarioEventDef } from '../../engine/types';

const followUp = (id: EventId, after: EventId, option: string, afterDays: number): ScenarioEventDef => ({
  id,
  trigger: { kind: 'followUp', after, option, afterDays, fromDay: 1, toDay: 82 },
});

const FOLLOW_UPS: readonly ScenarioEventDef[] = [
  followUp('residentChampion', 'newResident', 'training', 10),
  followUp('residentCopied', 'newResident', 'ignore', 5),
  followUp('residentHurt', 'newResident', 'reportToChief', 7),
  followUp('residenceCall', 'dischargePressure', 'dischargeSilent', 7),
  followUp('chiefAlly', 'skepticalChief', 'showData', 14),
  followUp('chiefSpreads', 'skepticalChief', 'giveIn', 6),
];

/** Los avisos del escenario, más la reunión semanal y las continuaciones de los que tiene. */
export function withFollowUps(events: readonly ScenarioEventDef[]): readonly ScenarioEventDef[] {
  const ids = new Set(events.map((e) => e.id));
  return [
    ...events,
    { id: 'weeklyMeeting', trigger: { kind: 'weekly', fromDay: 7, toDay: 77 } },
    ...FOLLOW_UPS.filter((e) => e.trigger.kind === 'followUp' && ids.has(e.trigger.after)),
  ];
}
