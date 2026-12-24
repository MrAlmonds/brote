import { advanceEcho, resetEcho } from './echo';
// Estado compartido de la partida en curso. La vista 3D (Three.js) y la interfaz (Preact) solo LEEN la
// vista observable del motor y ENVÍAN acciones; nunca tocan el estado real (salvo el resultado
// final, que se calcula cuando la partida ha terminado).

import { signal } from '@preact/signals';
import {
  buildDebrief,
  runFuture,
  type Action,
  type Debrief,
  type GameResult,
  type HospitalAction,
  type HospitalLogged,
  type HospitalSim,
  type HospitalView,
  type ObservableEvent,
  type ParsedMap,
  type SimView,
} from '../engine';
import { createGame, scenarios } from '../scenarios';
import { GameClock, type Speed } from './clock';
import { pushFeed } from './feed';
import { InvestigationLog } from '../game/logic/investigation';
import { WeekLog } from '../game/logic/weekLog';
import { recordAchievements } from './achievements';
import { recordStars } from './campaign';
import { activeScenario } from './i18n';
import { autoPause } from './settings';
import { play, type Cue } from './sound';
import type { DebriefReply, DebriefRequest } from './debrief.worker';
import { sendReport } from './telemetry';
import { loadJSON, saveJSON } from './storage';

export interface Session {
  sim: HospitalSim;
  map: ParsedMap;
  clock: GameClock;
  /** Contactos, estancias y tipado observados desde el principio de la partida. */
  log: InvestigationLog;
  /** Cierre de cada semana (lo conocido), para la reunión del lunes. */
  weeks: WeekLog;
}

export type Tab = 'surveillance' | 'actions' | 'alerts' | 'ward';
export type Screen = 'menu' | 'game' | 'debrief';

/** Pantalla actual: menú principal, partida o informe final. */
export const screen = signal<Screen>('menu');
/** Repeticiones sin intervenir con otro azar (adquisiciones de cada una), para el rango del informe. */
export const futures = signal<number[]>([]);
export const FUTURES = 20;
/** Informe final (se calcula una vez terminada la partida; incluye contrafactual y experta). */
export const debrief = signal<Debrief | null>(null);
/** Paso del tutorial que se está mostrando (null = ninguno) y si el tutorial está activo. */
export const tutorial = signal<{ active: boolean; step: number; showing: boolean }>({
  active: false,
  step: 0,
  showing: false,
});

