// Quirófanos: circuito quirúrgico de los escenarios con cirugía.
//
// Cada paciente quirúrgico espera su intervención en la cama (tiempo mínimo desde el ingreso) y pasa a un
// quirófano libre dentro del horario del programa. El quirófano guarda una contaminación por
// microorganismo: la dejan los pacientes portadores, decae sola con el tiempo y baja con la limpieza entre
// casos (rutinaria o minuciosa, decisión del jugador) y con la limpieza profunda. Un paciente sano que entra
// en un quirófano contaminado puede sembrarse la herida: se coloniza y, ya operado, puede acabar en ISQ.
//
// Todo el azar sale de generadores derivados de (semilla, paciente), igual en la partida y su contrafactual.

import { adjustMeter } from './accounting';
import { clamp } from './math';
import type { RngStreams } from './rng';
import { takeSet } from './sterilization';
import { colonize, decay, reduceContamination } from './transmission';
import type { MapDef, OperatingRoom, Patient, ScenarioDef, SimEvent, SimState } from './types';

export function createOperatingRooms(
  scenario: ScenarioDef,
  map: Pick<MapDef, 'rooms'>,
  pathogenIds: readonly string[],
): OperatingRoom[] {
  if (!scenario.surgery) return [];
  return map.rooms
    .filter((r) => r.kind === 'operating')
    .map((r) => ({
      roomId: r.id,
      patientId: null,
      busyUntilTick: 0,
      cleaning: false,
      contamination: Object.fromEntries(pathogenIds.map((id) => [id, { level: 0, strainId: null }])),
      cases: 0,
      seeded: 0,
    }));
}

const isCarrier = (p: Patient, pathogen: string): boolean => {
  const s = p.carriage[pathogen]?.status;
  return s === 'C' || s === 'I';
};

