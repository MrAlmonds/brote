// Informe final en segundo plano: rehace la partida con su semilla y su registro de acciones, calcula el
// contrafactual, la atención habitual y la estrategia experta, y después repite la partida sin intervenir
// con otro azar, una vez por mensaje, para que el informe muestre el rango. Todas son partidas del
// hospital completo (la planta de la misión con las demás plantas vivas).

import { buildDebrief, runFuture, type HospitalLogged } from '../engine';
import { createGame, replayGame, scenarios } from '../scenarios';

export interface DebriefRequest {
  scenarioId: string;
  seed: number;
  log: HospitalLogged[];
  tick: number;
  futures: number;
}

export type DebriefReply =
  { type: 'debrief'; debrief: ReturnType<typeof buildDebrief> } | { type: 'future'; acquired: number };

self.onmessage = (e: MessageEvent<DebriefRequest>) => {
  const { scenarioId, seed, log, tick, futures } = e.data;
  const scenario = scenarios[scenarioId]!;
  const sim = replayGame(scenario, seed, log, tick);
  const post = (m: DebriefReply) => self.postMessage(m);
  post({ type: 'debrief', debrief: buildDebrief(sim, { withExpert: true, factory: createGame }) });
  for (let k = 1; k <= futures; k++)
    post({ type: 'future', acquired: runFuture(scenario, seed, tick, k, createGame) });
};
