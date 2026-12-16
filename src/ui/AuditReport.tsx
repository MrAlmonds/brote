import { useState } from 'preact/hooks';
import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { closedAudit } from '../game/logic/scenes';

/** El informe que entrega el auditor al cerrar cada semana de observación. */
export function AuditReport({ view: v }: { view: SimView }) {
  const latest = closedAudit(v);
  // Los informes de antes de montar la interfaz (partida continuada, cambio de planta) se dan por leídos.
  const [read, setRead] = useState(latest?.week ?? -1);
  if (!latest || latest.week <= read) return null;
  const pct = Math.round(latest.compliance * 100);
  return (
    <div class="audit-report" role="status">
      <h3>{t('ui.scenes.audit.title', { week: latest.week + 1 })}</h3>
      <p>{t('ui.scenes.audit.body', { pct, n: latest.opportunities })}</p>
      <p>{t(`ui.scenes.audit.${pct >= 70 ? 'good' : pct >= 45 ? 'fair' : 'poor'}`)}</p>
      <button type="button" class="btn btn-sm" onClick={() => setRead(latest.week)}>
        {t('ui.tutorial.next')}
      </button>
    </div>
  );
}
