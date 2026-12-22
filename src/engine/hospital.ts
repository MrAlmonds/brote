// Hospital multiplanta: varias unidades (cada una con su simulación) en un mismo edificio.
//
// Contrato:
//   - Una misión se juega en una planta (la del escenario); las demás plantas siguen vivas como plantas de
//     fondo: sin medidores propios ni diálogos, pero con sus pacientes, su personal y su laboratorio.
//   - Presupuesto, horas del equipo de PCI y medidores son del hospital: el mismo objeto en todas las plantas.
//   - En cada tick las plantas avanzan en orden fijo y después el hospital resuelve lo que las conecta:
//       traslados entre plantas (al dar el alta), reingresos desde casa con la alerta de la historia clínica,
//       material móvil compartido y gripe entre el personal (la cafetería es donde se mezcla).
//   - La interfaz Sim se mantiene: `state`, `getView()` y `getTruth()` son los de la planta de la misión.
//     `units` da acceso a las demás plantas y `hospitalView()` resume el edificio (solo lo conocido).
//   - Toda acción se registra en `log` con su planta; `replayHospital` reproduce la partida exacta.

import { createPatient } from './agents/patients';
import { canAfford, charge } from './levers';
import { RngStreams, type RngState } from './rng';
import { createSim, type Sim, type SimOptions } from './sim';
import { dayOf, hourOf, TICKS_PER_DAY } from './time';
import { colonize } from './transmission';
import type {
  Action,
  Cost,
  KnownCarriage,
  Meters,
  Patient,
  PathogenDef,
  PathogenId,
  PatientId,
  ScenarioDef,
  SimEvent,
  SimState,
} from './types';

// ─── Definición del edificio ─────────────────────────────────────────────────

export interface FloorDef {
  level: number;
  /** Escenario (unidad con camas) de esta planta, o null en las plantas comunes. */
  unitId: string | null;
  /** Zonas comunes de la planta (para la vista): vestíbulo, Urgencias, cafetería, laboratorio, farmacia. */
  areas: readonly string[];
}

export interface HospitalDef {
  floors: readonly FloorDef[];
  flows: readonly { from: string; to: string; prob: number }[];
  transferWaitHours: number;
  readmission: { prob: number; days: { min: number; max: number } };
  equipment: {
    devices: readonly string[];
    visitsPerHour: number;
    contaminationProb: number;
    transferProb: number;
    disinfection: { routine: number; reinforced: number };
    reinforcedCostPerWeek: Cost;
  };
  flu: {
    startDay: number;
    seasonDays: number;
    transmissionPerDay: number;
    seedCases: number;
    infectiousDays: number;
    absenceDays: number;
    vaccinatedFraction: number;
    vaccineEffectiveness: number;
    campaignCoverage: number;
    campaignCost: Cost;
  };
}

/** Acciones que son del hospital entero, no de una planta. */
export type HospitalAction =
  { type: 'setEquipmentDisinfection'; enabled: boolean } | { type: 'staffVaccination' };

export interface HospitalLogged {
  tick: number;
  /** Planta a la que va la acción (null = acción del hospital). */
  unitId: string | null;
  action: Action | HospitalAction;
  rejected?: string;
}

interface EquipmentState {
  id: string;
  /** Cepa que lleva el aparato por microorganismo (null = limpio). */
  contamination: Record<PathogenId, string | null>;
  /** Planta del paciente que contaminó el aparato (para saber si el contagio cruzó de planta). */
  source?: Record<PathogenId, string>;
  /** Y de qué paciente (verdad: solo para reconstruir los contagios en el informe). */
  patient?: Record<PathogenId, PatientId>;
}

interface FluState {
  /** Tick hasta el que cada persona contagia (clave planta/persona). */
  infectiousUntil: Record<string, number>;
  /** Personas que ya han pasado la gripe (no se reinfectan). */
  recovered: Record<string, true>;
  vaccinated: Record<string, true>;
  cases: number;
}

/**
 * Un microorganismo que entra en una planta con un paciente o con el material (estado REAL: solo para el
 * informe final). `flagged`: el aviso viajó con el paciente (positivo conocido o alerta en la historia).
 */
export interface Crossing {
  tick: number;
  pathogen: PathogenId;
  /** Planta de origen; 'home' en un reingreso. */
  from: string;
  to: string;
  route: 'transfer' | 'readmission' | 'equipment';
  flagged: boolean;
}

