import { useEffect, useState } from 'preact/hooks';
import type { Cost, SimView, StaffView } from '../engine';
import { locale, t } from '../app/i18n';
import { changeFloor } from '../app/launch';
import { loadJSON, saveJSON } from '../app/storage';
import {
  dispatch,
  hospitalView,
  isPending,
  lift,
  selectedBed,
  viewedScenario,
  viewedUnit,
  walkAim,
  walkMode,
  walkStick,
  walkVeil,
} from '../app/store';
import { bedBySink, lamp, type Lamp } from '../app/tools';
import { canCoach, hands, handsNote, lastVisited, toggleLamp, useAim } from '../app/walk';
import { bedVisual } from '../game/logic/bedState';
import { adjacentFloor, floorId } from '../game/logic/floors';
import { talk } from '../game/logic/smalltalk';
import { scenarios } from '../scenarios';
import { swabLine } from './BedsideSection';
import { handsDone } from './feedLine';
import { floorName } from './FloorPanel';
import { capitalize, formatCost, listOf } from './format';
import { Icon, StatusBadge } from './Icon';

/** A pie: el punto de mira, lo que se tiene delante con lo que se puede hacer y, la primera vez, cómo moverse. */
export function WalkCard({ view: v }: { view: SimView }) {
  if (!walkMode.value) return null;
  const aim = walkAim.value;
  if (selectedBed.value) return null;
  if (lamp.value) return <LampCard lamp={lamp.value} />;
  return (
    <>
      <span class={`walk-dot${aim ? ' on' : ''}`} aria-hidden="true" />
      {walkVeil.value ? null : aim ? (
        <div class={`walk-card${aim.startsWith('staff:') ? ' walk-crew' : ''}`} role="status" key={aim}>
          <Ahead aim={aim} view={v} />
        </div>
      ) : (
        <WalkTip />
      )}
    </>
  );
}

const costOf = (cost: Cost): string => formatCost(t, locale.value, cost);

function Ahead({ aim, view: v }: { aim: string; view: SimView }) {
  if (aim.startsWith('bed:')) {
    const bed = v.beds.find((b) => b.id === aim.slice(4));
    if (!bed) return null;
    const visual = bedVisual(bed, scenarios[viewedUnit()]?.pathogens[0]?.id ?? '');
    const state = bed.patient ? visual.state : bed.open ? 'empty' : 'closed';
    // Los cinco momentos también van con quien visita: de una cama a otra, manos limpias.
    const first = bed.patient && lastVisited.value !== bed.id && hands.value !== 'clean';
    return (
      <>
        <StatusBadge kind={state === 'empty' ? 'negative' : state} size={30} />
        <div class="walk-what">
          <strong>{bed.id}</strong>
          <span>
            {t(`ui.map.legend.${state}`)}
            {bed.patient?.precautions.contact && <Icon name="contact" size={16} />}
            {visual.pending && <Icon name="screening" size={16} />}
          </span>
          {first && (
            <small class="walk-hands">
              <Icon name="hygiene" size={16} />
              {t(hands.value === 'spores' ? 'ui.walk.handsSpores' : 'ui.walk.handsUsed')}
            </small>
          )}
        </div>
        <Use label={t('ui.walk.sheet')} />
        {bed.terminal?.checkable && (
          <button type="button" class="btn btn-sm walk-lamp" onClick={() => toggleLamp(bed.id)}>
            <Icon name="uv" size={18} />
            {t('ui.walk.lampCost', { cost: costOf(viewedScenario().bedside.costs.checkCleaning) })}
            <kbd>L</kbd>
          </button>
        )}
      </>
    );
  }
  if (aim.startsWith('staff:')) {
    const who = v.staff.find((s) => s.id === aim.slice(6));
    return who ? <Crew who={who} view={v} /> : null;
  }
  if (aim === 'gel' || aim.startsWith('sink')) return <Wash aim={aim} view={v} />;
  if (aim === 'board')
    return (
      <>
        <Icon name="ward" size={28} />
        <div class="walk-what">
          <strong>{t('ui.walk.board')}</strong>
        </div>
        <Use label={t('ui.walk.seeBoard')} />
      </>
    );
  if (aim === 'autoclave' || aim === 'cart' || aim === 'bins') {
    const which = aim === 'autoclave' ? 'trace' : aim === 'cart' ? 'clean' : 'waste';
    return (
      <>
        <Icon name={aim === 'autoclave' ? 'autoclave' : aim === 'cart' ? 'mop' : 'waste'} size={28} />
        <div class="walk-what">
          <strong>{t(`ui.walk.${aim}`)}</strong>
          <span>{t(`ui.mini.${which}.openHint`)}</span>
        </div>
        <Use label={t('ui.walk.play')} />
      </>
    );
  }
  if (aim === 'pc')
    return (
      <>
        <Icon name="arcade" size={28} />
        <div class="walk-what">
          <strong>{t('ui.walk.pc')}</strong>
          <span>{t('ui.walk.pcSaid')}</span>
        </div>
        <Use label={t('ui.walk.play')} />
      </>
    );
  if (aim === 'lift') return <LiftCall />;
  return null;
}

