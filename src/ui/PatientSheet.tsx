import { useState } from 'preact/hooks';
import type { Action, SimView } from '../engine';
import { locale, t } from '../app/i18n';
import { dispatch, getSession, isPending, selectedBed } from '../app/store';
import { bedVisual } from '../game/logic/bedState';
import { formatCost } from './format';
import { ICON } from './icons';

const SEVERITY = ['low', 'medium', 'high'] as const;

function Btn({ action, label, hint }: { action: Action; label: string; hint?: string }) {
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(action));
  return (
    <li class="sheet-action">
      <button
        type="button"
        class="btn"
        disabled={pending}
        aria-busy={pending}
        onClick={() => dispatch(action)}
      >
        {pending ? ICON.busy : label}
      </button>
      {hint && <span class="action-hint">{hint}</span>}
    </li>
  );
}

/** Ficha del paciente de una cama: solo lo conocido, y las acciones sobre él o su habitación. */
export function PatientSheet({ bedId, view: v }: { bedId: string; view: SimView }) {
  const [moveTo, setMoveTo] = useState('');
  const bed = v.beds.find((b) => b.id === bedId);
  if (!bed) return null;
  const scenario = getSession().sim.scenario;
  const c = scenario.economy.costs;
  const loc = locale.value;
  const cost = (k: keyof typeof c) => formatCost(t, loc, c[k]);
  const pathogen = scenario.pathogens[0]!.id;
  const vis = bedVisual(bed, pathogen);
  const p = bed.patient;
  const devices = p ? (['cvc', 'urinary', 'mv'] as const).filter((d) => p.devices[d]) : [];
  const results = p
    ? v.lab.results.filter((r) => r.patientId === p.id).sort((a, b) => b.resultTick - a.resultTick)
    : [];
  const freeBeds = v.beds.filter((b) => b.open && !b.patient && b.id !== bed.id);
  const knownPositive = vis.state === 'colonized' || vis.state === 'infected';
  const roomKind = (k: string) => t(`ui.patient.room.${k === 'single' ? 'single' : 'bay'}`);
  const moveCost = cost('movePatient');
  const roomEmpty = v.beds.filter((b) => b.roomId === bed.roomId).every((b) => !b.patient);

  return (
    <section class="sheet" aria-labelledby="sheet-title">
      <header class="sheet-header">
        <h2 id="sheet-title">
          <span class={`lg-icon lg-${vis.state}`} aria-hidden="true" />
          {t('ui.bed.title', { id: bed.id })}
        </h2>
        <button
          type="button"
          class="btn"
          aria-label={t('ui.bed.close')}
          title={t('ui.bed.close')}
          onClick={() => (selectedBed.value = null)}
        >
          {ICON.close}
        </button>
      </header>
      <p class="muted">{t(`ui.bed.room.${bed.roomKind === 'single' ? 'single' : 'bay'}`)}</p>

      {!p && <p>{bed.open ? t('ui.bed.empty') : t('ui.bed.closed')}</p>}

      {p && (
        <>
          <ul class="facts">
            <li>
              <strong>{t('ui.bed.known', { state: t(`ui.map.legend.${vis.state}`) })}</strong>
            </li>
            {p.pendingSamples > 0 && <li>{t('ui.bed.pending', { count: p.pendingSamples })}</li>}
            <li>{t('ui.bed.days', { count: p.daysInUnit })}</li>
            <li>{t(`ui.patient.severity.${SEVERITY[p.severity - 1]}`)}</li>
            <li>
              {devices.length > 0
                ? t('ui.bed.devices', { list: devices.map((d) => t(`ui.bed.device.${d}`)).join(', ') })
                : t('ui.bed.noDevices')}
            </li>
            <li>
              {!p.abx.active
                ? t('ui.patient.abx.none')
                : t(`ui.patient.abx.${p.abx.broad ? 'broad' : 'narrow'}`, { days: p.abx.days })}
            </li>
            {p.surgical && <li>{t('ui.patient.surgical')}</li>}
            {p.transferIn && <li>{t('ui.patient.transferIn')}</li>}
            {p.precautions.contact && <li>{t('ui.bed.contact')}</li>}
            {p.precautions.isolation && <li>{t('ui.bed.isolation')}</li>}
          </ul>

          <h3>{t('ui.patient.results')}</h3>
          {results.length === 0 ? (
            <p class="muted">{t('ui.patient.noResults')}</p>
          ) : (
            <ul class="results">
              {results.slice(0, 6).map((r) => (
                <li key={r.sampleId} class={r.positive ? 'res-pos' : ''}>
                  {t('ui.patient.result', {
                    day: Math.floor(r.takenTick / 24) + 1,
                    kind: t(`ui.patient.kind.${r.kind}`),
                    value: t(`ui.patient.value.${r.positive ? 'positive' : 'negative'}`),
                  })}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <h3>{t('ui.patient.actions')}</h3>
      <ul class="sheet-actions">
        {p && (
          <>
            <Btn
              action={{ type: 'screenPatient', patientId: p.id }}
              label={t('ui.patient.screen')}
              hint={cost('screeningSample')}
            />
            <Btn
              action={{ type: 'setContactPrecautions', patientId: p.id, enabled: !p.precautions.contact }}
              label={p.precautions.contact ? t('ui.patient.contactOff') : t('ui.patient.contactOn')}
              hint={formatCost(t, loc, c.contactPrecautionsPerPatientDay, 'perPatientDay')}
            />
            {bed.roomKind === 'single' && (
              <Btn
                action={{ type: 'setIsolation', patientId: p.id, enabled: !p.precautions.isolation }}
                label={p.precautions.isolation ? t('ui.patient.isolateOff') : t('ui.patient.isolateOn')}
                hint={formatCost(t, loc, c.isolationPerPatientDay, 'perPatientDay')}
              />
            )}
            <li class="sheet-action move">
              <label>
                <span>{t('ui.patient.moveTo')}</span>
                <select
                  value={moveTo}
                  onChange={(e) => setMoveTo((e.currentTarget as HTMLSelectElement).value)}
                  disabled={freeBeds.length === 0}
                >
                  <option value="">{freeBeds.length === 0 ? t('ui.patient.noFreeBeds') : ''}</option>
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
                {t('ui.patient.move')}
              </button>
              <span class="action-hint">{moveCost}</span>
            </li>
            {knownPositive && (
              <Btn
                action={{ type: 'decolonize', patientId: p.id }}
                label={t('ui.patient.decolonize')}
                hint={`${cost('decolonization')} · ${t('ui.patient.decolonizeHint')}`}
              />
            )}
          </>
        )}
        <Btn
          action={{ type: 'terminalClean', bedId: bed.id }}
          label={t('ui.patient.terminalClean')}
          hint={cost('terminalCleaning')}
        />
        <Btn
          action={{ type: 'drainDisinfection', roomId: bed.roomId }}
          label={t('ui.patient.drain')}
          hint={cost('drainDisinfection')}
        />
        {roomEmpty && (
          <Btn
            action={{ type: 'uvDisinfection', roomId: bed.roomId }}
            label={t('ui.patient.uv')}
            hint={`${cost('uvDisinfection')} · ${t('ui.patient.uvHint')}`}
          />
        )}
      </ul>
    </section>
  );
}
