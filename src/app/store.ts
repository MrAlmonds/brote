// Estado compartido de la partida en curso. La vista (Phaser) y la interfaz (Preact) solo LEEN la
// vista observable del motor y ENVÍAN acciones; nunca tocan el estado real.

import { signal } from '@preact/signals';
import { createSim, type Action, type ParsedMap, type Sim, type SimView } from '../engine';
import { scenarios } from '../scenarios';
import { GameClock, type Speed } from './clock';

export interface Session {
  sim: Sim;
  map: ParsedMap;
  clock: GameClock;
}

/** Vista observable de la hora actual. */
export const view = signal<SimView | null>(null);
/** Cama seleccionada en el plano. */
export const selectedBed = signal<string | null>(null);
/** Capa de mapa de calor del estado conocido por cama. */
export const heatLayer = signal(false);
/** Estado del reloj (copiado en signals para que la interfaz se actualice). */
export const clockState = signal<{ paused: boolean; speed: Speed }>({ paused: false, speed: 1 });

let session: Session | null = null;

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0]!;
}

export function startSession(scenarioId = 'uci-kpc', seed = randomSeed()): Session {
  session?.clock.stop();
  const scenario = scenarios[scenarioId];
  if (!scenario) throw new Error(`Escenario desconocido: ${scenarioId}`);
  const sim = createSim(scenario, seed);
  const clock = new GameClock(
    () => {
      if (sim.state.status !== 'running') return false;
      sim.step();
      view.value = sim.getView();
      return sim.state.status === 'running';
    },
    () => {
      clockState.value = { paused: clock.paused, speed: clock.speed };
    },
  );
  session = { sim, map: sim.map, clock };
  view.value = sim.getView();
  clockState.value = { paused: clock.paused, speed: clock.speed };
  clock.start();
  return session;
}

export function getSession(): Session {
  if (!session) throw new Error('No hay partida en curso');
  return session;
}

export function dispatch(action: Action): void {
  getSession().sim.dispatch(action);
}
