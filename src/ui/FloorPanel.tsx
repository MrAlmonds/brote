import { useEffect, useState } from 'preact/hooks';
import type { FloorView } from '../engine';
import { t } from '../app/i18n';
import { changeFloor } from '../app/launch';
import { commonFloor, floor, hospitalView, lift, noWebGL, outside, rookie, walkMode } from '../app/store';
import { STREET, goOutside } from '../app/travel';
import { adjacentFloor, floorId, floorKey, floorsTopDown } from '../game/logic/floors';
import { shortcutsBlocked } from '../game/keyboard';
import { ExteriorButton } from './Exterior';
import { Icon } from './Icon';

/** Nombre corto de una planta: la unidad, o sus zonas comunes. */
export function floorName(f: Pick<FloorView, 'unitId' | 'areas'>): string {
  if (f.unitId) return t(`ui.floors.names.${f.unitId}`);
  return f.areas.map((a) => t(`ui.floors.areas.${a}`)).join(' · ');
}

/**
 * Panel del ascensor: las plantas del edificio de arriba abajo, con lo que se sabe de cada una (ocupación,
 * positivos conocidos, alertas y bajas). Todas se pueden visitar; las zonas comunes, solo para mirar.
 * En móvil se pliega en un botón con la planta actual y las flechas.
 */
/** Identificador de la planta que se está mirando. */
function currentFloor(focus: string | undefined): string | null {
  const area = commonFloor.value;
  if (area !== null) return floorId({ unitId: null, level: area });
  return floor.value ?? focus ?? null;
}

export function FloorPanel() {
  const h = hospitalView.value;
  const [open, setOpen] = useState(false);
  const current = currentFloor(h?.focus);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'PageUp' && e.key !== 'PageDown') return;
      const hv = hospitalView.value;
      const here = currentFloor(hv?.focus);
      if (!hv || !here || shortcutsBlocked(e)) return;
      const next = adjacentFloor(hv, here, e.key === 'PageUp' ? 1 : -1);
      e.preventDefault();
      if (next) changeFloor(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!h || !current) return null;
  const floors = floorsTopDown(h);
  const here = floors.find((f) => floorId(f) === current);
  const up = adjacentFloor(h, current, 1);
  const down = adjacentFloor(h, current, -1);
  const go = (id: string) => {
    setOpen(false);
    // Desde la calle, elegir la planta en la que ya se estaba es volver a entrar.
    if (outside.value && id === current) goOutside(false, id);
    else changeFloor(id);
  };
  return (
    <nav class={`lift-panel${open ? ' open' : ''}`} aria-label={t('ui.floors.label')}>
      <div class="lift-compact">
        <button
          type="button"
          class="lift-arrow"
          aria-label={t('ui.floors.up')}
          disabled={!up || lift.value !== null}
          onClick={() => up && go(up)}
        >
          <Icon name="up" size={20} />
        </button>
        <button
          type="button"
          class="lift-toggle"
          aria-expanded={open}
          aria-controls="lift-list"
          title={t('ui.floors.keys')}
          onClick={() => setOpen(!open)}
        >
          <Icon name="lift" size={20} />
          <span class="lift-key" data-ward={here?.unitId ?? undefined}>
            {here ? floorKey(here.level) : ''}
          </span>
          <span class="lift-here">{here ? floorName(here) : ''}</span>
        </button>
        <button
          type="button"
          class="lift-arrow"
          aria-label={t('ui.floors.down')}
          disabled={!down || lift.value !== null}
          onClick={() => down && go(down)}
        >
          <Icon name="down" size={20} />
        </button>
        {/* A pie se sale con «Salir»: en el móvil no caben los dos botones. */}
        {!noWebGL.value && !walkMode.value && rookie.value === null && <ExteriorButton />}
      </div>
      <ol class="lift-list" id="lift-list">
        {floors.map((f) => (
          <li key={f.level}>
            <FloorRow
              f={f}
              current={floorId(f) === current && !outside.value}
              mission={f.unitId === h.focus}
              absentAll={f.level === 0 ? h.flu.absentNow : 0}
              busy={lift.value !== null}
              onGo={go}
            />
          </li>
        ))}
      </ol>
    </nav>
  );
}

