// Logros: metas de una partida terminada, calculadas a partir del informe final (verdad incluida).
// Puro: cada logro es una regla sobre el `Debrief`; quién los ha conseguido lo guarda `src/app/achievements.ts`.
//
// Un logro premia una forma de trabajar, no la suerte: por eso casi todos se comprueban contra lo que el
// jugador decidió (sus órdenes) o contra el resultado real frente al contrafactual, con los mismos números
// aleatorios. Los textos van en i18n (`ui.achievements.<id>.{title,body}`).

import type { Debrief } from './debrief';
import type { ObjectiveResult, ScoreItem } from './scoring';
import type { Action } from './types';

export interface AchievementContext {
  scenarioId: string;
  debrief: Debrief;
  /** Estrellas de toda la campaña, para los logros de progreso (escenario → 0–3). */
  stars: Readonly<Record<string, number>>;
}

export interface AchievementDef {
  id: string;
  /** Solo se puede conseguir en este escenario (si no, en cualquiera). */
  scenarioId?: string;
  /** Icono de la interfaz (`src/ui/Icon.tsx`). */
  icon: string;
  check: (c: AchievementContext) => boolean;
}

/** Órdenes que llegaron a aplicarse (las rechazadas no cuentan). */
function orders(c: AchievementContext, type: Action['type']): number {
  return c.debrief.decisions.filter((d) => d.rejected === null && d.action.type === type).length;
}

const objective = (c: AchievementContext, id: ObjectiveResult['id']): ObjectiveResult | undefined =>
  c.debrief.result.objectives.find((o) => o.id === id);

const item = (c: AchievementContext, id: ScoreItem['id']): number =>
  c.debrief.result.items.find((i) => i.id === id)?.value ?? 0;

/** Terminar las doce semanas (a quien cesan no se le dan logros de resultado). */
const finished = (c: AchievementContext): boolean => c.debrief.result.outcome.reason === 'completed';

export const CAMPAIGN = ['uci-kpc', 'medicina-sarm', 'geriatria-cdiff', 'cirugia-isq', 'onco-aspergillus'];

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    // Lo que de verdad pasó en los contactos, no lo que vio la auditoría.
    id: 'byExample',
    icon: 'hygiene',
    check: (c) => c.debrief.hygiene.real >= 0.55,
  },
  {
    id: 'blackLight',
    icon: 'uv',
    check: (c) => orders(c, 'checkCleaning') >= 8,
  },
  {
    id: 'sideBySide',
    icon: 'contact',
    check: (c) => orders(c, 'coachStaff') >= 5,
  },
  {
    id: 'noDeaths',
    icon: 'morale',
    check: (c) => finished(c) && c.debrief.result.player.attributableDeaths === 0,
  },
  {
    id: 'rescue',
    icon: 'severity',
    check: (c) => c.debrief.deaths.rescued >= 2,
  },
  {
    id: 'onTime',
    icon: 'wait',
    check: (c) => {
      const o = objective(c, 'earlyDetection');
      return o?.outbreak === true && o.value !== null && o.value <= 3;
    },
  },
  {
    id: 'nipped',
    icon: 'clean',
    check: (c) => finished(c) && c.debrief.result.player.acquired === 0,
  },
  {
    // Con el brote ya dentro, que no salga de la planta de la misión.
    id: 'contained',
    icon: 'ward',
    check: (c) =>
      finished(c) &&
      c.debrief.hospital !== null &&
      c.debrief.hospital.reachedFloors.length === 0 &&
      c.debrief.result.counterfactual.acquired > 0,
  },
  {
    id: 'openDoors',
    icon: 'beds',
    check: (c) => finished(c) && objective(c, 'noClosure')?.met === true && c.debrief.result.stars >= 2,
  },
  {
    id: 'thrifty',
    icon: 'budget',
    check: (c) =>
      c.debrief.result.stars === 3 && c.debrief.expert !== null && item(c, 'cost') < c.debrief.expert.spent,
  },
  {
    // Mejor que la estrategia automática que ve lo mismo que el jugador.
    id: 'beatExpert',
    icon: 'forward',
    check: (c) =>
      finished(c) &&
      c.debrief.expert !== null &&
      c.debrief.result.player.acquired < c.debrief.expert.acquired,
  },
  {
    id: 'fieldWork',
    icon: 'detective',
    check: (c) => orders(c, 'startInvestigation') >= 1 && orders(c, 'requestTyping') >= 1,
  },
  {
    id: 'safeLine',
    scenarioId: 'medicina-sarm',
    icon: 'device',
    check: (c) => finished(c) && c.debrief.lines !== null && c.debrief.lines.bacteremias === 0,
  },
  {
    id: 'noExtraPowder',
    scenarioId: 'medicina-sarm',
    icon: 'antibiotics',
    check: (c) =>
      c.debrief.lines !== null && c.debrief.lines.bacteremias >= 1 && c.debrief.lines.needlessBroadDays === 0,
  },
  {
    id: 'allStars',
    icon: 'reputation',
    check: (c) => CAMPAIGN.every((id) => (c.stars[id] ?? 0) >= 3),
  },
];

export const ACHIEVEMENT_IDS: readonly string[] = ACHIEVEMENTS.map((a) => a.id);

/** Logros conseguidos en esta partida (los de progreso miran también las estrellas de la campaña). */
export function earnedAchievements(c: AchievementContext): string[] {
  return ACHIEVEMENTS.filter((a) => (!a.scenarioId || a.scenarioId === c.scenarioId) && a.check(c)).map(
    (a) => a.id,
  );
}

/** Logros que se pueden conseguir en un escenario (para enseñar la lista completa). */
export function achievementsOf(scenarioId: string): readonly AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !a.scenarioId || a.scenarioId === scenarioId);
}
