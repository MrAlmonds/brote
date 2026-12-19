// Qué se ve en la entrada del hospital. Puro: solo mira lo conocido (avisos, decisiones del jugador,
// medidores y resumen del edificio), nunca el estado real de los pacientes. Las muertes no se representan.

import type { EventId, HospitalView, SimView } from '../../engine';

/** De más a menos urgente: es el orden de la tarjeta y lo que se recorta si no cabe. */
export const STREET_ITEMS = [
  'press',
  'health',
  'audit',
  'flu',
  'closed',
  'erQueue',
  'transfer',
  'protest',
  'truck',
  'hygiene',
  'vaccination',
  'cleaning',
  'family',
  'thanks',
] as const;
export type StreetItem = (typeof STREET_ITEMS)[number];

const DAY = 24;
/** Horas que cada cosa se queda a la vista después de ocurrir. Decisión visual: no afecta a la simulación. */
const STAYS = {
  press: DAY,
  health: DAY,
  audit: 3 * DAY,
  er: 3 * DAY,
  transfer: 2 * DAY,
  truck: DAY,
  hygiene: 14 * DAY,
  vaccination: 7 * DAY,
  family: DAY / 2,
} as const;
const ANGRY = 35;
const GRATEFUL = 85;
const TRANSFERS: readonly EventId[] = ['kpcTransfer', 'mrsaTransfer', 'cdiffTransfer'];

type Known = Pick<SimView, 'tick' | 'dialogs' | 'levers' | 'meters' | 'admissionsOpen' | 'activeEffects'>;

export function streetItems(
  v: Known,
  h: Pick<HospitalView, 'vaccinationCampaign' | 'flu'> | null,
): StreetItem[] {
  const recent = (tick: number | null | undefined, hours: number) =>
    tick !== null && tick !== undefined && v.tick >= tick && v.tick - tick <= hours;
  const open = (id: EventId) => v.dialogs.open.some((d) => d.eventId === id);
  const resolved = (id: EventId, hours: number, option?: RegExp) =>
    v.dialogs.resolved.some(
      (d) => d.eventId === id && recent(d.resolvedTick, hours) && (!option || option.test(d.option)),
    );
  const on: Record<StreetItem, boolean> = {
    press: open('journalist') || resolved('journalist', STAYS.press),
    health: recent(v.levers.communications.publicHealth, STAYS.health),
    audit: open('externalAudit') || resolved('externalAudit', STAYS.audit),
    flu: open('fluWave') || v.activeEffects.some((e) => e.source === 'fluWave'),
    closed: !v.admissionsOpen,
    erQueue: open('erBedRequest') || resolved('erBedRequest', STAYS.er),
    transfer: TRANSFERS.some((id) => resolved(id, STAYS.transfer, /^accept/)),
    protest: v.meters.reputation < ANGRY,
    truck: resolved('rubStockout', STAYS.truck, /^emergencyPurchase$/),
    hygiene: v.levers.campaigns.some((c) => recent(c.tick, STAYS.hygiene)),
    vaccination: recent(h?.vaccinationCampaign, STAYS.vaccination),
    cleaning: v.levers.reinforcedCleaning,
    family: open('familyInfo') || resolved('familyInfo', STAYS.family),
    thanks: v.meters.reputation >= GRATEFUL,
  };
  return STREET_ITEMS.filter((id) => on[id]);
}

/** Lo que pasa justo en esta hora: ambulancias que llegan con un ingreso y altas que salen por la puerta. */
export function streetMoments(v: Pick<SimView, 'events' | 'beds'>): {
  arrivals: ('er' | 'transfer')[];
  discharge: boolean;
} {
  const arrivals: ('er' | 'transfer')[] = [];
  let discharge = false;
  for (const e of v.events) {
    if (e.type === 'discharge') discharge = true;
    if (e.type !== 'admission') continue;
    const patient = v.beds.find((b) => b.patient?.id === e.patientId)?.patient;
    arrivals.push(patient?.transferIn ? 'transfer' : 'er');
  }
  return { arrivals, discharge };
}
