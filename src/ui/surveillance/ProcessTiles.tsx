import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { MIN_COVERAGE, type ProcessIndicators } from './derive';

/**
 * Indicadores de proceso: miden la calidad de la vigilancia, no la del hospital. Sin cobertura de cribado ni
 * un laboratorio al día, los gráficos de casos describen lo que se ha mirado, no lo que ocurre.
 */
export function ProcessTiles({ p }: { p: ProcessIndicators }) {
  const loc = locale.value;
  const n = (x: number, d = 0) => formatNumber(loc, x, d);
  const lowCoverage = p.patients >= 3 && p.coverage < MIN_COVERAGE;
  const slow = p.outage || (p.lagDays !== null && p.lagDays >= 3);
  return (
    <section aria-labelledby="process-title" class="process">
      <h3 id="process-title" class="section-title">
        {t('ui.surv.process.title')}
      </h3>
      <div class="tiles">
        <div class={`tile${lowCoverage ? ' tile-warn' : ''}`}>
          <span class="tile-label">{t('ui.surv.process.coverage.label')}</span>
          <strong class="tile-value">{`${n(p.coverage * 100)} %`}</strong>
          <span class="tile-sub">
            {t('ui.surv.process.coverage.sub', { covered: p.covered, total: p.patients })}
          </span>
        </div>
        <div class={`tile${slow ? ' tile-warn' : ''}`}>
          <span class="tile-label">{t('ui.surv.process.lag.label')}</span>
          <strong class="tile-value">
            {p.lagDays === null ? '—' : t('ui.surv.process.lag.value', { days: n(p.lagDays, 1) })}
          </strong>
          <span class="tile-sub">
            {p.outage ? t('ui.surv.process.lag.outage') : t('ui.surv.process.lag.sub')}
          </span>
        </div>
        <div class="tile">
          <span class="tile-label">{t('ui.surv.process.pending.label')}</span>
          <strong class="tile-value">{p.pending}</strong>
          <span class="tile-sub">{t('ui.surv.process.pending.sub', { held: p.held })}</span>
        </div>
        <div class="tile">
          <span class="tile-label">{t('ui.surv.process.hours.label')}</span>
          <strong class="tile-value">{t('ui.surv.process.hours.value', { hours: n(p.hoursLeft, 1) })}</strong>
          <span class="tile-sub">{t('ui.surv.process.hours.sub')}</span>
        </div>
      </div>
    </section>
  );
}