/** Vista observable de la hora actual (planta de la misión: medidores, avisos y final de partida). */
export const view = signal<SimView | null>(null);
/** Planta que se está mirando (id de la unidad); por defecto, la de la misión. */
export const floor = signal<string | null>(null);
/** Vista observable de la planta que se está mirando (igual a `view` si es la de la misión). */
export const floorView = signal<SimView | null>(null);
/** Nivel de las zonas comunes que se están mirando (null en una planta con camas). */
export const commonFloor = signal<number | null>(null);
/** Paso de la visita guiada del primer día (null = partida normal). La visita no se guarda. */
export const rookie = signal<number | null>(null);
/** Ascensor entre plantas: las puertas se cierran, cambia la planta y se abren (null = sin viaje). */
export const lift = signal<{ to: string; phase: 'closing' | 'opening' } | null>(null);
/** Resumen del edificio: plantas, bajas, traslados (solo lo conocido). */
export const hospitalView = signal<HospitalView | null>(null);
/** Cama seleccionada en el plano. */
export const selectedBed = signal<string | null>(null);
/** Capa de mapa de calor del estado conocido por cama. */
export const heatLayer = signal(false);
/** Visión de investigador: la planta se oscurece y se dibujan los vínculos conocidos. */
export const detective = signal(false);
/** Se mira la entrada del hospital en lugar de la planta. La partida sigue igual. */
export const outside = signal(false);
/** Recorrido en primera persona por la planta (solo la cámara; la simulación no cambia). */
export const walkMode = signal(false);
/** Mando en pantalla del recorrido: x a la derecha, y hacia atrás, de −1 a 1. */
export const walkStick = signal({ x: 0, y: 0 });
/** Lo que se tiene delante a pie: `bed:<id>`, `staff:<id>`, `gel`, `sink:<x>,<y>`, `board`, `lift` o nada. */
export const walkAim = signal('');
/** Velo que tapa el paso de la vista de planta al recorrido y la vuelta. */
export const walkVeil = signal(false);
/** Cosa de la entrada a la que se acerca la cámara; `n` cambia en cada pulsación. */
export const streetLook = signal<{ id: string; n: number }>({ id: '', n: 0 });
export function lookAt(id: string): void {
  streetLook.value = { id, n: streetLook.value.n + 1 };
}
/** Sale a la entrada o vuelve a la planta: fuera no hay cama ni cuaderno abiertos. */
export function setOutside(on: boolean): void {
  if (on) {
    selectedBed.value = null;
    detective.value = false;
    sheetOpen.value = false;
  }
  // Al entrar o salir se deja de ir a pie: a la calle se baja mirando y allí se vuelve a echar a andar.
  if (on !== outside.value) walkMode.value = false;
  outside.value = on;
}
/** Orden de cámara de los botones de la interfaz; `n` cambia en cada pulsación. */
export type CameraCommand =
  'facade' | 'staff' | 'in' | 'out' | 'center' | 'left' | 'right' | 'higher' | 'lower';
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
/** Encargo de dirección con los objetivos: se abre al empezar y desde el marcador. */
export const briefing = signal(false);
/** El navegador no ha podido dibujar la planta en 3D: se juega con los paneles. */
export const noWebGL = signal(false);
/** Avisos que el jugador ha dejado para luego: no se abren solos, siguen esperando con su plazo. */
export const deferred = signal<string[]>([]);
/** Alertas que el jugador ya ha visto en su pestaña (el globo cuenta solo las nuevas). */
export const seenAlerts = signal(0);
/** Resultado final (se calcula una vez terminada la partida). */
export const result = signal<GameResult | null>(null);

let session: Session | null = null;
const seenDialogs = new Set<string>();
/** Pacientes con algún positivo ya comunicado: la pausa automática salta solo con el primero. */
const knownPositives = new Set<string>();
let debriefFor: HospitalSim | null = null;

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0]!;
}

// ── Partida guardada ────────────────────────────────────────────────────────
// Se guarda la semilla y el registro de acciones: con el motor determinista basta para rehacer la partida
// exacta. La huella del estado comprueba al cargar que el motor no ha cambiado entre versiones.

const SAVE_KEY = 'save';
const SAVE_VERSION = 2; // 2: hospital multiplanta (registro con planta)

export interface SaveData {
  v: number;
  scenarioId: string;
  seed: number;
  tick: number;
  log: HospitalLogged[];
  hash: string;
  seenAlerts: number;
}

/** Partida guardada en este navegador, si la hay y parece válida. */
export function savedGame(): SaveData | null {
  const s = loadJSON<Partial<SaveData> | null>(SAVE_KEY, null);
  if (!s || s.v !== SAVE_VERSION || typeof s.seed !== 'number' || typeof s.tick !== 'number') return null;
  if (!Array.isArray(s.log) || typeof s.scenarioId !== 'string' || !scenarios[s.scenarioId]) return null;
  return s as SaveData;
}

export function clearSave(): void {
  saveJSON(SAVE_KEY, null);
}

/** Guarda la partida en curso (si sigue en marcha). */
export function saveGame(): void {
  const sim = session?.sim;
  if (!sim || sim.state.status !== 'running' || rookie.value !== null) return;
  saveJSON(SAVE_KEY, snapshot());
}
export function snapshot(): SaveData {
  const sim = getSession().sim;
  return {
    v: SAVE_VERSION,
    scenarioId: sim.scenario.id,
    seed: sim.state.seed,
    tick: sim.state.tick,
    log: [...sim.log],
    hash: sim.hash(),
    seenAlerts: seenAlerts.value,
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', saveGame);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveGame();
  });
}