export interface HospitalState {
  tick: number;
  rng: Record<string, RngState>;
  pendingReadmissions: {
    unitId: string;
    leftTick: number;
    dueTick: number;
    patient: Patient;
    alert: PathogenId[];
  }[];
  nextReadmission: number;
  nextTransfer: number;
  equipment: EquipmentState[];
  equipmentReinforced: boolean;
  /** Tick del último cobro semanal de la limpieza reforzada del material. */
  equipmentPaidWeek: number;
  flu: FluState;
  vaccinationCampaign: number | null;
  log: HospitalLogged[];
  pending: { unitId: string | null; action: Action | HospitalAction }[];
  stats: { transfers: number; readmissions: number; equipmentAcquisitions: number; fluCases: number };
  crossings: Crossing[];
}

export interface FloorView {
  level: number;
  unitId: string | null;
  areas: readonly string[];
  /** Solo plantas con camas: */
  beds?: number;
  occupied?: number;
  /** Pacientes con un positivo conocido (de cualquier microorganismo). */
  knownPositive?: number;
  /** Alertas de vigilancia abiertas (no descartadas) en la planta. */
  alerts?: number;
  /** Personal de baja ahora. */
  absentStaff?: number;
  /** Pacientes que esperan cama en la planta (traslados y reingresos). */
  waiting?: number;
}

export interface HospitalView {
  tick: number;
  focus: string;
  floors: FloorView[];
  equipmentReinforced: boolean;
  /** Gripe entre el personal (lo que se sabe: bajas, no contagios). */
  flu: { season: boolean; absentNow: number; cases: number; vaccinated: number; staff: number };
  vaccinationCampaign: number | null;
  stats: { transfers: number; readmissions: number };
}

export interface HospitalSim extends Sim {
  readonly hospital: HospitalDef;
  readonly focus: string;
  readonly units: Readonly<Record<string, Sim>>;
  readonly hstate: Readonly<HospitalState>;
  /** Acción en otra planta (o del hospital, con unitId null). */
  dispatchTo(unitId: string | null, action: Action | HospitalAction): void;
  hospitalView(): HospitalView;
  /** Vista de cualquier planta (solo lo conocido). */
  unitView(unitId: string): ReturnType<Sim['getView']>;
  readonly log: readonly HospitalLogged[];
}

export interface HospitalOptions extends Omit<SimOptions, 'background' | 'shared' | 'onDischarge'> {
  /** Escenarios de las plantas (por id). Por defecto, todas las plantas del edificio. */
  scenarios: Readonly<Record<string, ScenarioDef>>;
}

const HOSPITAL_ACTIONS = new Set(['setEquipmentDisinfection', 'staffVaccination']);

function isHospitalAction(a: Action | HospitalAction): a is HospitalAction {
  return HOSPITAL_ACTIONS.has(a.type);
}

/** Planta de fondo: añade el microorganismo de la misión si no lo tiene (el brote puede saltar de planta). */
function unitScenario(base: ScenarioDef, focus: ScenarioDef, isFocus: boolean): ScenarioDef {
  if (isFocus) return base;
  const outbreak = focus.pathogens[0]!;
  const pathogens: PathogenDef[] = [...base.pathogens];
  if (!pathogens.some((p) => p.id === outbreak.id)) pathogens.push(outbreak);
  return { ...base, durationDays: focus.durationDays, pathogens };
}

const UNIT_SEED_SALT: Record<string, number> = {};
function unitSeed(seed: number, unitId: string): number {
  let h = UNIT_SEED_SALT[unitId];
  if (h === undefined) {
    h = 0;
    for (let i = 0; i < unitId.length; i++) h = (Math.imul(h, 31) + unitId.charCodeAt(i)) >>> 0;
    UNIT_SEED_SALT[unitId] = h;
  }
  return (seed ^ h) >>> 0;
}

function isPositive(k: KnownCarriage | undefined): boolean {
  return k === 'colonized' || k === 'infected';
}

/** Copia de un paciente para otra planta: nuevo id y orden de llegada, mismo estado real. */
function clonePatient(p: Patient, id: string, arrivalIndex: number, dest: ScenarioDef): Patient {
  const carriage = structuredClone(p.carriage);
  for (const def of dest.pathogens)
    carriage[def.id] ??= {
      status: 'S',
      strainId: null,
      sinceTick: 0,
      acquiredBy: null,
      colonizedTick: null,
      infectedTick: null,
      site: null,
    };
  return {
    ...structuredClone(p),
    id,
    arrivalIndex,
    carriage,
    precautions: { contact: false, isolation: false },
    transferIn: true,
  };
}

