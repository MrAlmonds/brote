// Lo que la interfaz hace con las herramientas a pie de cama: registro, formato, cuadros de limpieza, clones con el
// entorno y lo que cuenta el personal. El motor de estas acciones se prueba en `bedside.test.ts`.

import { describe, expect, it } from 'vitest';
import { createSim, type BedView, type ObservableEvent, type SimView, type StaffView } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import { createTranslator, dictionaries, type Locale } from '../src/i18n';
import { feedEvents } from '../src/app/feed';
import { InvestigationLog } from '../src/game/logic/investigation';
import { talk, talkLines } from '../src/game/logic/smalltalk';
import { formatCost, listOf } from '../src/ui/format';
import { caseRows, cleaningChecks, forgottenPoints } from '../src/ui/surveillance/derive';

const uci = { ...uciKpc, events: [] };
const kpc = uci.pathogens[0]!.id;
/** Vista de una planta al cabo de unas horas, para cambiarle lo que haga falta. */
function viewAt(hours: number, seed = 5): SimView {
  const sim = createSim(uci, seed);
  sim.run(hours);
  return sim.getView();
}

describe('registro: las comprobaciones salen y el ruido no', () => {
  const feed = (e: object) => feedEvents([{ tick: 1, ...e } as ObservableEvent]).length;

  it('linterna, vía, acompañamiento e hisopo quedan en el registro', () => {
    expect(feed({ type: 'cleaningChecked', bedId: 'B01', missed: ['tap'], of: 10 })).toBe(1);
    expect(feed({ type: 'lineInspected', bedId: 'B01', grade: 2 })).toBe(1);
    expect(feed({ type: 'handsWatched', name: 'X', contacts: [] })).toBe(1);
    expect(feed({ type: 'swabResult', bedId: 'B01', site: 'sink', pathogens: [] })).toBe(1);
  });

  it('un contacto o un relevo, no', () => {
    expect(feed({ type: 'contact' })).toBe(0);
    expect(feed({ type: 'handHygiene' })).toBe(0);
    expect(feed({ type: 'shiftChange' })).toBe(0);
  });
});

describe('formato', () => {
  const t = createTranslator(dictionaries.es, 'es');

  it('lo que no llega a una hora se dice en minutos', () => {
    expect(formatCost(t, 'es', { euros: 0, hours: 0.5 })).toBe('30 min');
    expect(formatCost(t, 'es', { euros: 40, hours: 0.25 })).toBe('40 € · 15 min');
    expect(formatCost(t, 'es', { euros: 0, hours: 1 })).toBe('1 h');
  });

  it('las listas acaban como en cada idioma', () => {
    const words = ['a', 'b', 'c'];
    expect(listOf('es', words)).toBe('a, b y c');
    expect(listOf('ca', words)).toBe('a, b i c');
    expect(listOf('en', words)).toMatch(/^a, b,? and c$/);
    expect(listOf('es', ['a'])).toBe('a');
  });
});

describe('cuadro de la limpieza comprobada', () => {
  const v = viewAt(1);
  const checks = [
    { tick: 10, bedId: 'B01', missed: ['switch', 'door', 'chair', 'call'], of: 10 },
    { tick: 40, bedId: 'B02', missed: ['switch', 'door'], of: 10 },
    { tick: 70, bedId: 'B03', missed: ['switch'], of: 10 },
    { tick: 99, bedId: 'B04', missed: [], of: 10 },
  ];
  const seen = { ...v, bedside: { ...v.bedside, checks } } as SimView;

  it('cada comprobación lleva su parte limpia y la media de las últimas', () => {
    const rows = cleaningChecks(seen, 2);
    expect(rows.map((r) => r.share)).toEqual([0.6, 0.8, 0.9, 1]);
    expect(rows[0]!.mean).toBeCloseTo(0.6, 9);
    expect(rows[2]!.mean).toBeCloseTo(0.85, 9);
    expect(rows[3]!.mean).toBeCloseTo(0.95, 9);
  });

  it('dice qué se olvida más, y no lo que nunca ha fallado', () => {
    const top = forgottenPoints(seen, 2);
    expect(top).toEqual([
      { point: 'switch', missed: 3, of: 4 },
      { point: 'door', missed: 2, of: 4 },
    ]);
    expect(forgottenPoints(seen).some((p) => p.point === 'tap')).toBe(false);
    expect(forgottenPoints(v)).toEqual([]);
  });
});

