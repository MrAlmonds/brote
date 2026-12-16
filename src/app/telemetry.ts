// Registro anónimo de partidas para docencia. Solo se envía si el despliegue define VITE_STATS_URL y el
// jugador no lo ha desactivado. No viajan nombre, correo, semilla ni cookies: un código al azar por
// partida (para no contarla dos veces), la planta, las decisiones y el resultado.

import { signal } from '@preact/signals';
import type { Action, Debrief, ResolvedDialog } from '../engine';
import { pickLessons, usedCards } from '../ui/debriefData';
import { loadJSON, saveJSON } from './storage';

export const statsUrl: string = import.meta.env?.VITE_STATS_URL ?? '';
export const shareStats = signal(loadJSON<boolean>('shareStats', true));

export function setShareStats(on: boolean): void {
  shareStats.value = on;
  saveJSON('shareStats', on);
}

export interface LoggedAction {
  tick: number;
  action: Action;
  rejected?: string | null;
}

export interface GameInfo {
  scenarioId: string;
  tick: number;
  log: readonly LoggedAction[];
  events: readonly ResolvedDialog[];
}

const dayOf = (tick: number) => Math.floor(tick / 24) + 1;

/** Lo que se envía mientras la partida sigue: decisiones, sin nada de la verdad oculta. */
export function progressReport(id: string, g: GameInfo) {
  const done = g.log.filter((x) => !x.rejected && x.action.type !== 'resolveEvent');
  return {
    v: 1,
    id,
    scenario: g.scenarioId,
    day: dayOf(g.tick),
    finished: false,
    used: [...usedCards(done.map((x) => ({ ...x, rejected: null })))],
    decisions: done.slice(-300).map((x) => [dayOf(x.tick), x.action.type]),
    rejected: g.log.filter((x) => x.rejected).map((x) => x.action.type),
    events: g.events.map((e) => [e.eventId, e.option, e.auto]),
  };
}

/** Al terminar se añade el resultado y los fallos que señala el informe. */
export function finalReport(id: string, g: GameInfo, d: Debrief) {
  const r = d.result;
  const pick = (s: { acquired: number; infections: number; attributableDeaths: number }) => ({
    acquired: s.acquired,
    infections: s.infections,
    deaths: s.attributableDeaths,
  });
  const lessons = pickLessons(d, 0)
    .map((l) => l.key)
    .filter((k) => k === 'falsePositive' || k === 'hidden' || k === 'silent');
  return {
    ...progressReport(id, g),
    finished: true,
    fired: r.outcome.reason === 'fired',
    stars: r.stars,
    score: Math.round(r.score),
    missed: r.objectives.filter((o) => !o.met).map((o) => o.id),
    errors: [...lessons, ...(d.deaths.infectionUndetected > 0 ? ['undetectedDeath'] : [])],
    you: pick(r.player),
    none: pick(r.counterfactual),
    carriers: [d.detection.realCarriers, d.detection.neverDetected],
  };
}

/** Código al azar de la partida: el mismo al continuarla, distinto en cada partida nueva. */
function gameId(scenarioId: string, seed: number): string {
  const saved = loadJSON<{ key: string; id: string } | null>('statsGame', null);
  const key = `${scenarioId}:${seed}`;
  if (saved?.key === key) return saved.id;
  const id = crypto.randomUUID();
  saveJSON('statsGame', { key, id });
  return id;
}

/** Envía sin esperar respuesta: si falla, el juego sigue igual. */
export function sendReport(g: GameInfo & { seed: number }, debrief?: Debrief): void {
  if (!statsUrl || !shareStats.value) return;
  const id = gameId(g.scenarioId, g.seed);
  const body = debrief ? finalReport(id, g, debrief) : progressReport(id, g);
  // text/plain: petición simple, sin comprobación previa de CORS.
  void fetch(`${statsUrl}/partida`, {
    method: 'POST',
    body: JSON.stringify(body),
    keepalive: true,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  }).catch(() => {});
}
