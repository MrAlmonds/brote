// Estado compartido de la partida en curso. La vista 3D (Three.js) y la interfaz (Preact) solo LEEN la
// vista observable del motor y ENVÍAN acciones; nunca tocan el estado real (salvo el resultado
// final, que se calcula cuando la partida ha terminado).

import { signal } from '@preact/signals';
import {
  buildDebrief,
  createSim,
  type Action,
  type Debrief,
  type GameResult,
  type ObservableEvent,
  type ParsedMap,
  type Sim,
  type SimView,
} from '../engine';
import { scenarios } from '../scenarios';
import { GameClock, type Speed } from './clock';
import { pushFeed } from './feed';
import { InvestigationLog } from '../game/logic/investigation';

export interface Session {
  sim: Sim;
  map: ParsedMap;
  clock: GameClock;
  /** Contactos, estancias y tipado observados desde el principio de la partida. */
  log: InvestigationLog;
}

export type Tab = 'surveillance' | 'actions' | 'alerts' | 'ward';
export type Screen = 'menu' | 'game' | 'debrief';

/** Pantalla actual: menú principal, partida o informe final. */
export const screen = signal<Screen>('menu');
/** Informe final (se calcula una vez terminada la partida; incluye contrafactual y experta). */
export const debrief = signal<Debrief | null>(null);
/** Paso del tutorial que se está mostrando (null = ninguno) y si el tutorial está activo. */
export const tutorial = signal<{ active: boolean; step: number; showing: boolean }>({
  active: false,
  step: 0,
  showing: false,
});

/** Vista observable de la hora actual. */
export const view = signal<SimView | null>(null);
/** Cama seleccionada en el plano. */
export const selectedBed = signal<string | null>(null);
/** Capa de mapa de calor del estado conocido por cama. */
export const heatLayer = signal(false);
/** Visión de investigador: la planta se oscurece y se dibujan los vínculos conocidos. */
export const detective = signal(false);
/** Orden de cámara de los botones de la interfaz; `n` cambia en cada pulsación. */
export type CameraCommand = 'in' | 'out' | 'center' | 'left' | 'right' | 'higher' | 'lower';
export const cameraCommand = signal<{ cmd: CameraCommand; n: number }>({ cmd: 'center', n: 0 });
export function moveCamera(cmd: CameraCommand): void {
  cameraCommand.value = { cmd, n: cameraCommand.value.n + 1 };
}
/** Menú de pausa (controles, idioma y salir) abierto. */
export const pauseMenu = signal(false);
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
let debriefFor: Sim | null = null;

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
  const log = new InvestigationLog();
  const clock = new GameClock(
    () => {
      if (sim.state.status !== 'running') return false;
      sim.step();
      publish(sim, clock, log);
      return sim.state.status === 'running';
    },
    () => {
      clockState.value = { paused: clock.paused, speed: clock.speed };
    },
  );
  session = { sim, map: sim.map, clock, log };
  feed.value = [];
  pendingActions.value = [];
  result.value = null;
  debrief.value = null;
  selectedBed.value = null;
  sheetOpen.value = false;
  pauseMenu.value = false;
  heatLayer.value = false;
  detective.value = false;
  activeTab.value = 'actions';
  screen.value = 'game';
  view.value = sim.getView();
  log.record(view.value);
  clockState.value = { paused: clock.paused, speed: clock.speed };
  clock.start();
  return session;
}

function publish(sim: Sim, clock: GameClock, log: InvestigationLog): void {
  const v = sim.getView();
  log.record(v);
  view.value = v;
  pendingActions.value = [];
  feed.value = pushFeed(feed.value, v.events);
  // Un aviso nuevo pausa el juego: las decisiones importantes no se toman a ×4.
  for (const d of v.dialogs.open)
    if (!seenDialogs.has(d.id)) {
      seenDialogs.add(d.id);
      if (!clock.paused) clock.togglePause();
    }
  if (v.ending && debriefFor !== sim) {
    debriefFor = sim;
    // El contrafactual y la estrategia experta son dos partidas completas más (unos cientos de ms):
    // se calculan fuera del fotograma.
    setTimeout(() => {
      if (session?.sim !== sim) return;
      const d = buildDebrief(sim, { withExpert: true });
      debrief.value = d;
      result.value = d.result;
    }, 0);
  }
}

/** Detiene la partida en curso (al volver al menú). */
export function endSession(): void {
  session?.clock.stop();
  session = null;
  view.value = null;
}

export function hasSession(): boolean {
  return session !== null;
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
