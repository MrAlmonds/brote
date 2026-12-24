// Punto de entrada público del motor de simulación.
// Regla: TypeScript puro. Sin Three.js, sin Phaser, sin Preact y sin DOM (lo vigilan ESLint y tests/engine-purity.test.ts).

export { createSim, replay, type Sim, type SimFactory, type SimOptions } from './sim';
export {
  createHospital,
  replayHospital,
  type HospitalAction,
  type HospitalDef,
  type HospitalLogged,
  type HospitalSim,
  type HospitalView,
  type FloorView,
  type Crossing,
} from './hospital';
export { STRATEGIES, STRATEGY_BY_ID, playStrategy, type StrategyId } from './strategies';
export {
  buildDebrief,
  runCounterfactual,
  runExpert,
  runFuture,
  runUsual,
  summarizeFutures,
  type ChanceRange,
  type CounterfactualRun,
  type ExpertRun,
  type DebriefOptions,
  type Debrief,
  type HospitalReview,
  type UnitReview,
  type AlertReview,
  type DeathsReview,
  type OperatingRoomReview,
  type SterilizationReview,
  type TimelineDay,
} from './debrief';
export {
  computeResult,
  truthSummary,
  type TruthSummary,
  type GameResult,
  type ScoreItem,
  type ObjectiveResult,
} from './scoring';
export {
  ACHIEVEMENTS,
  ACHIEVEMENT_IDS,
  achievementsOf,
  earnedAchievements,
  type AchievementContext,
  type AchievementDef,
} from './achievements';
export { filmReel, WARD_ROUTES, type FilmCarrier, type FilmDeath, type FilmReel } from './film';
export { reviewLines, type Breakpoint, type CaseChain, type LinesReview } from './linesReview';
export { dialogOptionCost, EVENT_SPECS } from './events';
export { screeningCoverage } from './meters';
export { BUNDLES, canAfford } from './levers';
export type {
  SimView,
  BedView,
  PatientView,
  ObservableEvent,
  ObservedCause,
  OperatingRoomView,
  StaffView,
  BedsideView,
  SwabView,
  BuildingView,
  FrontDoorView,
  SterilizationView,
  LotView,
} from './view';
export { parseMap, type ParsedMap, type TileKind } from './map';
export { Rng, RngStreams, hashString } from './rng';
export { hashState, stableStringify } from './hash';
export { funnelLimit, funnelZone } from './surveillance';
export type { SurveillanceView, WeekPoint, FunnelView, FunnelPoint, DetectedCase } from './surveillance';
export * from './time';
export type * from './types';