/** Alguien del turno, cara a cara: quién es, lo que dice y acompañarle. */
function Crew({ who, view: v }: { who: StaffView; view: SimView }) {
  const [turn] = useState(() => (faced.set(who.id, (faced.get(who.id) ?? -1) + 1), faced.get(who.id)!));
  const said = talk(v, who, scenarios[viewedUnit()]?.pathogens[0]?.id ?? '', turn);
  const w = v.bedside.watching;
  const last = v.bedside.sessions.findLast((s) => s.staffId === who.id && s.contacts.length > 0);
  const point = said.point && t(`ui.bedside.points.${said.point}`);
  return (
    <>
      <Icon name="organisation" size={28} />
      <div class="walk-what">
        <strong>{who.name}</strong>
        <span>
          {t(`ui.roles.${who.role}`)}
          {who.tired && `, ${t('ui.walk.tired')}`}
        </span>
        <q>{t(`ui.walk.talk.${said.key}`, { ...said.params, ...(point ? { point } : {}) })}</q>
        {w?.staffId === who.id ? (
          <small class="walk-good">
            <Icon name="hygiene" size={16} />
            {t('ui.walk.seen', { count: w.seen })}
          </small>
        ) : w ? (
          who.role !== 'cleaner' && <small class="muted">{t('ui.walk.busy', { name: w.name })}</small>
        ) : (
          last && (
            <small class="muted">
              {t('ui.walk.done', { done: handsDone(last), of: last.contacts.length * 2 })}
            </small>
          )
        )}
      </div>
      {canCoach(v, who) && (
        <Use label={t('ui.walk.coachCost', { cost: costOf(viewedScenario().bedside.costs.coachStaff) })} />
      )}
    </>
  );
}
/** Cuántas veces se ha mirado a cada persona: si se insiste, cuenta otra cosa. */
const faced = new Map<string, number>();

/** Dispensador o lavabo: limpiarse las manos y, en el lavabo de una habitación, tomar una muestra del desagüe. */
function Wash({ aim, view: v }: { aim: string; view: SimView }) {
  const note = handsNote.value;
  const sink = aim !== 'gel';
  const bed = sink ? bedBySink(aim) : null;
  const room = v.beds.find((b) => b.id === bed)?.roomId;
  const last = room ? v.bedside.swabs.findLast((s) => s.site === 'sink' && s.roomId === room) : undefined;
  const queued = isPending((a) => a.type === 'swab' && a.site === 'sink' && a.bedId === bed);
  return (
    <>
      <Icon name="hygiene" size={28} />
      <div class="walk-what">
        <strong>{t(sink ? 'ui.walk.sink' : 'ui.walk.gel')}</strong>
        {note && (
          <span class={note === 'done' ? 'walk-good' : 'walk-hands'}>
            {t(note === 'done' ? 'ui.walk.clean' : 'ui.walk.noSpores')}
          </span>
        )}
        {last && <small class="muted">{swabLine(last)}</small>}
      </div>
      <Use label={t(sink ? 'ui.walk.wash' : 'ui.walk.useGel')} />
      {bed && last?.pathogens !== null && (
        <button
          type="button"
          class="btn btn-sm walk-swab"
          disabled={queued}
          onClick={() => dispatch({ type: 'swab', bedId: bed, site: 'sink' })}
        >
          <Icon name={queued ? 'wait' : 'drain'} size={18} />
          {queued
            ? t('ui.actions.queued')
            : t('ui.walk.swabCost', { cost: costOf(viewedScenario().bedside.costs.swab) })}
        </button>
      )}
    </>
  );
}