/**
 * Rehace una partida guardada hora a hora (así el cuaderno del investigador y el registro quedan como
 * estaban) y la deja en pausa. Devuelve false si el motor ya no da el mismo resultado.
 */
export function restoreSession(save: SaveData): boolean {
  const scenario = scenarios[save.scenarioId]!;
  const sim = createGame(scenario, save.seed);
  const log = new InvestigationLog();
  const weeks = new WeekLog();
  log.record(sim.getView());
  weeks.record(sim.getView());
  let events: ObservableEvent[] = [];
  let i = 0;
  while (sim.state.status === 'running' && sim.state.tick < save.tick) {
    while (i < save.log.length && save.log[i]!.tick === sim.state.tick) {
      const l = save.log[i++]!;
      sim.dispatchTo(l.unitId, l.action);
    }
    sim.step();
    const v = sim.getView();
    log.record(v);
    weeks.record(v);
    events = pushFeed(events, v.events);
  }
  if (sim.hash() !== save.hash) return false;
  startSession(save.scenarioId, save.seed, { sim, log, weeks, feed: events, seenAlerts: save.seenAlerts });
  const clock = getSession().clock;
  if (!clock.paused) clock.togglePause();
  return true;
}

interface Restored {
  sim: HospitalSim;
  log: InvestigationLog;
  weeks: WeekLog;
  feed: ObservableEvent[];
  seenAlerts: number;
}

/** Avisos que no paran el reloj: se quedan como pendientes desde el principio. */
const QUIET_EVENTS: ReadonlySet<string> = new Set(['weeklyMeeting']);

export function startSession(scenarioId = 'uci-kpc', seed = randomSeed(), restored?: Restored): Session {
  if (!restored) resetEcho();
  session?.clock.stop();
  const scenario = scenarios[scenarioId];
  if (!scenario) throw new Error(`Escenario desconocido: ${scenarioId}`);
  const sim = restored?.sim ?? createGame(scenario, seed);
  activeScenario.value = scenario.id;
  seenDialogs.clear();
  // Los avisos que ya estaban abiertos en una partida recuperada no vuelven a parar el reloj.
  for (const d of sim.getView().dialogs.open) seenDialogs.add(d.id);
  knownPositives.clear();
  for (const r of sim.getView().lab.results) if (r.positive) knownPositives.add(r.patientId);
  seenAlerts.value = restored?.seenAlerts ?? 0;
  deferred.value = sim
    .getView()
    .dialogs.open.filter((d) => QUIET_EVENTS.has(d.eventId))
    .map((d) => d.id);
  briefing.value = false;
  const log = restored?.log ?? new InvestigationLog();
  const weeks = restored?.weeks ?? new WeekLog();
  const clock = new GameClock(
    () => {
      if (sim.state.status !== 'running') return false;
      sim.step();
      publish(sim, clock, log, weeks);
      return sim.state.status === 'running';
    },
    () => {
      clockState.value = { paused: clock.paused, speed: clock.speed };
    },
  );
  session = { sim, map: sim.map, clock, log, weeks };
  feed.value = restored?.feed ?? [];
  pendingActions.value = [];
  result.value = null;
  debrief.value = null;
  futures.value = [];
  selectedBed.value = null;
  sheetOpen.value = false;
  pauseMenu.value = false;
  heatLayer.value = false;
  detective.value = false;
  outside.value = false;
  activeTab.value = 'actions';
  screen.value = 'game';
  view.value = sim.getView();
  floor.value = sim.focus;
  commonFloor.value = null;
  floorView.value = view.value;
  hospitalView.value = sim.hospitalView();
  if (!restored) {
    log.record(view.value);
    weeks.record(view.value);
  }
  clockState.value = { paused: clock.paused, speed: clock.speed };
  clock.start();
  return session;
}

