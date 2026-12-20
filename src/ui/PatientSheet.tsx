import { useState } from 'preact/hooks';
import type { Action, SimView } from '../engine';
import { locale, t } from '../app/i18n';
import { dispatch, isPending, missionPathogen, rookie, selectedBed, viewedScenario } from '../app/store';
import { bedVisual } from '../game/logic/bedState';
import { Fold, More } from './Disclosure';
import { orName } from './feedLine';
import { formatCost } from './format';
import { Icon, StatusBadge, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { LinesSection } from './LinesSection';

const SEVERITY = ['low', 'medium', 'high'] as const;

interface OrderProps {
  action: Action;
  icon: IconName;
  label: string;
  cost: string;
  hint?: string;
  /** Medida que ya está puesta: el botón la retira. */
  active?: boolean;
}

/** Orden sobre el paciente o su habitación: un botón grande con icono, efecto y coste. */
function Order({ action, icon, label, cost, hint, active = false }: OrderProps) {
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(action));
  return (
    <li>
      <button
        type="button"
        class={`order${active ? ' order-active' : ''}`}
        disabled={pending}
        aria-busy={pending}
        onClick={() => dispatch(action)}
      >
        <span class="order-icon">
          <Icon name={pending ? 'wait' : icon} />
        </span>
        <span class="order-text">
          <span class="order-label">{label}</span>
          {hint && <span class="order-hint">{hint}</span>}
          <span class="order-cost">{pending ? t('ui.actions.queued') : cost}</span>
        </span>
      </button>
    </li>
  );
}

function Fact({ icon, wide = false, children }: { icon: IconName; wide?: boolean; children: string }) {
  return (
    <li class={wide ? 'wide' : undefined}>
      <Icon name={icon} size={20} />
      <span>{children}</span>
    </li>
  );
}

function Result({ r }: { r: SimView['lab']['results'][number] }) {
  return (
    <li>
      <StatusBadge kind={r.positive ? 'colonized' : 'negative'} size={22} />
      <span class={r.positive ? 'res-pos' : ''}>
        {t('ui.patient.result', {
          day: Math.floor(r.takenTick / 24) + 1,
          kind: t(`ui.patient.kind.${r.kind}`),
          value: t(`ui.patient.value.${r.positive ? 'positive' : 'negative'}`),
        })}
      </span>
    </li>
  );
}