describe('un aislado del entorno', () => {
  const v = viewAt(24 * 7, 7);
  const bedded = v.beds.filter((b) => b.patient);
  const [a, b] = bedded;
  const iso = (id: string, patientId: string, place?: object) => ({
    id,
    pathogen: kpc,
    patientId,
    takenTick: 20,
    ...(place ? { place } : {}),
  });
  const seen = {
    ...v,
    lab: {
      ...v.lab,
      isolates: [
        iso('I1', a!.patient!.id),
        iso('I2', b!.patient!.id),
        iso('I3', '', { bedId: a!.id, roomId: a!.roomId, site: 'sink' }),
        // El mismo desagüe, otra vez: es un solo sitio.
        iso('I4', '', { bedId: a!.id, roomId: a!.roomId, site: 'sink' }),
        iso('I5', '', { bedId: b!.id, roomId: b!.roomId, site: 'bed' }),
      ],
      typingResults: [
        {
          isolateIds: ['I1', 'I2', 'I3', 'I4', 'I5'],
          clusters: { I1: 'A', I2: 'A', I3: 'A', I4: 'A', I5: 'B' },
          resultTick: 60,
        },
      ],
    },
  } as unknown as SimView;

  it('se cuenta como sitio del clon, nunca como paciente', () => {
    const clusters = new InvestigationLog().findings(seen, kpc, null).clusters;
    expect(clusters).toHaveLength(2);
    expect(clusters[0]).toMatchObject({ label: 'A', patients: 2, places: [{ bedId: a!.id, site: 'sink' }] });
    expect(clusters[1]).toMatchObject({ label: 'B', patients: 0, places: [{ bedId: b!.id, site: 'bed' }] });
  });

  it('no entra en el listado de casos', () => {
    expect(caseRows(seen).every((r) => r.patientId !== '')).toBe(true);
    expect(caseRows(seen)).toHaveLength(seen.surveillance.cases.length);
  });
});

