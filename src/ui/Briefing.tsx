import { useRef } from 'preact/hooks';
import { t } from '../app/i18n';
import { briefing, getSession } from '../app/store';
import { More } from './Disclosure';
import { useFocusTrap } from './focusTrap';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { WardPlate } from './WardPlate';

let resumeOnClose = true;

/** Reabre el encargo desde el marcador (con el reloj parado mientras se lee). */
export function openBriefing(): void {
  const clock = getSession().clock;
  resumeOnClose = !clock.paused;
  if (!clock.paused) clock.togglePause();
  briefing.value = true;
}

function close(): void {
  briefing.value = false;
  const clock = getSession().clock;
  if (resumeOnClose && clock.paused) clock.togglePause();
  resumeOnClose = true;
}

/** La directora médica presenta el encargo: los objetivos de las estrellas, con sus cifras. */
export function Briefing() {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, 'briefing');
  const scenario = getSession().sim.scenario;
  const objectives = scenario.objectives;
  return (
    <div class="modal-backdrop">
      <div class="modal briefing" role="dialog" aria-modal="true" aria-labelledby="brief-title" ref={ref}>
        <div class="speaker speaker-lg">
          <Portrait id="director" size={104} />
          <div>
            <strong>{t('characters.director.name')}</strong>
            <span class="muted small">{t('characters.director.role')}</span>
            <q>{t(`scenarios.${scenario.id}.briefing`)}</q>
          </div>
        </div>
        <div class="ward-heading">
          <WardPlate id={scenario.id} large />
          <div>
            <span class="ward-heading-name">{t(`ui.floors.names.${scenario.id}`)}</span>
            <h2 id="brief-title">{t('ui.briefing.title')}</h2>
          </div>
        </div>
        <ul class="objectives">
          {objectives.map((o) => (
            <li key={o.id}>
              <Icon name="goal" />
              <More label={t(`ui.briefing.short.${o.id}`)}>
                {t(`ui.briefing.goal.${o.id}`, {
                  days: 'withinDays' in o ? o.withinDays : 0,
                  percent: 'maxRatio' in o ? Math.round(o.maxRatio * 100) : 0,
                  min: 'minAbsolute' in o ? o.minAbsolute : 0,
                  bedDays: 'maxLostBedDays' in o ? o.maxLostBedDays : 0,
                  morale: 'minMorale' in o ? o.minMorale : 0,
                  closed: 'maxClosedDays' in o ? o.maxClosedDays : 0,
                  bacteremias: 'maxBacteremias' in o ? o.maxBacteremias : 0,
                  deaths: 'maxDeaths' in o ? o.maxDeaths : 0,
                })}
              </More>
            </li>
          ))}
        </ul>
        <More label={t('ui.info.stars')}>{t('ui.debrief.starsRule')}</More>
        <div class="modal-options">
          <button type="button" class="btn btn-primary btn-lg" onClick={close} data-autofocus>
            <Icon name="play" />
            {t('ui.briefing.start')}
          </button>
        </div>
      </div>
    </div>
  );
}
