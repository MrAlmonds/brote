// Punto de entrada público del motor de simulación.
// Regla: TypeScript puro. Sin Phaser, sin Preact y sin DOM (lo vigilan ESLint y tests/engine-purity.test.ts).

export { createSim, replay, type Sim } from './sim';
export type { SimView, BedView, PatientView, ObservableEvent } from './view';
export { parseMap, type ParsedMap, type TileKind } from './map';
export { Rng, RngStreams, hashString } from './rng';
export { hashState, stableStringify } from './hash';
export type { SurveillanceView, WeekPoint, FunnelView, FunnelPoint } from './surveillance';
export * from './time';
export type * from './types';
