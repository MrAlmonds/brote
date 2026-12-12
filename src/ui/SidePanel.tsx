import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { activeTab, selectedBed, sheetOpen, type Tab } from '../app/store';
import { PatientSheet } from './PatientSheet';
import { ActionsTab } from './tabs/ActionsTab';
import { AlertsTab } from './tabs/AlertsTab';
import { SurveillanceTab } from './tabs/SurveillanceTab';
import { WardTab } from './tabs/WardTab';
import { ICON } from './icons';

const TABS: readonly Tab[] = ['surveillance', 'actions', 'alerts', 'ward'];

/**
 * Escritorio: panel lateral derecho con pestañas. Móvil: barra de pestañas abajo y hoja inferior.
 * La ficha del paciente sustituye al contenido mientras hay una cama seleccionada.
 */
export function SidePanel({ view: v }: { view: SimView }) {
  const tab = activeTab.value;
  const bed = selectedBed.value;
  const unseenAlerts = v.surveillance.alerts.length;
  const select = (id: Tab) => {
    if (activeTab.value === id && sheetOpen.value && !selectedBed.value) sheetOpen.value = false;
    else {
      activeTab.value = id;
      sheetOpen.value = true;
    }
    selectedBed.value = null;
  };
  const open = sheetOpen.value || bed !== null;
  return (
    <aside class={`sidepanel${open ? ' open' : ''}`} aria-label={t('ui.tabs.label')}>
      <div class="tabbar" role="tablist" aria-label={t('ui.tabs.label')}>
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id && !bed}
            aria-controls="panel-body"
            class="tab"
            onClick={() => select(id)}
          >
            {t(`ui.tabs.${id}`)}
            {id === 'alerts' && unseenAlerts > 0 && <span class="badge">{unseenAlerts}</span>}
          </button>
        ))}
      </div>
      <div
        class="panel-body"
        id="panel-body"
        role="tabpanel"
        aria-labelledby={bed ? undefined : `tab-${tab}`}
      >
        <button
          type="button"
          class="btn sheet-close"
          aria-label={t('ui.panel.close')}
          title={t('ui.panel.close')}
          onClick={() => {
            sheetOpen.value = false;
            selectedBed.value = null;
          }}
        >
          {ICON.close}
        </button>
        {bed ? (
          <PatientSheet bedId={bed} view={v} />
        ) : tab === 'actions' ? (
          <ActionsTab view={v} />
        ) : tab === 'alerts' ? (
          <AlertsTab view={v} />
        ) : tab === 'ward' ? (
          <WardTab view={v} />
        ) : (
          <SurveillanceTab view={v} />
        )}
      </div>
    </aside>
  );
}
