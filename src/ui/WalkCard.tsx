import { useEffect, useState } from 'preact/hooks';
import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { changeFloor } from '../app/launch';
import { loadJSON, saveJSON } from '../app/storage';
import {
  hospitalView,
  lift,
  selectedBed,
  viewedUnit,
  walkAim,
  walkMode,
  walkStick,
  walkVeil,
} from '../app/store';
import { hands, handsNote, lastVisited, useAim } from '../app/walk';
import { bedVisual } from '../game/logic/bedState';
import { adjacentFloor, floorId } from '../game/logic/floors';
import { scenarios } from '../scenarios';
import { floorName } from './FloorPanel';
import { Icon, StatusBadge } from './Icon';

/** A pie: el punto de mira, lo que se tiene delante con lo que se puede hacer y, la primera vez, cómo moverse. */
export function WalkCard({ view: v }: { view: SimView }) {
  if (!walkMode.value) return null;
  const aim = walkAim.value;
  if (selectedBed.value) return null;
  return (
    <>
      <span class={`walk-dot${aim ? ' on' : ''}`} aria-hidden="true" />
      {walkVeil.value ? null : aim ? (
        <div class="walk-card" role="status" key={aim}>
          <Ahead aim={aim} view={v} />
        </div>
      ) : (
        <WalkTip />
      )}
    </>
  );
}

function Ahead({ aim, view: v }: { aim: string; view: SimView }) {
  const note = handsNote.value;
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
      </>
    );
  }
  if (aim === 'gel' || aim === 'sink')
    return (
      <>
        <Icon name="hygiene" size={28} />
        <div class="walk-what">
          <strong>{t(`ui.walk.${aim}`)}</strong>
          {note && (
            <span class={note === 'done' ? 'walk-good' : 'walk-hands'}>
              {t(note === 'done' ? 'ui.walk.clean' : 'ui.walk.noSpores')}
            </span>
          )}
        </div>
        <Use label={t(aim === 'gel' ? 'ui.walk.useGel' : 'ui.walk.wash')} />
      </>
    );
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
  if (aim === 'lift') return <LiftCall />;
  return null;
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
