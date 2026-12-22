import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { useEffect, useRef } from 'preact/hooks';
import { activeTab, seenAlerts, selectedBed, sheetOpen, type Tab } from '../app/store';
import { openBriefing } from './Briefing';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { PatientSheet } from './PatientSheet';
import { ActionsTab } from './tabs/ActionsTab';
import { AlertsTab } from './tabs/AlertsTab';
import { SurveillanceTab } from './tabs/SurveillanceTab';
import { WardTab } from './tabs/WardTab';

const TABS: readonly Tab[] = ['surveillance', 'actions', 'alerts', 'ward'];

/**
 * Escritorio: panel lateral derecho con pestañas. Móvil: barra de pestañas abajo y hoja inferior.
 * La ficha del paciente sustituye al contenido mientras hay una cama seleccionada.
 */
export function SidePanel({ view: v, missionView }: { view: SimView; missionView: SimView }) {
  const tab = activeTab.value;
  const bed = selectedBed.value;
  // El globo cuenta las alertas nuevas de la planta de la misión (en otra planta no hay globo).
  const alerts =
    v === missionView ? Math.max(0, missionView.surveillance.alerts.length - seenAlerts.value) : 0;
  const body = useRef<HTMLDivElement>(null);
  // Al cambiar de pestaña o de cama el contenido se rehace: si el foco se ha quedado sin dueño, va al panel.
  useEffect(() => {
    const a = document.activeElement;
    if (!a || a === document.body) body.current?.focus({ preventScroll: true });
  }, [bed, tab]);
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
            <Icon name={id} />
            <span>{t(`ui.tabs.${id}`)}</span>
            {id === 'alerts' && alerts > 0 && (
              <span class="badge" aria-label={t('ui.tabs.alertCount', { count: alerts })}>
                {alerts}
              </span>
            )}
          </button>
        ))}
      </div>
      {/* La clave reinicia el desplazamiento al cambiar de pestaña o de cama. */}
      <div
        class="panel-body"
        id="panel-body"
        role="tabpanel"
        key={bed ?? tab}
        ref={body}
        tabIndex={-1}
        aria-labelledby={bed ? 'sheet-title' : `tab-${tab}`}
      >
        {!bed && (
          <header class="panel-head">
            <h2>{t(`ui.tabs.${tab}`)}</h2>
            {tab === 'actions' && (
              <button type="button" class="btn btn-sm btn-ghost" onClick={openBriefing}>
                <Icon name="check" size={18} />
                {t('ui.briefing.open')}
              </button>
            )}
            <IconButton
              icon="close"
              label={t('ui.panel.close')}
              variant="ghost"
              onClick={() => (sheetOpen.value = false)}
            />
          </header>
        )}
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
