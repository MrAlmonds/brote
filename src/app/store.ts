// Estado compartido de la partida en curso. La vista (Phaser) y la interfaz (Preact) solo LEEN la
// vista observable del motor y ENVÍAN acciones; nunca tocan el estado real (salvo el resultado
// final, que se calcula cuando la partida ha terminado).

import { signal } from '@preact/signals';
import {
  computeResult,
  createSim,
  runCounterfactual,
  type Action,
  type GameResult,
  type ObservableEvent,
  type ParsedMap,
  type Sim,
  type SimView,
} from '../engine';
import { scenarios } from '../scenarios';
import { GameClock, type Speed } from './clock';
import { pushFeed } from './feed';

export interface Session {
  sim: Sim;
  map: ParsedMap;
  clock: GameClock;
}

export type Tab = 'surveillance' | 'actions' | 'alerts' | 'ward';

/** Vista observable de la hora actual. */
export const view = signal<SimView | null>(null);
/** Cama seleccionada en el plano. */
export const selectedBed = signal<string | null>(null);
/** Capa de mapa de calor del estado conocido por cama. */
export const heatLayer = signal(false);
/** Estado del reloj (copiado en signals para que la interfaz se actualice). */
export const clockState = signal<{ paused: boolean; speed: Speed }>({ paused: false, speed: 1 });
/** Pestaña activa del panel lateral. */
export const activeTab = signal<Tab>('actions');
/** En móvil, si la hoja inferior está abierta. */
export const sheetOpen = signal(false);
/** Registro de la planta (más reciente primero). */
export const feed = signal<ObservableEvent[]>([]);
/** Órdenes enviadas que el motor aplicará en la próxima hora. */
export const pendingActions = signal<Action[]>([]);
/** Resultado final (se calcula una vez terminada la partida). */
export const result = signal<GameResult | null>(null);

let session: Session | null = null;
const seenDialogs = new Set<string>();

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
  seenDialogs.clear();
  const clock = new GameClock(
    () => {
      if (sim.state.status !== 'running') return false;
      sim.step();
      publish(sim, clock);
      return sim.state.status === 'running';
    },
    () => {
      clockState.value = { paused: clock.paused, speed: clock.speed };
    },
  );
  session = { sim, map: sim.map, clock };
  feed.value = [];
  pendingActions.value = [];
  result.value = null;
  selectedBed.value = null;
  view.value = sim.getView();
  clockState.value = { paused: clock.paused, speed: clock.speed };
  clock.start();
  return session;
}

function publish(sim: Sim, clock: GameClock): void {
  const v = sim.getView();
  view.value = v;
  pendingActions.value = [];
  feed.value = pushFeed(feed.value, v.events);
  // Un aviso nuevo pausa el juego: las decisiones importantes no se toman a ×4.
  for (const d of v.dialogs.open)
    if (!seenDialogs.has(d.id)) {
      seenDialogs.add(d.id);
      if (!clock.paused) clock.togglePause();
    }
  if (v.ending && !result.value) {
    // El contrafactual es una partida completa sin acciones (unos 100 ms): se calcula fuera del fotograma.
    setTimeout(() => {
      const cf = runCounterfactual(sim.scenario, sim.state.seed, sim.state.tick);
      result.value = computeResult(sim.state, sim.scenario, cf.summary);
    }, 0);
  }
}

export function getSession(): Session {
  if (!session) throw new Error('No hay partida en curso');
  return session;
}

/** Envía una orden al motor (se aplica en el siguiente tick). */
export function dispatch(action: Action): void {
  getSession().sim.dispatch(action);
  pendingActions.value = [...pendingActions.value, action];
}

/** ¿Hay ya una orden pendiente de este tipo (y para este objetivo)? Evita dobles clics. */
export function isPending(match: (a: Action) => boolean): boolean {
  return pendingActions.value.some(match);
}
