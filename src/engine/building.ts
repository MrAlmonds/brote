// El edificio como fuente de infección: el aire (obra, esporas de Aspergillus, ambiente protegido) y el agua
// (Legionella en la red de agua caliente). Dos riesgos que no se transmiten de persona a persona y que no se
// controlan con las manos: se controlan con la obra sellada, los filtros y el agua en movimiento.
//
// El modelo es el mismo para los dos: un nivel del edificio (esporas en el aire, Legionella en el agua) que
// sube y baja con lo que pasa y con lo que hace el jugador, y un riesgo diario por paciente proporcional a
// ese nivel. Lo que cambia es quién está expuesto: el aire solo afecta a quien respira cerca de la obra (y
// el ambiente protegido lo filtra), y el agua, a quien se ducha o bebe de ella.
//
// Los valores epidemiológicos llevan su fuente o REF_TODO en el escenario, no aquí.

import { adjustMeter, canAfford, charge } from './accounting';
import type { ParsedMap } from './map';
import { colonize } from './transmission';
import { dayOf, TICKS_PER_DAY } from './time';
import type { RngStreams } from './rng';
import type { Action, BuildingState, ScenarioDef, SimEvent, SimState, WaterDef, AirDef } from './types';

export const BUILDING_ACTIONS = new Set<Action['type']>(['sealWorks', 'upgradeFilters', 'flushWater']);

export function createBuildingState(air: AirDef, water: WaterDef): BuildingState {
  return {
    spores: air.baseline,
    sealed: false,
    hepa: false,
    legionella: water.start,
    lastFlushTick: null,
    airCases: 0,
    waterCases: 0,
    protectedDays: 0,
    exposedDays: 0,
    measured: null,
    flushes: 0,
    peakSpores: air.baseline,
    peakLegionella: water.start,
  };
}

/** Si la obra de fuera está removiendo tierra hoy. */
export function worksToday(air: AirDef, tick: number): boolean {
  const day = dayOf(tick);
  return day >= air.works.fromDay && day <= air.works.toDay;
}

/** Hacia dónde tira el nivel de esporas ahora mismo. */
function sporeTarget(air: AirDef, st: BuildingState, tick: number): number {
  if (!worksToday(air, tick)) return air.baseline;
  const raw = air.worksLevel;
  return st.sealed ? air.baseline + (raw - air.baseline) * air.protection.sealedWorks : raw;
}

/** Lo que llega al paciente de lo que hay en el aire del edificio, según dónde duerme y qué filtro hay. */
export function airFactor(air: AirDef, st: BuildingState, protectedRoom: boolean): number {
  if (!protectedRoom) return 1;
  return air.protection.protectedRoom * (st.hepa ? air.protection.hepaUpgrade : 1);
}

/** Una hora de edificio: el aire y el agua suben o bajan, y quien está expuesto corre su riesgo. */
export function buildingHour(
  state: SimState,
  scenario: ScenarioDef,
  map: ParsedMap,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const air = scenario.air;
  const water = scenario.water;
  const st = state.building;
  if (!air || !water || !st) return;

  // Aire: el nivel se acerca a su objetivo con la semivida del recambio de aire de la planta.
  const k = Math.pow(0.5, 1 / air.halfLifeHours);
  const target = sporeTarget(air, st, tick);
  st.spores = target + (st.spores - target) * k;

  // Agua: se ensucia sola si nadie mueve la red, y la purga la deja casi a cero durante un tiempo.
  const since = st.lastFlushTick === null ? Infinity : tick - st.lastFlushTick;
  if (since > water.flushHours) st.legionella = Math.min(1, st.legionella + water.growthPerDay / 24);
  // Máximos reales, solo para el informe final (nunca salen en la vista).
  st.peakSpores = Math.max(st.peakSpores, st.spores);
  st.peakLegionella = Math.max(st.peakLegionella, st.legionella);

  const protectedRooms = new Set(map.rooms.filter((r) => r.air === 'protected').map((r) => r.id));
  const roomOfBed = new Map(state.beds.map((b) => [b.id, b.roomId]));
  const airRng = streams.stream('air');
  const waterRng = streams.stream('water');
  for (const p of Object.values(state.patients)) {
    const inProtected = protectedRooms.has(roomOfBed.get(p.bedId) ?? '');
    const frail = p.immunosuppressed ? air.immunosuppressedRisk : 1;
    if (inProtected) st.protectedDays += 1 / 24;
    else if (p.immunosuppressed) st.exposedDays += 1 / 24;
    // Aspergillus: lo que se respira. El ambiente protegido filtra el aire, no el riesgo de salir de la planta.
    if (p.carriage[air.pathogen]?.status === 'S') {
      const risk = (air.riskPerDay / 24) * st.spores * airFactor(air, st, inProtected) * frail;
      if (airRng.next() < risk) {
        st.airCases++;
        colonize(state, p, air.pathogen, 'air', 'air', tick, events);
        events.push({ type: 'airAcquisition', tick, patientId: p.id, bedId: p.bedId });
      }
    }
    // Legionella: el agua de la ducha y del grifo. El ambiente protegido no protege de esto.
    if (p.carriage[water.pathogen]?.status === 'S') {
      const risk =
        (water.riskPerDay / 24) * st.legionella * (p.immunosuppressed ? water.immunosuppressedRisk : 1);
      if (waterRng.next() < risk) {
        st.waterCases++;
        colonize(state, p, water.pathogen, 'water', 'water', tick, events);
        events.push({ type: 'waterAcquisition', tick, patientId: p.id, bedId: p.bedId });
      }
    }
  }

  // Aviso cuando la obra empieza: el jugador no tiene por qué estar mirando el calendario.
  if (tick % TICKS_PER_DAY === 0 && worksToday(air, tick) && dayOf(tick) === air.works.fromDay)
    events.push({ type: 'worksStarted', tick });
}

/** Órdenes del jugador sobre el edificio. Devuelve el motivo del rechazo, o null si se hizo. */
export function applyBuildingAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  tick: number,
  events: SimEvent[],
): string | null {
  const air = scenario.air;
  const water = scenario.water;
  const st = state.building;
  if (!air || !water || !st) return 'notAvailable';
  if (action.type === 'sealWorks') {
    if (st.sealed) return 'alreadyDone';
    const why = canAfford(state, air.sealCost);
    if (why) return why;
    charge(state, scenario, air.sealCost, 'sealWorks');
    st.sealed = true;
    adjustMeter(state, 'trust', 2, 'worksSealed', tick, events);
    events.push({ type: 'worksSealed', tick });
    return null;
  }
  if (action.type === 'upgradeFilters') {
    if (st.hepa) return 'alreadyDone';
    const why = canAfford(state, air.hepaCost);
    if (why) return why;
    charge(state, scenario, air.hepaCost, 'upgradeFilters');
    st.hepa = true;
    events.push({ type: 'filtersUpgraded', tick });
    return null;
  }
  if (action.type === 'flushWater') {
    const why = canAfford(state, water.flushCost);
    if (why) return why;
    charge(state, scenario, water.flushCost, 'flushWater');
    st.legionella = Math.max(0, st.legionella * water.flushEffect);
    st.lastFlushTick = tick;
    st.flushes += 1;
    st.measured = null;
    events.push({ type: 'waterFlushed', tick });
    return null;
  }
  return 'notAvailable';
}