/** Ficha del paciente de una cama: solo lo conocido, y las acciones sobre él o su habitación. */
export function PatientSheet({ bedId, view: v }: { bedId: string; view: SimView }) {
  const [moveTo, setMoveTo] = useState('');
  const bed = v.beds.find((b) => b.id === bedId);
  if (!bed) return null;
  const scenario = viewedScenario();
  const c = scenario.economy.costs;
  const loc = locale.value;
  const cost = (k: keyof typeof c) => formatCost(t, loc, c[k]);
  const vis = bedVisual(bed, missionPathogen());
  const p = bed.patient;
  const devices = p ? (['cvc', 'urinary', 'mv'] as const).filter((d) => p.devices[d]) : [];
  const results = p
    ? v.lab.results.filter((r) => r.patientId === p.id).sort((a, b) => b.resultTick - a.resultTick)
    : [];
  const freeBeds = v.beds.filter((b) => b.open && !b.patient && b.id !== bed.id);
  const knownPositive = vis.state === 'colonized' || vis.state === 'infected';
  const moveCost = cost('movePatient');
  const escalateCost = cost('escalateCare');
  const roomKind = (k: string) => t(`ui.patient.room.${k === 'single' ? 'single' : 'bay'}`);
  const roomEmpty = v.beds.filter((b) => b.roomId === bed.roomId).every((b) => !b.patient);
  // Enfermería de turno que lleva esta cama (lo sabe cualquiera en la planta).
  const nurse = v.staff.find((s) => s.role === 'nurse' && s.assignedBeds.includes(bed.id));

  return (
    <section class="sheet" aria-labelledby="sheet-title">
      <header class="sheet-header">
        <StatusBadge kind={vis.state} size={48} />
        <div>
          <h2 id="sheet-title">{t('ui.bed.title', { id: bed.id })}</h2>
          <p class="sheet-state">
            <strong class={`state-${vis.state}`}>
              {p
                ? t(`ui.map.legend.${vis.state}`)
                : bed.deceased
                  ? t('ui.bed.deceased')
                  : bed.open
                    ? t('ui.bed.empty')
                    : t('ui.bed.closed')}
            </strong>
            <span class="muted">{t(`ui.bed.room.${bed.roomKind === 'single' ? 'single' : 'bay'}`)}</span>
          </p>
          {nurse && (
            <p class="muted small">
              {t(nurse.tired ? 'ui.bed.nurseTired' : 'ui.bed.nurse', { name: nurse.name })}
            </p>
          )}
        </div>
        <IconButton
          icon="close"
          label={t('ui.bed.close')}
          variant="ghost"
          onClick={() => (selectedBed.value = null)}
        />
      </header>

      {bed.deceased && (
        <div class="note" role="status">
          <Icon name="severity" size={20} />
          <p>{t('ui.bed.deceasedBody')}</p>
        </div>
      )}

      {p && (
        <>
          {p.deteriorating && (
            <div class="note note-yellow" role="alert">
              <Icon name="warning" size={20} />
              <div>
                <strong>{t('ui.patient.deterioration.title')}</strong>
                <p>{t('ui.patient.deterioration.short')}</p>
                {p.escalated ? (
                  <p class="muted">{t('ui.patient.deterioration.done')}</p>
                ) : (
                  <>
                    <button
                      type="button"
                      class="btn btn-sm btn-primary"
                      disabled={isPending((a) => a.type === 'escalateCare' && a.patientId === p.id)}
                      onClick={() => dispatch({ type: 'escalateCare', patientId: p.id })}
                    >
                      <Icon name="severity" size={18} />
                      {t('ui.patient.deterioration.action')}
                    </button>{' '}
                    <span class="order-cost">{escalateCost}</span>
                  </>
                )}
                <More label={t('ui.info.why')}>{t('ui.patient.deterioration.body')}</More>
              </div>
            </div>
          )}
          {(p.precautions.contact || p.precautions.isolation || p.pendingSamples > 0) && (
            <ul class="chips">
              {p.precautions.contact && (
                <li class="chip chip-yellow">
                  <Icon name="contact" size={18} />
                  {t('ui.bed.contact')}
                </li>
              )}
              {p.precautions.isolation && (
                <li class="chip chip-red">
                  <Icon name="isolation" size={18} />
                  {t('ui.bed.isolation')}
                </li>
              )}
              {p.pendingSamples > 0 && (
                <li class="chip chip-blue">
                  <Icon name="screening" size={18} />
                  {t('ui.bed.pending', { count: p.pendingSamples })}
                </li>
              )}
            </ul>
          )}
          {knownPositive && !p.precautions.contact && !p.precautions.isolation && (
            <div class="note note-yellow no-precautions" role="status">
              <Icon name="warning" size={20} />
              <div>
                <strong>{t('ui.patient.noPrecautions.title')}</strong>
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  disabled={isPending((a) => a.type === 'setContactPrecautions' && a.patientId === p.id)}
                  onClick={() => dispatch({ type: 'setContactPrecautions', patientId: p.id, enabled: true })}
                >
                  <Icon name="contact" size={18} />
                  {t('ui.patient.noPrecautions.action')}
                </button>
                <More label={t('ui.info.why')}>{t('ui.patient.noPrecautions.body')}</More>
              </div>
            </div>
          )}
          <ul class="facts">
            <Fact icon="calendar">{t('ui.bed.days', { count: p.daysInUnit })}</Fact>
            <Fact icon="severity">{t(`ui.patient.severity.${SEVERITY[p.severity - 1]}`)}</Fact>
            <Fact icon="antibiotics">
              {!p.abx.active
                ? t('ui.patient.abx.none')
                : t(`ui.patient.abx.${p.abx.broad ? 'broad' : 'narrow'}`, { days: p.abx.days })}
            </Fact>
            {p.surgical && <Fact icon="surgical">{t('ui.patient.surgical')}</Fact>}
            {p.surgery && (
              <Fact icon="surgical">
                {p.surgery.orId
                  ? t(`ui.patient.surgery.${p.surgery.status === 'inOr' ? 'inOr' : 'done'}`, {
                      room: orName(p.surgery.orId),
                    })
                  : t(`ui.patient.surgery.${p.surgery.status === 'pending' ? 'pending' : 'doneBefore'}`)}
              </Fact>
            )}
            {p.transferIn && <Fact icon="transfer">{t('ui.patient.transferIn')}</Fact>}
            <Fact icon="device" wide={devices.length > 1}>
              {devices.length > 0
                ? t('ui.bed.devices', { list: devices.map((d) => t(`ui.bed.device.${d}`)).join(', ') })
                : t('ui.bed.noDevices')}
            </Fact>
          </ul>

          <div class="last-result">
            <h3>{t('ui.patient.lastResult')}</h3>
            {results[0] ? (
              <ul class="results">
                <Result r={results[0]} />
              </ul>
            ) : (
              <p class="muted">{t('ui.patient.noResults')}</p>
            )}
          </div>
          {vis.state === 'unknown' && results.some((r) => r.kind === 'clinical' && !r.positive) && (
            <p class="muted small">{t('ui.patient.clinicalOnly')}</p>
          )}
          {results.length > 1 && (
            <Fold icon="surveillance" label={t('ui.patient.olderResults')} note={results.length - 1}>
              <ul class="results">
                {results.slice(1, 7).map((r) => (
                  <Result key={r.sampleId} r={r} />
                ))}
              </ul>
            </Fold>
          )}

          <h3>{t('ui.patient.actions')}</h3>
          <ul class="orders orders-patient">
            <Order
              action={{ type: 'screenPatient', patientId: p.id }}
              icon="screening"
              label={t('ui.patient.screen')}
              cost={cost('screeningSample')}
            />
            <Order
              action={{ type: 'setContactPrecautions', patientId: p.id, enabled: !p.precautions.contact }}
              icon="contact"
              label={p.precautions.contact ? t('ui.patient.contactOff') : t('ui.patient.contactOn')}
              cost={formatCost(t, loc, c.contactPrecautionsPerPatientDay, 'perPatientDay')}
              active={p.precautions.contact}
            />
            {bed.roomKind === 'single' && (
              <Order
                action={{ type: 'setIsolation', patientId: p.id, enabled: !p.precautions.isolation }}
                icon="isolation"
                label={p.precautions.isolation ? t('ui.patient.isolateOff') : t('ui.patient.isolateOn')}
                cost={formatCost(t, loc, c.isolationPerPatientDay, 'perPatientDay')}
                active={p.precautions.isolation}
              />
            )}
            {knownPositive && scenario.pathogens[0]!.decolonization.successProb > 0 && (
              <Order
                action={{ type: 'decolonize', patientId: p.id }}
                icon="decolonize"
                label={t('ui.patient.decolonize')}
                hint={t('ui.patient.decolonizeHint')}
                cost={cost('decolonization')}
              />
            )}
          </ul>
          {p.lines && <LinesSection patient={p} />}
          <Fold icon="move" label={t('ui.patient.moveOther')}>
            <div class="move-row">
              <label class="field">
                <span>{t('ui.patient.moveTo')}</span>
                <select
                  value={moveTo}
                  onChange={(e) => setMoveTo((e.currentTarget as HTMLSelectElement).value)}
                  disabled={freeBeds.length === 0}
                >
                  <option value="">
                    {freeBeds.length === 0 ? t('ui.patient.noFreeBeds') : t('ui.patient.chooseBed')}
                  </option>
                  {freeBeds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {t('ui.patient.moveBed', { id: b.id, room: roomKind(b.roomKind) })}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                class="btn"
                disabled={!moveTo}
                onClick={() => {
                  dispatch({ type: 'movePatient', patientId: p.id, bedId: moveTo });
                  setMoveTo('');
                }}
              >
                <Icon name="move" size={20} />
                {t('ui.patient.move')}
              </button>
              <span class="order-cost">{moveCost}</span>
            </div>
          </Fold>
        </>
      )}

      {/* Sin paciente es lo único que se puede hacer; en la visita guiada, lo que se señala. */}
      <Fold icon="clean" label={t('ui.patient.roomActions')} open={!p || rookie.value !== null}>
        <ul class="orders orders-room">
          <Order
            action={{ type: 'terminalClean', bedId: bed.id }}
            icon="clean"
            label={t('ui.patient.terminalClean')}
            cost={cost('terminalCleaning')}
          />
          <Order
            action={{ type: 'drainDisinfection', roomId: bed.roomId }}
            icon="drain"
            label={t('ui.patient.drain')}
            cost={cost('drainDisinfection')}
          />
          {roomEmpty && (
            <Order
              action={{ type: 'uvDisinfection', roomId: bed.roomId }}
              icon="uv"
              label={t('ui.patient.uv')}
              hint={t('ui.patient.uvHint')}
              cost={cost('uvDisinfection')}
            />
          )}
        </ul>
      </Fold>
    </section>
  );
}
