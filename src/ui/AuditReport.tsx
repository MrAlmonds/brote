import { useEffect, useState } from 'preact/hooks';
import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { closedAudit } from '../game/logic/scenes';
import { Icon } from './Icon';
import { IconButton } from './IconButton';

/** El resultado queda también en la pestaña Acciones: la tarjeta se retira sola si nadie la cierra. */
const VISIBLE_MS = 14_000;

/** El informe que entrega el auditor al cerrar cada semana de observación. */
export function AuditReport({ view: v }: { view: SimView }) {
  const latest = closedAudit(v);
  // Los informes de antes de montar la interfaz (partida continuada, cambio de planta) se dan por leídos.
  const [read, setRead] = useState(latest?.week ?? -1);
  const week = latest && latest.week > read ? latest.week : null;
  useEffect(() => {
    if (week === null) return;
    const id = setTimeout(() => setRead(week), VISIBLE_MS);
    return () => clearTimeout(id);
  }, [week]);
  if (!latest || week === null) return null;
  const pct = Math.round(latest.compliance * 100);
  return (
    <section class="audit-report" aria-label={t('ui.scenes.audit.title', { week: week + 1 })}>
      <span class="feed-icon">
        <Icon name="hygiene" size={18} />
      </span>
      <div>
        <strong>{t('ui.scenes.audit.body', { pct, n: latest.opportunities })}</strong>
        <p>{t(`ui.scenes.audit.${pct >= 70 ? 'good' : pct >= 45 ? 'fair' : 'poor'}`)}</p>
      </div>
      <IconButton
        icon="close"
        label={t('ui.scenes.audit.close')}
        variant="ghost"
        onClick={() => setRead(week)}
      />
    </section>
  );
}