export function createHospital(
  def: HospitalDef,
  focusScenario: ScenarioDef,
  seed: number,
  options: HospitalOptions,
): HospitalSim {
  const focus = focusScenario.id;
  const hs: HospitalState = {
    tick: 0,
    rng: {},
    pendingReadmissions: [],
    nextReadmission: 0,
    nextTransfer: 0,
    equipment: def.equipment.devices.map((id) => ({ id, contamination: {} })),
    equipmentReinforced: false,
    equipmentPaidWeek: -1,
    flu: { infectiousUntil: {}, recovered: {}, vaccinated: {}, cases: 0 },
    vaccinationCampaign: null,
    log: [],
    pending: [],
    stats: { transfers: 0, readmissions: 0, equipmentAcquisitions: 0, fluCases: 0 },
    crossings: [],
  };
  const streams = new RngStreams(seed >>> 0, hs.rng, options.chance);

  const unitIds = def.floors
    .map((f) => f.unitId)
    .filter((u): u is string => u !== null && !!options.scenarios[u]);
  if (!unitIds.includes(focus)) unitIds.push(focus);
  const scenarioOf: Record<string, ScenarioDef> = {};
  for (const u of unitIds)
    scenarioOf[u] = unitScenario(
      u === focus ? focusScenario : options.scenarios[u]!,
      focusScenario,
      u === focus,
    );

  const flowsFrom = (u: string) => def.flows.filter((f) => f.from === u && unitIds.includes(f.to));
  const prefix: Record<string, string> = {};
  unitIds.forEach((u, i) => (prefix[u] = String.fromCharCode(65 + i)));

  const units: Record<string, Sim> = {};
  let shared: { meters: Meters; ledger: SimState['ledger'] } | undefined;

  /** Al dar el alta: traslado a otra planta, reingreso futuro o nada. Un sorteo fijo por paciente. */
  function onDischarge(unitId: string) {
    return (p: Patient, tick: number): string | null => {
      const r = streams.derive(`dc:${unitId}:${p.arrivalIndex}`);
      const [u, v, w] = [r.next(), r.next(), r.next()];
      let acc = 0;
      for (const f of flowsFrom(unitId)) {
        acc += f.prob;
        if (u < acc) {
          const dest = units[f.to]!;
          const destSc = scenarioOf[f.to]!;
          const idx = 5_000_000 + hs.nextTransfer++;
          const moved = clonePatient(p, `${prefix[unitId]}${p.id}`, idx, destSc);
          // Nueva estancia en la planta de destino (con la distribución de su servicio).
          const svc = destSc.services[0]!;
          const los = Math.max(
            TICKS_PER_DAY,
            Math.round(r.lognormal(svc.los.medianDays, svc.los.sigma) * TICKS_PER_DAY),
          );
          moved.plannedLeaveTick = tick + los;
          moved.devices.mv = false;
          moved.outcome = r.bernoulli(svc.baselineMortality) ? 'death' : 'discharge';
          const known = units[unitId]!.state.lab.known[p.id];
          const alert = destSc.pathogens
            .map((d) => d.id)
            .filter((id) => isPositive(known?.status[id]) || known?.alert?.includes(id));
          for (const d of destSc.pathogens) {
            const c = moved.carriage[d.id];
            if (c && (c.status === 'C' || c.status === 'I'))
              hs.crossings.push({
                tick,
                pathogen: d.id,
                from: unitId,
                to: f.to,
                route: 'transfer',
                flagged: alert.includes(d.id),
              });
          }
          dest.receive({
            patient: moved,
            from: unitId,
            kind: 'transfer',
            alert,
            untilTick: tick + def.transferWaitHours,
          });
          hs.stats.transfers++;
          return f.to;
        }
      }
      if (v < def.readmission.prob) {
        const span = def.readmission.days.max - def.readmission.days.min;
        const days = def.readmission.days.min + Math.floor(w * (span + 1));
        const known = units[unitId]!.state.lab.known[p.id];
        const alert = Object.keys(p.carriage).filter(
          (id) => isPositive(known?.status[id]) || known?.alert?.includes(id),
        );
        hs.pendingReadmissions.push({
          unitId,
          leftTick: tick,
          dueTick: tick + days * TICKS_PER_DAY,
          patient: structuredClone(p),
          alert,
        });
      }
      return null;
    };
  }

  for (const u of unitIds) {
    const isFocus = u === focus;
    const sim = createSim(scenarioOf[u]!, isFocus ? seed : unitSeed(seed, u), {
      ignoreGameOver: options.ignoreGameOver || !isFocus,
      chance: options.chance,
      background: !isFocus,
      shared,
      onDischarge: onDischarge(u),
    });
    if (isFocus) shared = { meters: sim.state.meters, ledger: sim.state.ledger };
    units[u] = sim;
  }
  // Las plantas creadas antes que la de la misión también comparten sus medidores.
  for (const u of unitIds) {
    const st = units[u]!.state as SimState;
    st.meters = shared!.meters;
    st.ledger = shared!.ledger;
  }
  const focusSim = units[focus]!;

  // Personal vacunado de base (un sorteo fijo por persona).
  for (const u of unitIds)
    for (const s of units[u]!.state.staff) {
      const key = `${u}/${s.id}`;
      if (streams.derive(`vac:${key}`).bernoulli(def.flu.vaccinatedFraction)) hs.flu.vaccinated[key] = true;
    }

  // ─── Lo que conecta las plantas ────────────────────────────────────────────

  function readmissions(tick: number): void {
    hs.pendingReadmissions = hs.pendingReadmissions.filter((r) => {
      if (tick < r.dueTick) return true;
      const sc = scenarioOf[r.unitId]!;
      const idx = 9_000_000 + hs.nextReadmission++;
      const fresh = createPatient(sc, streams, { arrivalIndex: idx, service: sc.services[0]! }, '', tick);
      const rr = streams.derive(`readmit:${idx}`);
      // El estado real de colonización viene del ingreso anterior: se pierde con el tiempo en casa.
      const carried: PathogenId[] = [];
      for (const p of sc.pathogens) {
        const prev = r.patient.carriage[p.id];
        const u = rr.next();
        if (!prev || (prev.status !== 'C' && prev.status !== 'I')) continue;
        const away = Math.max(1, Math.round((tick - r.leftTick) / TICKS_PER_DAY));
        const stays = Math.pow(1 - p.progression.clearancePerDay, away);
        if (u < stays) carried.push(p.id);
        if (u < stays)
          fresh.carriage[p.id] = {
            status: 'C',
            strainId: prev.strainId,
            sinceTick: tick,
            acquiredBy: 'import',
            colonizedTick: tick,
            infectedTick: null,
            site: null,
          };
      }
      fresh.id = `R${String(hs.nextReadmission).padStart(4, '0')}`;
      for (const p of sc.pathogens)
        if (carried.includes(p.id))
          hs.crossings.push({
            tick,
            pathogen: p.id,
            from: 'home',
            to: r.unitId,
            route: 'readmission',
            flagged: r.alert.includes(p.id),
          });
      units[r.unitId]!.receive({
        patient: fresh,
        from: 'home',
        kind: 'readmission',
        alert: r.alert.filter((id) => id in fresh.carriage),
        untilTick: tick + def.transferWaitHours,
      });
      hs.stats.readmissions++;
      return false;
    });
  }

  function equipmentHour(tick: number): void {
    const eq = def.equipment;
    const clean = hs.equipmentReinforced ? eq.disinfection.reinforced : eq.disinfection.routine;
    // Camas ocupadas de todo el hospital, en orden estable.
    const occupied: { unitId: string; patient: Patient }[] = [];
    for (const u of unitIds)
      for (const b of units[u]!.state.beds)
        if (b.patientId) occupied.push({ unitId: u, patient: units[u]!.state.patients[b.patientId]! });
    hs.equipment.forEach((dev, d) => {
      const r = streams.deriveChance(`eq:${tick}:${d}`);
      const visits = r.poisson(eq.visitsPerHour);
      for (let i = 0; i < visits; i++) {
        const pick = r.next();
        const [uc, ut, ud] = [r.next(), r.next(), r.next()];
        if (occupied.length === 0) continue;
        const { unitId, patient } = occupied[Math.floor(pick * occupied.length)]!;
        const st = units[unitId]!.state as SimState;
        for (const p of scenarioOf[unitId]!.pathogens) {
          const ps = patient.carriage[p.id];
          if (!ps) continue;
          const strain = dev.contamination[p.id] ?? null;
          if (strain && ps.status === 'S' && ut < eq.transferProb) {
            const from = dev.source?.[p.id] ?? unitId;
            // El material viene de otra planta: aquí no se sabe de qué paciente.
            colonize(st, patient, p.id, strain, 'equipment', tick, st.events as SimEvent[], {
              from: from === unitId ? dev.patient?.[p.id] : null,
            });
            hs.stats.equipmentAcquisitions++;
            if (from !== unitId)
              hs.crossings.push({
                tick,
                pathogen: p.id,
                from,
                to: unitId,
                route: 'equipment',
                flagged: false,
              });
          } else if (!strain && (ps.status === 'C' || ps.status === 'I') && uc < eq.contaminationProb) {
            dev.contamination[p.id] = ps.strainId;
            (dev.source ??= {})[p.id] = unitId;
            (dev.patient ??= {})[p.id] = patient.id;
          }
        }
        if (ud < clean) dev.contamination = {};
      }
    });
  }

  function staffKeys(): { unitId: string; key: string; id: string }[] {
    const out = [];
    for (const u of unitIds)
      for (const s of units[u]!.state.staff) out.push({ unitId: u, key: `${u}/${s.id}`, id: s.id });
    return out;
  }

  /** Gripe entre el personal, una vez al día: se mezclan en la cafetería y en los vestuarios. */
  function fluDay(tick: number): void {
    const f = def.flu;
    const day = dayOf(tick);
    if (day < f.startDay) return;
    const season = day < f.startDay + f.seasonDays;
    const all = staffKeys();
    const r = streams.deriveChance(`flu:${day}`);
    if (day === f.startDay) {
      for (let i = 0; i < f.seedCases && all.length > 0; i++)
        infect(all[Math.floor(r.next() * all.length)]!, tick);
    }
    const infectious = all.filter((s) => (hs.flu.infectiousUntil[s.key] ?? -1) > tick).length;
    const force = season ? (f.transmissionPerDay * infectious) / Math.max(1, all.length) : 0;
    for (const s of all) {
      const u = r.next();
      if (hs.flu.recovered[s.key] || (hs.flu.infectiousUntil[s.key] ?? -1) > tick) continue;
      const protect = hs.flu.vaccinated[s.key] ? 1 - f.vaccineEffectiveness : 1;
      if (u < 1 - Math.exp(-force * protect)) infect(s, tick);
    }
  }

  function infect(s: { unitId: string; key: string; id: string }, tick: number): void {
    if (hs.flu.recovered[s.key]) return;
    hs.flu.recovered[s.key] = true;
    hs.flu.infectiousUntil[s.key] = tick + def.flu.infectiousDays * TICKS_PER_DAY;
    hs.flu.cases++;
    hs.stats.fluCases++;
    const st = units[s.unitId]!.state as SimState;
    const until = tick + def.flu.absenceDays * TICKS_PER_DAY;
    st.absentStaff[s.id] = until;
    // Se va a casa en ese momento: deja el turno en curso.
    const person = st.staff.find((x) => x.id === s.id);
    if (person) person.onDuty = false;
    (st.events as SimEvent[]).push({ type: 'staffAbsent', tick, staffId: s.id, untilTick: until });
  }

  function applyHospitalAction(a: HospitalAction): string | null {
    const st = focusSim.state as SimState;
    switch (a.type) {
      case 'setEquipmentDisinfection':
        hs.equipmentReinforced = a.enabled;
        return null;
      case 'staffVaccination': {
        if (hs.vaccinationCampaign !== null) return 'alreadyDone';
        const why = canAfford(st, def.flu.campaignCost);
        if (why) return why;
        charge(st, focusScenario, def.flu.campaignCost, 'vaccination');
        hs.vaccinationCampaign = hs.tick;
        for (const s of staffKeys())
          if (streams.derive(`vacc:${s.key}`).bernoulli(def.flu.campaignCoverage))
            hs.flu.vaccinated[s.key] = true;
        return null;
      }
    }
  }

  function weeklyEquipment(tick: number): void {
    const week = Math.floor(tick / (7 * TICKS_PER_DAY));
    if (!hs.equipmentReinforced || hs.equipmentPaidWeek === week || hourOf(tick) !== 0) return;
    const st = focusSim.state as SimState;
    if (canAfford(st, def.equipment.reinforcedCostPerWeek)) {
      hs.equipmentReinforced = false;
      return;
    }
    charge(st, focusScenario, def.equipment.reinforcedCostPerWeek, 'equipment');
    hs.equipmentPaidWeek = week;
  }

  function step(): void {
    if (focusSim.state.status !== 'running') return;
    const tick = hs.tick;
    // Acciones: las de las plantas entran en su simulación (se aplican en su step); las del hospital, aquí.
    for (const { unitId, action } of hs.pending) {
      if (unitId === null && isHospitalAction(action)) {
        const rejected = applyHospitalAction(action);
        hs.log.push(rejected ? { tick, unitId, action, rejected } : { tick, unitId, action });
      } else {
        const target = units[unitId ?? focus];
        if (!target) continue;
        target.dispatch(action as Action);
        hs.log.push({ tick, unitId: unitId ?? focus, action });
      }
    }
    hs.pending = [];
    weeklyEquipment(tick);
    readmissions(tick);
    for (const u of unitIds) units[u]!.step();
    equipmentHour(tick);
    if (hourOf(tick) === 12) fluDay(tick);
    hs.tick = tick + 1;
  }

  function unitView(unitId: string) {
    return units[unitId]!.getView();
  }

  function hospitalView(): HospitalView {
    const floors: FloorView[] = def.floors.map((f) => {
      if (!f.unitId || !units[f.unitId]) return { level: f.level, unitId: null, areas: f.areas };
      const st = units[f.unitId]!.state;
      const occupied = st.beds.filter((b) => b.patientId).length;
      const knownPositive = st.beds.filter((b) => {
        if (!b.patientId) return false;
        const k = st.lab.known[b.patientId];
        return !!k && Object.values(k.status).some(isPositive);
      }).length;
      return {
        level: f.level,
        unitId: f.unitId,
        areas: f.areas,
        beds: st.beds.length,
        occupied,
        knownPositive,
        alerts: st.surveillance.alerts.length,
        absentStaff: Object.values(st.absentStaff).filter((t) => t > hs.tick).length,
        waiting: st.inbound.length,
      };
    });
    const all = staffKeys();
    return {
      tick: hs.tick,
      focus,
      floors,
      equipmentReinforced: hs.equipmentReinforced,
      flu: {
        season: dayOf(hs.tick) >= def.flu.startDay && dayOf(hs.tick) < def.flu.startDay + def.flu.seasonDays,
        absentNow: floors.reduce((s, f) => s + (f.absentStaff ?? 0), 0),
        cases: hs.flu.cases,
        vaccinated: all.filter((s) => hs.flu.vaccinated[s.key]).length,
        staff: all.length,
      },
      vaccinationCampaign: hs.vaccinationCampaign,
      stats: { transfers: hs.stats.transfers, readmissions: hs.stats.readmissions },
    };
  }

  const sim: HospitalSim = {
    scenario: focusSim.scenario,
    map: focusSim.map,
    get state() {
      return focusSim.state;
    },
    hospital: def,
    focus,
    units,
    hstate: hs,
    log: hs.log,
    step,
    run(ticks) {
      for (let i = 0; i < ticks && focusSim.state.status === 'running'; i++) step();
    },
    runToEnd() {
      while (focusSim.state.status === 'running') step();
    },
    dispatch(action) {
      hs.pending.push({ unitId: focus, action: structuredClone(action) });
    },
    dispatchTo(unitId, action) {
      hs.pending.push({ unitId, action: structuredClone(action) });
    },
    getView: () => focusSim.getView(),
    getTruth: () => focusSim.getTruth(),
    hash() {
      const parts = unitIds.map((u) => units[u]!.hash());
      let h = 0x811c9dc5;
      const s = parts.join('|') + JSON.stringify(hs.stats) + hs.flu.cases;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
      return (h >>> 0).toString(16).padStart(8, '0');
    },
    receive: (inbound) => focusSim.receive(inbound),
    hospitalView,
    unitView,
  };
  return sim;
}

/** Reproduce una partida de hospital a partir de su semilla y su registro. */
export function replayHospital(
  def: HospitalDef,
  focusScenario: ScenarioDef,
  seed: number,
  log: readonly HospitalLogged[],
  options: HospitalOptions,
  untilTick?: number,
): HospitalSim {
  const sim = createHospital(def, focusScenario, seed, options);
  const end = untilTick ?? sim.state.endTick;
  let i = 0;
  while (sim.state.status === 'running' && sim.hstate.tick < end) {
    while (i < log.length && log[i]!.tick === sim.hstate.tick) {
      const l = log[i++]!;
      sim.dispatchTo(l.unitId, l.action);
    }
    sim.step();
  }
  return sim;
}
