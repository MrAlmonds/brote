import { t } from '../../app/i18n';
import type { FilmCarrier } from '../../engine';
import { holdFor, type FilmBeat } from '../../game/logic/film';
import type { IconName } from '../Icon';
import { VIA_ICON } from './paint';

/** El subtítulo de una escena: el día (y qué estrena), lo que pasa y una apostilla. */
export interface Caption {
  icon: IconName;
  over: string;
  text: string;
  note: string;
}

type Words = Omit<Caption, 'icon' | 'over'> & { title?: string };

const join = (...parts: (string | false | null)[]) => parts.filter(Boolean).join(' ');

function spread(c: FilmCarrier, sourceKnown: boolean): Words {
  const to = c.bedId;
  const from = c.fromBed && c.fromBed !== to ? c.fromBed : null;
  const say = (key: string, params: Record<string, string> = {}) =>
    t(`ui.film.beat.spread.${key}`, { to, from: from ?? '', ...params });
  switch (c.route) {
    case 'hands':
      return from
        ? {
            text: say('hands', { who: t(`ui.film.who.${c.staff?.role ?? 'nurse'}`) }),
            note: say(sourceKnown ? 'sourceKnown' : 'sourceHidden'),
          }
        : { text: say('handsAny'), note: '' };
    case 'sink':
      return { text: say('sink'), note: '' };
    case 'equipment':
      return { text: say(from ? 'equipment' : 'equipmentAny'), note: '' };
    default:
      if (from) return { text: say('room'), note: '' };
      return c.from ? { text: say('before'), note: say('beforeNote') } : { text: say('surface'), note: '' };
  }
}

/** Partidas con tan pocos contagios que una diferencia entre dos no dice gran cosa. */
const FEW = 10;

function words(b: FilmBeat): Words {
  switch (b.kind) {
    case 'start':
      return {
        text: t(`ui.film.beat.start.${b.carriers ? 'some' : 'none'}`, {
          patients: b.patients,
          count: b.carriers,
        }),
        note: '',
      };
    case 'arrival': {
      const { route, knownTick, tick, bedId, descendants } = b.carrier;
      const chain = descendants > 0 && t('ui.film.beat.spread.chain', { count: descendants });
      if (route === 'scripted')
        return { text: t('ui.film.beat.arrival.scripted', { to: bedId }), note: join(chain) };
      const warned = knownTick === tick ? 'flagged' : 'hidden';
      return {
        text: t('ui.film.beat.arrival.text', { to: bedId }),
        note: join(t(`ui.film.beat.arrival.${warned}`), chain),
      };
    }
    case 'spread': {
      const said = spread(b.carrier, b.sourceKnown);
      const more = b.carrier.descendants;
      return {
        text: said.text,
        note: join(said.note, more > 0 && t('ui.film.beat.spread.chain', { count: more })),
        ...(b.first && { title: t('ui.film.beat.spread.first') }),
      };
    }
    case 'known': {
      const days = Math.round((b.carrier.knownTick! - b.carrier.tick) / 24);
      return {
        text: t(`ui.film.beat.known.${b.gone ? 'gone' : days === 0 ? 'same' : 'days'}`, {
          to: b.carrier.bedId,
          days,
        }),
        note: b.hidden > 0 ? t('ui.film.beat.known.hidden', { count: b.hidden }) : '',
        ...(b.first && { title: t('ui.film.beat.known.first') }),
      };
    }
    case 'alert':
      return {
        text: t('ui.film.beat.alert.text', { week: b.week }),
        note: t(`ui.film.beat.alert.${b.real ? 'real' : 'false'}`),
      };
    case 'decision':
      return { text: t(`ui.film.beat.decision.${b.action.type}`), note: '' };
    case 'death':
      return { text: t('ui.film.beat.death', { to: b.bedId }), note: '' };
    case 'end': {
      const { caught, none } = b;
      const compared =
        none === null || (none === 0 && caught === 0)
          ? null
          : none === caught
            ? 'same'
            : none < caught && caught <= FEW
              ? 'luck'
              : 'none';
      return {
        title: t('ui.film.beat.end.title'),
        text: caught ? t('ui.film.beat.end.some', { count: caught }) : t('ui.film.beat.end.zero'),
        note: compared ? t(`ui.film.beat.end.${compared}`, { none: none! }) : '',
      };
    }
  }
}

function icon(b: FilmBeat): IconName {
  switch (b.kind) {
    case 'arrival':
    case 'spread':
      return VIA_ICON[b.carrier.route] ?? 'hand';
    case 'start':
      return 'ward';
    case 'known':
      return 'screening';
    case 'alert':
      return 'alerts';
    case 'decision':
      return 'actions';
    case 'death':
      return 'severity';
    case 'end':
      return 'check';
  }
}

export const dayOf = (tick: number, endTick: number): number =>
  Math.min(Math.ceil(endTick / 24), Math.floor(tick / 24) + 1);

export function caption(b: FilmBeat, endTick: number): Caption {
  const { title, text, note } = words(b);
  const day = t('ui.film.day', { day: dayOf(b.tick, endTick) });
  return { icon: icon(b), over: title ? `${day} · ${title}` : day, text, note };
}

/** Lo que se queda parada cada escena: lo que se tarda en leerla. */
export const holdOf = (c: Caption): number => holdFor(c.over.length + c.text.length + c.note.length);