describe('lo que cuenta el personal', () => {
  const base = viewAt(24 * 3 + 10);
  const nurse = base.staff.find(
    (s) => s.role === 'nurse' && base.beds.some((b) => s.assignedBeds.includes(b.id) && b.patient),
  )!;
  const doctor = base.staff.find((s) => s.role === 'doctor')!;
  const cleaner = base.staff.find((s) => s.role === 'cleaner')!;
  /** La planta con todo en calma: lo que se diga después sale de lo que se cambia. */
  const calm: SimView = {
    ...base,
    hour: 11,
    levers: { ...base.levers, investigationTick: null },
    beds: base.beds.map((b): BedView => ({
      ...b,
      terminal: null,
      patient: b.patient && {
        ...b.patient,
        deteriorating: false,
        known: {},
        lines: null,
        daysInUnit: 2,
        abx: { ...b.patient.abx, active: false },
      },
    })),
    bedside: { checks: [], watching: null, sessions: [], swabs: [] },
  };
  const with1 = (over: object): SimView => {
    const id = calm.beds.find((b) => nurse.assignedBeds.includes(b.id) && b.patient)!.id;
    return {
      ...calm,
      beds: calm.beds.map((b) => (b.id === id ? { ...b, patient: { ...b.patient!, ...over } } : b)),
    };
  };
  const keys = (v: SimView, who: StaffView) => talkLines(v, { ...who, tired: false }, kpc).map((l) => l.key);

  it('primero va lo que ve en sus camas', () => {
    expect(keys(calm, nurse).every((k) => k.startsWith('nurse.'))).toBe(true);
    expect(keys(with1({ deteriorating: true, escalated: false }), nurse)[0]).toBe('worse');
    expect(keys(with1({ known: { [kpc]: 'infected' } }), nurse)[0]).toBe('noPrecautions');
    const lines = { pvc: true, cvc: false, pvcDays: 6, cvcDays: 0, localSigns: false };
    expect(keys(with1({ lines }), nurse)[0]).toBe('oldLine');
    expect(keys(with1({ lines: { ...lines, localSigns: true } }), nurse)[0]).toBe('line');
  });

  it('solo cuenta lo conocido: un portador sin detectar no sale en la conversación', () => {
    const sim = createSim(uci, 5);
    sim.run(24 * 3 + 10);
    const before = talkLines(sim.getView(), nurse, kpc);
    const hidden = Object.values(sim.state.patients).map((p) => p.carriage[kpc]!);
    expect(hidden.some((c) => c.status === 'S')).toBe(true);
    for (const c of hidden) c.status = 'C';
    expect(talkLines(sim.getView(), nurse, kpc)).toEqual(before);
  });

  it('quien va acompañado habla de eso; quien ya pasó, de cómo le fue', () => {
    const watching = { staffId: nurse.id, name: nurse.name, role: nurse.role, sinceTick: 1, seen: 0 };
    const now = { ...calm, bedside: { ...calm.bedside, watching } };
    expect(keys(now, nurse)).toHaveLength(1);
    expect(keys(now, nurse)[0]).toMatch(/^watched\./);
    const session = (before: boolean) => ({
      ...calm,
      bedside: {
        ...calm.bedside,
        sessions: [
          {
            staffId: nurse.id,
            name: nurse.name,
            role: nurse.role,
            tick: calm.tick - 5,
            contacts: [{ bedId: 'B01', before, after: true }],
          },
        ],
      },
    });
    expect(keys(session(true) as SimView, nurse)[0]).toBe('praised');
    expect(keys(session(false) as SimView, nurse)[0]).toBe('coached');
  });

  it('la limpieza señala la cama recién hecha y se acuerda de lo que se le pasó', () => {
    const ready = calm.beds[0]!.id;
    const v: SimView = {
      ...calm,
      beds: calm.beds.map((b) =>
        b.id === ready ? { ...b, terminal: { tick: calm.tick - 1, checkable: true, missed: null } } : b,
      ),
      bedside: {
        ...calm.bedside,
        checks: [{ tick: calm.tick - 9, bedId: 'B02', missed: ['door'], of: 10 }],
      },
    };
    const lines = talkLines(v, { ...cleaner, tired: false }, kpc);
    expect(lines[0]).toEqual({ key: 'cleanerReady', params: { bed: ready } });
    expect(lines[1]).toEqual({ key: 'cleanerLearned', point: 'door' });
  });

  it('si se insiste, cambia de tema y vuelve a empezar', () => {
    const lines = talkLines(calm, doctor, kpc);
    const said = lines.map((_, i) => talk(calm, doctor, kpc, i).key);
    expect(new Set(said).size).toBe(lines.length);
    expect(talk(calm, doctor, kpc, lines.length)).toEqual(lines[0]);
  });

  it('todo lo que se puede decir tiene texto en los tres idiomas, con sus datos', () => {
    const all: [string, Record<string, string | number>][] = [
      ['worse', { bed: 'B01' }],
      ['noPrecautions', { bed: 'B01' }],
      ['line', { bed: 'B01' }],
      ['oldLine', { bed: 'B01', days: 6 }],
      ['catheter', { bed: 'B01' }],
      ['antibiotic', { bed: 'B01', days: 9 }],
      ['cleanerReady', { bed: 'B01' }],
      ['cleanerLearned', { point: 'x' }],
      ['praised', {}],
      ['coached', {}],
      ['outbreak', {}],
      ...['watched', 'tired', 'night'].flatMap((k) =>
        [0, 1].map((i) => [`${k}.${i}`, {}] as [string, object]),
      ),
      ...['nurse', 'doctor', 'aux', 'cleaner'].flatMap((k) =>
        [0, 1, 2].map((i) => [`${k}.${i}`, {}] as [string, object]),
      ),
    ] as [string, Record<string, string | number>][];
    for (const l of ['es', 'ca', 'en'] as Locale[]) {
      const t = createTranslator(dictionaries[l], l);
      for (const [key, params] of all) {
        const line = t(`ui.walk.talk.${key}`, params);
        expect(line, `${l} ${key}`).not.toContain('ui.walk.talk');
        expect(line, `${l} ${key}`).not.toMatch(/\{\w+\}/);
      }
    }
  });
});