/** Sin encontrar ninguna marca durante este rato, se da una pista. */
const HINT_MS = 14_000;
/** Lo que se deja barrer una cama perfecta antes de decir que no hay nada: primero, que se mire. */
const SWEEP_MS = 3500;

/** Con la linterna encendida: cuántas marcas van, la última que ha aparecido y, al acabar, qué se quedó sin limpiar. */
function LampCard({ lamp: { bed, marks, found } }: { lamp: Lamp }) {
  const [late, setLate] = useState(false);
  const count = found.length;
  const none = marks?.length === 0;
  useEffect(() => {
    setLate(false);
    const id = setTimeout(() => setLate(true), none ? SWEEP_MS : HINT_MS);
    return () => clearTimeout(id);
  }, [count, none]);
  const name = (p: string) => t(`ui.bedside.points.${p}`);
  const all = marks !== null && count === marks.length && (!none || late);
  const next = marks?.find((m) => !found.includes(m));
  return (
    <div class="walk-card lamp-card" role="status">
      <Icon name="uv" size={28} />
      <div class="walk-what">
        <strong>
          {t('ui.bed.title', { id: bed })}
          {marks !== null && marks.length > 0 && (
            <small>{t('ui.walk.lampCount', { found: count, of: marks.length })}</small>
          )}
        </strong>
        {marks !== null && marks.length > 0 && (
          <span class="lamp-pips" aria-hidden="true">
            {marks.map((_, i) => (
              <i key={i} class={i < count ? 'on' : undefined} />
            ))}
          </span>
        )}
        {all ? (
          none ? (
            <span class="walk-good">{t('ui.bedside.lamp.perfect')}</span>
          ) : (
            <>
              <span>{t('ui.bedside.lamp.missed', { list: listOf(locale.value, found.map(name)) })}</span>
              <span class="walk-good">{t('ui.bedside.lamp.allFound')}</span>
            </>
          )
        ) : count > 0 ? (
          <span class="lamp-last" key={count}>
            {capitalize(name(found[count - 1]!))}
          </span>
        ) : (
          <span>{t(marks === null ? 'ui.walk.lampWait' : 'ui.bedside.lamp.search')}</span>
        )}
        {!all && late && next && <small class="muted">{t('ui.walk.lampHint', { point: name(next) })}</small>}
      </div>
      <Use label={t('ui.bedside.lamp.off')} />
    </div>
  );
}

function Use({ label }: { label: string }) {
  return (
    <button type="button" class="btn btn-primary btn-sm" onClick={useAim}>
      {label}
      <kbd>F</kbd>
    </button>
  );
}

/** Desde el vestíbulo se sube o se baja a la planta de al lado. */
function LiftCall() {
  const h = hospitalView.value;
  if (!h) return null;
  const here = viewedUnit();
  const call = (way: 1 | -1) => {
    const id = adjacentFloor(h, here, way);
    const f = id && h.floors.find((x) => floorId(x) === id);
    if (!id || !f) return null;
    return (
      <button type="button" class="btn btn-sm" disabled={lift.value !== null} onClick={() => changeFloor(id)}>
        <Icon name={way === 1 ? 'up' : 'down'} size={18} />
        {floorName(f)}
      </button>
    );
  };
  return (
    <>
      <Icon name="lift" size={28} />
      <div class="walk-what">
        <strong>{t('ui.walk.lift')}</strong>
      </div>
      {call(1)}
      {call(-1)}
    </>
  );
}

/** Cómo moverse: sale la primera vez y se va al empezar a andar. */
function WalkTip() {
  const [show, setShow] = useState(() => !loadJSON<boolean>('walkSeen', false));
  const { x, y } = walkStick.value;
  const moved = x !== 0 || y !== 0;
  const close = () => {
    saveJSON('walkSeen', true);
    setShow(false);
  };
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^(w|a|s|d|arrow\w+)$/i.test(e.key)) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show]);
  useEffect(() => {
    if (moved && show) close();
  }, [moved]);
  if (!show) return null;
  return (
    <div class="walk-card walk-tip" role="status">
      <Icon name="walk" size={28} />
      <p>
        <span class="for-touch">{t('ui.walk.tipTouch')}</span>
        <span class="for-keys">{t('ui.walk.tipKeys')}</span>
      </p>
    </div>
  );
}

/** Baja al entrar y al salir del recorrido, mientras se monta la otra vista. */
export function WalkVeil() {
  return <div class={`walk-veil${walkVeil.value ? ' on' : ''}`} aria-hidden="true" />;
}
