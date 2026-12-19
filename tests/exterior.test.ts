import { describe, expect, it } from 'vitest';
import type { EventId, ObservableEvent, SimView } from '../src/engine';
import { STREET_ITEMS, streetItems, streetMoments } from '../src/game/logic/exterior';
import { createGame } from '../src/scenarios';
import { uciKpc } from '../src/scenarios';
import { dictionaries } from '../src/i18n';

const game = createGame(uciKpc, 7);
const base = { ...game.getView(), tick: 1000 };
const quiet = game.hospitalView();

function dialog(eventId: EventId, over: object = {}) {
  return {
    id: eventId,
    eventId,
    openedTick: 990,
    expiresTick: 1040,
    options: [],
    defaultOption: '',
    data: {},
    ...over,
  };
}
const withDialogs = (open: object[], resolved: object[] = []) =>
  ({ ...base, dialogs: { open, resolved } }) as unknown as SimView;

describe('exterior del hospital', () => {
  it('al empezar no pasa nada especial en la entrada', () => {
    expect(streetItems(base, quiet)).toEqual([]);
  });

  it('el periodista trae la furgoneta, que se va al día siguiente de responder', () => {
    expect(streetItems(withDialogs([dialog('journalist')]), quiet)).toEqual(['press']);
    const answered = (resolvedTick: number) =>
      withDialogs([], [dialog('journalist', { option: 'deny', resolvedTick })]);
    expect(streetItems(answered(980), quiet)).toEqual(['press']);
    expect(streetItems(answered(970), quiet)).toEqual([]);
  });

  it('un traslado solo trae ambulancia si se acepta', () => {
    const answer = (option: string) =>
      streetItems(withDialogs([], [dialog('kpcTransfer', { option, resolvedTick: 995 })]), quiet);
    expect(answer('acceptPrecautions')).toEqual(['transfer']);
    expect(answer('refuse')).toEqual([]);
  });

  it('refleja las decisiones del jugador: Salud Pública, campañas, limpieza e ingresos', () => {
    const v = {
      ...base,
      admissionsOpen: false,
      levers: {
        ...base.levers,
        reinforcedCleaning: true,
        campaigns: [{ tick: 900, strength: 1 }],
        communications: { management: null, publicHealth: 999 },
      },
    };
    expect(streetItems(v, { ...quiet, vaccinationCampaign: 950 })).toEqual([
      'health',
      'closed',
      'hygiene',
      'vaccination',
      'cleaning',
    ]);
  });

  it('la reputación se nota en la puerta', () => {
    const at = (reputation: number) =>
      streetItems({ ...base, meters: { ...base.meters, reputation } }, quiet);
    expect(at(20)).toEqual(['protest']);
    expect(at(60)).toEqual([]);
    expect(at(90)).toEqual(['thanks']);
  });

  it('no mira el estado de los pacientes: dos plantas distintas, la misma entrada', () => {
    const sick = { ...base, beds: base.beds.map((b) => ({ ...b, patient: null })) };
    expect(streetItems(sick, quiet)).toEqual(streetItems(base, quiet));
  });

  it('un ingreso llega en ambulancia y un alta sale por la puerta; una muerte no se dibuja', () => {
    const bed = base.beds.find((b) => b.patient)!;
    const admission = { type: 'admission', tick: 1, patientId: bed.patient!.id, bedId: bed.id };
    const beds = [{ ...bed, patient: { ...bed.patient!, transferIn: true } }];
    const events = (list: object[]) => ({ events: list as ObservableEvent[], beds });
    expect(streetMoments(events([admission]))).toEqual({ arrivals: ['transfer'], discharge: false });
    expect(streetMoments(events([{ type: 'discharge' }]))).toEqual({ arrivals: [], discharge: true });
    expect(streetMoments(events([{ type: 'death' }]))).toEqual({ arrivals: [], discharge: false });
  });

  it('cada cosa tiene su nombre en los tres idiomas', () => {
    for (const lang of ['ca', 'es', 'en'] as const) {
      const ui = (dictionaries[lang] as { ui: { exterior: { item: Record<string, string> } } }).ui;
      for (const id of STREET_ITEMS) expect(ui.exterior.item[id], `${lang}.${id}`).toBeTruthy();
    }
  });
});
