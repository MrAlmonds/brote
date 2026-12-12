// Punto de entrada público del motor de simulación.
// Regla: TypeScript puro. Sin Three.js, sin Phaser, sin Preact y sin DOM (lo vigilan ESLint y tests/engine-purity.test.ts).

export { createSim, replay, type Sim, type SimOptions } from './sim';
export { STRATEGIES, STRATEGY_BY_ID, playStrategy, type StrategyId } from './strategies';
export {
  buildDebrief,
  runCounterfactual,
  runExpert,
  type DebriefOptions,
  type Debrief,
  type AlertReview,
  type TimelineDay,
} from './debrief';
export {
  computeResult,
  truthSummary,
  type GameResult,
  type ScoreItem,
  type ObjectiveResult,
} from './scoring';
export { EVENT_SPECS } from './events';
export { BUNDLES } from './levers';
export type { SimView, BedView, PatientView, ObservableEvent, StaffView } from './view';
export { parseMap, type ParsedMap, type TileKind } from './map';
export { Rng, RngStreams, hashString } from './rng';
export { hashState, stableStringify } from './hash';
export type { SurveillanceView, WeekPoint, FunnelView, FunnelPoint, DetectedCase } from './surveillance';
export * from './time';
export type * from './types';