function FloorRow({
  f,
  current,
  mission,
  absentAll,
  busy,
  onGo,
}: {
  f: FloorView;
  current: boolean;
  mission: boolean;
  absentAll: number;
  busy: boolean;
  onGo: (id: string) => void;
}) {
  const key = (
    <span class="lift-key" data-ward={f.unitId ?? undefined}>
      {floorKey(f.level)}
    </span>
  );
  if (!f.unitId) {
    return (
      <button
        type="button"
        class={`lift-floor lift-common${current ? ' current' : ''}`}
        aria-current={current ? 'location' : undefined}
        disabled={busy}
        onClick={() => !current && onGo(floorId(f))}
      >
        {key}
        <span class="lift-name">{floorName(f)}</span>
        {absentAll > 0 && (
          <span class="lift-stats">
            <span class="lift-chip lift-chip-absent">{t('ui.floors.absent', { count: absentAll })}</span>
          </span>
        )}
      </button>
    );
  }
  const unitId = f.unitId;
  const pos = f.knownPositive ?? 0;
  const alerts = f.alerts ?? 0;
  const absent = f.absentStaff ?? 0;
  return (
    <button
      type="button"
      class={`lift-floor${current ? ' current' : ''}${mission ? ' mission' : ''}`}
      aria-current={current ? 'location' : undefined}
      disabled={busy}
      onClick={() => !current && onGo(unitId)}
    >
      {key}
      <span class="lift-name">
        {floorName(f)}
        {mission && (
          <span class="lift-mission" title={t('ui.floors.mission')}>
            <Icon name="outbreak" size={14} />
            <span class="sr-only">{t('ui.floors.mission')}</span>
          </span>
        )}
      </span>
      <span class="lift-stats">
        <span class="lift-chip">
          {t('ui.floors.occupancy', { occupied: f.occupied ?? 0, beds: f.beds ?? 0 })}
        </span>
        {pos > 0 && <span class="lift-chip lift-chip-pos">{t('ui.floors.positives', { count: pos })}</span>}
        {alerts > 0 && (
          <span class="lift-chip lift-chip-alert">{t('ui.floors.alerts', { count: alerts })}</span>
        )}
        {absent > 0 && (
          <span class="lift-chip lift-chip-absent">{t('ui.floors.absent', { count: absent })}</span>
        )}
      </span>
    </button>
  );
}

/** Puertas del ascensor durante el cambio de planta, con el rótulo de la planta de destino. */
export function LiftDoors() {
  const l = lift.value;
  const h = hospitalView.value;
  if (!l || !h) return null;
  const f = h.floors.find((x) => floorId(x) === l.to);
  return (
    <div class={`lift-doors ${l.phase}`} aria-hidden="true">
      <div class="lift-door left" />
      <div class="lift-door right" />
      {(f || l.to === STREET) && (
        <div class="lift-sign">
          <span class="lift-key" data-ward={f?.unitId ?? undefined}>
            {f ? floorKey(f.level) : <Icon name="exterior" size={20} />}
          </span>
          <span>{f ? floorName(f) : t('ui.exterior.open')}</span>
        </div>
      )}
    </div>
  );
}

/** Aviso fijo cuando se mira una planta que no es la de la misión, con el atajo para volver. */
export function FloorBanner() {
  const h = hospitalView.value;
  const current = currentFloor(h?.focus);
  if (!h || !current || current === h.focus || outside.value) return null;
  const f = h.floors.find((x) => floorId(x) === current);
  const m = h.floors.find((x) => x.unitId === h.focus);
  if (!f || !m) return null;
  return (
    <div class="floor-banner" role="status">
      <Icon name="lift" size={18} />
      <span>{t('ui.floors.banner', { here: floorName(f), mission: floorName(m) })}</span>
      <button
        type="button"
        class="btn btn-sm"
        disabled={lift.value !== null}
        onClick={() => changeFloor(h.focus)}
      >
        {t('ui.floors.back')}
      </button>
    </div>
  );
}