function publish(sim: HospitalSim, clock: GameClock, log: InvestigationLog, weeks: WeekLog): void {
  const v = sim.getView();
  log.record(v);
  weeks.record(v);
  view.value = v;
  const f = floor.value;
  floorView.value = f && f !== sim.focus && sim.units[f] ? sim.unitView(f) : v;
  hospitalView.value = sim.hospitalView();
  pendingActions.value = [];
  feed.value = pushFeed(feed.value, v.events);
  // Lo importante para el reloj si el jugador lo ha pedido: primer positivo, alerta o muerte.
  let important = false;
  let cue: Cue | null = null;
  for (const e of v.events) {
    if (e.type === 'death') {
      important = true;
      cue = 'death';
    } else if (e.type === 'alert') {
      important = true;
      cue ??= 'alert';
    } else if (e.type === 'labResult' && e.result.positive && !knownPositives.has(e.result.patientId)) {
      knownPositives.add(e.result.patientId);
      important = true;
      cue ??= 'positive';
    } else if (e.type === 'dialogOpened') cue ??= 'notice';
  }
  if (cue) play(cue);
  if (important && autoPause.value && !clock.paused) clock.togglePause();
  // Un aviso nuevo pausa el juego: las decisiones importantes no se toman a ×4.
  for (const d of v.dialogs.open)
    if (!seenDialogs.has(d.id)) {
      seenDialogs.add(d.id);
      // La reunión del lunes no interrumpe: espera en un botón y, si nadie la abre, la semana sigue igual.
      if (QUIET_EVENTS.has(d.eventId)) deferred.value = [...deferred.value, d.id];
      else if (!clock.paused) clock.togglePause();
    }
  if (advanceEcho(v) && !v.ending) {
    if (!clock.paused) clock.togglePause();
    saveGame();
    pauseMenu.value = true;
  }
  if (v.ending) clearSave();
  // Cada semana de juego, un avance anónimo: así también se ve dónde se quedan quienes no terminan.
  if (v.tick % 168 === 0 && !v.ending) sendReport(reportOf(sim));
  else if (v.tick % 24 === 0) saveGame();
  if (v.ending && debriefFor !== sim) {
    debriefFor = sim;
    computeDebrief(sim);
  }
}

function reportOf(sim: HospitalSim) {
  return {
    scenarioId: sim.scenario.id,
    seed: sim.state.seed,
    tick: sim.state.tick,
    log: sim.state.actionLog,
    events: sim.state.dialogs.resolved,
  };
}

let worker: Worker | null = null;

/**
 * El contrafactual, la atención habitual, la experta y las repeticiones con otro azar son decenas de
 * partidas completas: van a un Web Worker. Sin él, se calculan a trozos en este hilo.
 */
function computeDebrief(sim: HospitalSim): void {
  worker?.terminate();
  worker = null;
  const done = (d: Debrief) => {
    if (session?.sim !== sim) return;
    debrief.value = d;
    result.value = d.result;
    sendReport(reportOf(sim), d);
    recordStars(sim.scenario.id, d.result.stars);
    // Después de las estrellas: un logro puede depender de las de toda la campaña.
    recordAchievements({ scenarioId: sim.scenario.id, debrief: d });
  };
  try {
    worker = new Worker(new URL('./debrief.worker.ts', import.meta.url), { type: 'module' });
    const w = worker;
    w.onmessage = (e: MessageEvent<DebriefReply>) => {
      if (session?.sim !== sim) return w.terminate();
      if (e.data.type === 'debrief') done(e.data.debrief);
      else futures.value = [...futures.value, e.data.acquired];
      if (futures.value.length >= FUTURES) w.terminate();
    };
    w.onerror = () => {
      w.terminate();
      if (!debrief.value) inThisThread(sim, done);
    };
    w.postMessage({
      scenarioId: sim.scenario.id,
      seed: sim.state.seed,
      log: [...sim.log],
      tick: sim.state.tick,
      futures: FUTURES,
    } satisfies DebriefRequest);
  } catch {
    inThisThread(sim, done);
  }
}