/** Una hora del circuito quirúrgico: terminar casos y limpiezas, y empezar casos nuevos. */
export function surgeryHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  hour: number,
  events: SimEvent[],
): void {
  const cfg = scenario.surgery;
  if (!cfg) return;
  const mode = state.orTurnover;

  for (const or of state.operatingRooms) {
    for (const p of scenario.pathogens) decay(or.contamination[p.id]!, p.transmission.surfaceHalfLifeDays);

    // 1. Terminar la intervención o la limpieza en curso.
    if (or.busyUntilTick <= tick && or.patientId) {
      const patient = state.patients[or.patientId];
      if (patient?.surgery) {
        patient.surgery = { ...patient.surgery, status: 'done', endTick: tick };
        patient.plannedLeaveTick = Math.max(patient.plannedLeaveTick, tick + cfg.postOpMinHours);
        events.push({
          type: 'surgeryEnd',
          tick,
          patientId: patient.id,
          roomId: or.roomId,
          bedId: patient.bedId,
        });
        for (const p of scenario.pathogens) {
          if (!isCarrier(patient, p.id)) continue;
          const c = or.contamination[p.id]!;
          c.level = clamp(c.level + cfg.shedByCarrier, 0, 1);
          c.strainId = patient.carriage[p.id]!.strainId;
          c.from = patient.id;
        }
      }
      state.stats.surgeries++;
      or.cases++;
      or.patientId = null;
      // Limpieza entre casos: rutinaria o minuciosa.
      for (const p of scenario.pathogens)
        reduceContamination(
          or.contamination[p.id]!,
          mode === 'thorough' ? p.cleaningEfficacy.terminal : p.cleaningEfficacy.routine,
        );
      or.cleaning = true;
      or.busyUntilTick = tick + cfg.turnoverHours[mode];
    }
    if (or.cleaning && or.busyUntilTick <= tick) or.cleaning = false;
  }

  // 2. Casos nuevos, en el horario del programa y por orden de ingreso.
  if (hour < cfg.hours.from || hour >= cfg.hours.to) return;
  const waiting = Object.values(state.patients)
    .filter(
      (p) =>
        p.surgery?.status === 'pending' && tick - p.admittedTick >= cfg.preOpHours && p.outcome !== 'death',
    )
    .sort((a, b) => a.admittedTick - b.admittedTick || (a.id < b.id ? -1 : 1));
  for (const or of state.operatingRooms) {
    if (or.cleaning || or.patientId || or.busyUntilTick > tick) continue;
    const patient = waiting[0];
    if (!patient) break;
    // Sin caja estéril no se abre: el programa se para hasta que la central libere material.
    const lot = scenario.sterilization ? takeSet(state, patient.id, tick) : null;
    if (scenario.sterilization && !lot) {
      state.stats.suspendedSurgeries++;
      const st = state.sterilization;
      if (st) {
        st.suspended++;
        // Un aviso por parada, no uno por hora.
        if (st.lastSuspendedTick !== tick - 1) {
          events.push({
            type: 'surgerySuspended',
            tick,
            roomId: or.roomId,
            patientId: patient.id,
            reason: 'noSterileSet',
          });
          // Parar el programa tiene su precio en la dirección (diseño de juego: un rato de quirófano
          // perdido pesa menos que un paciente operado con material no estéril).
          if (!state.background) adjustMeter(state, 'trust', -0.3, 'surgerySuspended', tick, events);
        }
        st.lastSuspendedTick = tick;
      }
      break;
    }
    waiting.shift();
    const dur = Math.max(
      1,
      Math.round(
        streams
          .deriveChance(`orDur:${patient.arrivalIndex}`)
          .lognormal(cfg.duration.medianHours, cfg.duration.sigma),
      ),
    );
    patient.surgery = {
      status: 'inOr',
      orId: or.roomId,
      startTick: tick,
      endTick: tick + dur,
      lotId: lot?.id ?? null,
    };
    or.patientId = patient.id;
    or.busyUntilTick = tick + dur;
    events.push({ type: 'surgeryStart', tick, patientId: patient.id, roomId: or.roomId });
    // Siembra de la herida desde el quirófano (un sorteo fijo por paciente y microorganismo).
    for (const p of scenario.pathogens) {
      const c = or.contamination[p.id]!;
      const u = streams.deriveChance(`orSeed:${patient.arrivalIndex}:${p.id}`).next();
      if (patient.carriage[p.id]?.status === 'S' && c.strainId && u < cfg.woundSeedingPerLevel * c.level) {
        colonize(state, patient, p.id, c.strainId, 'environment', tick, events, { from: c.from });
        or.seeded++;
      }
    }
    // Material de un ciclo que no esterilizó: la caja trae lo suyo, pase lo que pase en el quirófano.
    if (lot?.failed && scenario.sterilization) {
      state.stats.unsterileSets++;
      const first = scenario.pathogens[0];
      const u = streams.deriveChance(`orSet:${patient.arrivalIndex}`).next();
      if (first && patient.carriage[first.id]?.status === 'S' && u < scenario.sterilization.failedSetRisk) {
        colonize(state, patient, first.id, `lot:${lot.id}`, 'environment', tick, events, {});
        or.seeded++;
      }
    }
  }
}

/** Limpieza profunda de un quirófano libre: lo deja fuera de servicio unas horas y casi sin contaminación. */
export function deepCleanOperatingRoom(
  state: SimState,
  scenario: ScenarioDef,
  roomId: string,
  tick: number,
  events: SimEvent[],
): string | null {
  const cfg = scenario.surgery;
  const or = state.operatingRooms.find((o) => o.roomId === roomId);
  if (!cfg || !or) return 'unknownRoom';
  if (or.patientId) return 'roomOccupied';
  for (const p of scenario.pathogens) reduceContamination(or.contamination[p.id]!, p.cleaningEfficacy.uv);
  or.cleaning = true;
  or.busyUntilTick = Math.max(or.busyUntilTick, tick) + cfg.deepCleanHours;
  events.push({ type: 'orCleaned', tick, roomId, kind: 'deep' });
  return null;
}
