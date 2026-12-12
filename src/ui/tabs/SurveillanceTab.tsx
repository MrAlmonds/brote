import type { SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';

/** Resumen provisional de la vigilancia. Las curvas y el funnel plot llegan en H9. */
export function SurveillanceTab({ view: v }: { view: SimView }) {
  const loc = locale.value;
  const s = v.surveillance;
  const patients = v.beds.flatMap((b) => (b.patient ? [b.patient] : []));
  const screened = patients.filter((p) => Object.values(p.lastResultTick).some((x) => x !== null)).length;
  const positives = patients.filter((p) =>
    Object.values(p.known).some((k) => k === 'colonized' || k === 'infected'),
  ).length;
  const sir = s.sir.acquisition;
  const complete = s.weeks.filter((w) => !w.partial);
  const last = complete.at(-1);
  return (
    <div class="surveillance-tab">
      <ul class="stat-list">
        <li>{t('ui.surveillance.knownPositives', { count: positives })}</li>
        <li>{t('ui.surveillance.screened', { screened, total: patients.length })}</li>
        {last ? (
          <li>
            {t('ui.surveillance.lastWeek', {
              week: last.week + 1,
              value: formatNumber(loc, last.acquisition.rate, 1),
            })}
          </li>
        ) : (
          <li>{t('ui.surveillance.noData')}</li>
        )}
        {Number.isFinite(sir.ratio) && (
          <li>
            {t('ui.surveillance.sir', {
              value: formatNumber(loc, sir.ratio, 2),
              low: formatNumber(loc, sir.ci.lower, 2),
              high: formatNumber(loc, sir.ci.upper, 2),
            })}
          </li>
        )}
      </ul>
      <p class="hint-inline">{t('ui.surveillance.soon')}</p>
    </div>
  );
}
