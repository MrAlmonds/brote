import { useEffect, useState } from 'preact/hooks';
import type { SimView } from '../engine';
import { t } from '../app/i18n';
import { HandsCard } from './BedsideSection';
import { IconButton } from './IconButton';

/** Lo que se vio queda también en Vigilancia: la tarjeta se retira sola si nadie la cierra. */
const VISIBLE_MS = 14_000;

/** Al terminar de acompañar a alguien: lo que hizo en cada contacto y lo que se le comenta. */
export function HandsReport({ view: v }: { view: SimView }) {
  const latest = v.bedside.sessions.at(-1);
  // Lo de antes de montar la interfaz (partida continuada, cambio de planta) se da por visto.
  const [read, setRead] = useState(latest?.tick ?? -1);
  const tick = latest && latest.tick > read ? latest.tick : null;
  useEffect(() => {
    if (tick === null) return;
    const id = setTimeout(() => setRead(tick), VISIBLE_MS);
    return () => clearTimeout(id);
  }, [tick]);
  if (!latest || tick === null) return null;
  return (
    <section class="audit-report hands-report" aria-label={t('ui.bedside.coach.title')}>
      <HandsCard session={latest} />
      <IconButton
        icon="close"
        label={t('ui.bedside.coach.close')}
        variant="ghost"
        onClick={() => setRead(tick)}
      />
    </section>
  );
}