function inThisThread(sim: HospitalSim, done: (d: Debrief) => void): void {
  setTimeout(() => {
    if (session?.sim !== sim) return;
    done(buildDebrief(sim, { withExpert: true, factory: createGame }));
    let k = 0;
    const next = () => {
      if (session?.sim !== sim || ++k > FUTURES) return;
      futures.value = [
        ...futures.value,
        runFuture(sim.scenario, sim.state.seed, sim.state.tick, k, createGame),
      ];
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
  }, 0);
}

/** Detiene la partida en curso (al volver al menú). */
export function endSession(): void {
  saveGame();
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

/** Órdenes que siempre son de la planta de la misión (avisos, reglas de alerta, comunicación). */
const FOCUS_ACTIONS = new Set<Action['type']>([
  'resolveEvent',
  'setAlertRule',
  'communicate',
  'startInvestigation',
  'minigameReward',
]);

/**
 * Envía una orden al motor (se aplica en el siguiente tick). Las órdenes de planta van a la planta que se
 * está mirando; las de la misión, a la planta de la misión.
 */
export function dispatch(action: Action): void {
  const { sim } = getSession();
  const f = floor.value;
  if (f && f !== sim.focus && !FOCUS_ACTIONS.has(action.type)) sim.dispatchTo(f, action);
  else sim.dispatch(action);
  pendingActions.value = [...pendingActions.value, action];
}

/** Orden para todo el hospital (material compartido, vacunación del personal). */
export function dispatchHospital(action: HospitalAction): void {
  getSession().sim.dispatchTo(null, action);
}

/** Cambia la planta que se está mirando (la vista y las órdenes de planta pasan a esa planta). */
export function goToFloor(unitId: string): void {
  if (!session || !session.sim.units[unitId]) return;
  commonFloor.value = null;
  outside.value = false;
  floor.value = unitId;
  selectedBed.value = null;
  // El cuaderno del investigador es de la planta de la misión.
  if (unitId !== session.sim.focus) detective.value = false;
  floorView.value = unitId === session.sim.focus ? view.value : session.sim.unitView(unitId);
}

/**
 * Va a las zonas comunes: solo se miran, así que los paneles y las órdenes vuelven a la planta de la misión.
 */
export function goToArea(level: number): void {
  if (!session) return;
  goToFloor(session.sim.focus);
  detective.value = false;
  commonFloor.value = level;
}

/** Id de la planta que se está mirando (la de la misión si no se ha cambiado). */
export function viewedUnit(): string {
  const { sim } = getSession();
  const f = floor.value;
  return f && sim.units[f] ? f : sim.focus;
}

/** ¿Se está mirando la planta de la misión? */
export function onMissionFloor(): boolean {
  return viewedUnit() === getSession().sim.focus;
}

/** Escenario (unidad) de la planta que se está mirando: costes, plano, microorganismos. */
export function viewedScenario(): HospitalSim['scenario'] {
  const { sim } = getSession();
  return sim.units[viewedUnit()]!.scenario;
}

/** Plano de la planta que se está mirando. */
export function viewedMap(): ParsedMap {
  const { sim } = getSession();
  return sim.units[viewedUnit()]!.map;
}

/**
 * Microorganismo que se sigue en todas las plantas: el del brote de la misión. Todas las plantas lo tienen
 * (el brote puede saltar de planta), así que el estado de las camas se lee igual en todo el edificio.
 */
export function missionPathogen(): string {
  return getSession().sim.scenario.pathogens[0]!.id;
}

/** El aviso que toca mostrar: abierto, sin respuesta enviada y no dejado para luego. */
export function nextDialog(v: SimView): SimView['dialogs']['open'][number] | undefined {
  return v.dialogs.open.find(
    (d) =>
      !deferred.value.includes(d.id) && !isPending((a) => a.type === 'resolveEvent' && a.dialogId === d.id),
  );
}

/** ¿Hay ya una orden pendiente de este tipo (y para este objetivo)? Evita dobles clics. */
export function isPending(match: (a: Action) => boolean): boolean {
  return pendingActions.value.some(match);
}
