import type { PracticeId, PracticeRow, Trend, WeekReport } from '../game/logic/weekLog';
import { locale, t } from '../app/i18n';
import { getSession, view } from '../app/store';
import { Fold } from './Disclosure';
import { capitalize, formatNumber, listOf } from './format';
import { Icon, type IconName } from './Icon';

const TONE: Record<Trend, 'good' | 'bad' | 'flat'> = {
  first: 'flat',
  none: 'good',
  fewer: 'good',
  fewerBlind: 'flat',
  same: 'flat',
  more: 'bad',
  moreSeen: 'flat',
};

const PRACTICE_ICON: Record<PracticeId, IconName> = {
  hands: 'hygiene',
  coverage: 'screening',
  precautions: 'contact',
  broadAbx: 'antibiotics',
  cleaning: 'clean',
  morale: 'morale',
};

const euros = (n: number) => t('ui.cost.euros', { value: formatNumber(locale.value, n) });
const hours = (n: number) => t('ui.cost.hours', { value: formatNumber(locale.value, n) });
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + formatNumber(locale.value, Math.abs(n));

/** Los lunes, en una esquina: lo esencial de la semana. No para el reloj; al tocarla se abre la reunión. */
export function WeekCard({ week: w, onOpen }: { week: WeekReport; onOpen: () => void }) {
  return (
    <button type="button" class={`deferred-chip week-card week-${TONE[w.trend]}`} onClick={onOpen}>
      <strong>{t('ui.week.title', { week: w.week })}</strong>
      <span class="week-trend">{t(`ui.week.trend.${w.trend}`)}</span>
      <span class="week-mini">
        <span>
          <Icon name="screening" size={16} />
          {t('ui.week.newCases', { count: w.cases })}
        </span>
        <span>
          <Icon name="budget" size={16} />
          {euros(w.spent)}
        </span>
      </span>
      <span class="week-open">{t('ui.week.open')}</span>
    </button>
  );
}

function Practice({ row }: { row: PracticeRow }) {
  const show = (n: number) =>
    row.id === 'morale'
      ? formatNumber(locale.value, n)
      : t('ui.week.percent', { value: formatNumber(locale.value, n * 100) });
  return (
    <li class={`week-${row.verdict}`}>
      <Icon name={PRACTICE_ICON[row.id]} size={20} />
      <div>
        <strong>{t(`ui.week.practice.${row.id}`)}</strong>
        {row.by.length > 0 && (
          <span class="muted small">
            {capitalize(
              listOf(
                locale.value,
                row.by.map((m) => t(`ui.week.measure.${m}`)),
              ),
            )}
          </span>
        )}
        {row.verdict === 'unmeasured' && <span class="small">{t(`ui.week.blind.${row.id}`)}</span>}
      </div>
      <div class="week-change">
        {row.now !== null && (
          <span>{row.before === null ? show(row.now) : `${show(row.before)} → ${show(row.now)}`}</span>
        )}
        <span class="week-verdict">{t(`ui.week.verdict.${row.verdict}`)}</span>
      </div>
    </li>
  );
}

/** Dentro de la reunión: qué ha cambiado, qué se ha notado de lo hecho y en qué se ha ido el dinero. */
export function WeekSummary({
  week: w,
  past,
  decided,
}: {
  week: WeekReport;
  past?: boolean;
  decided?: string;
}) {
  const meters = (['trust', 'morale', 'reputation'] as const)
    .map((id) => ({ id, change: Math.round(w.meters[id]) }))
    .filter((m) => m.change !== 0);
  return (
    <section class="week-report" aria-label={t('ui.week.title', { week: w.week })}>
      <p class={`week-headline week-${TONE[w.trend]}`}>
        {!past && <strong>{t('ui.week.title', { week: w.week })}. </strong>}
        {t(`ui.week.trend.${w.trend}`)}
      </p>
      <dl class="week-tiles">
        <div>
          <dt>{t('ui.week.positives')}</dt>
          <dd>{w.cases}</dd>
          <dd class="muted small">
            {w.cases > 0 && <>{t('ui.week.acquired', { count: w.acquired })} </>}
            {w.week > 1 && t('ui.week.before', { count: w.before })}
          </dd>
        </div>
        <div>
          <dt>{t('ui.week.spent')}</dt>
          <dd>{euros(w.spent)}</dd>
          <dd class="muted small">{t('ui.week.hours', { hours: hours(w.hours) })}</dd>
        </div>
      </dl>
      {w.deaths > 0 && <p class="small">{t('ui.week.deaths', { count: w.deaths })}</p>}
      <h3>{t('ui.week.noticed')}</h3>
      {w.practices.length > 0 ? (
        <ul class="week-practices">
          {w.practices.map((r) => (
            <Practice key={r.id} row={r} />
          ))}
        </ul>
      ) : (
        <p class="muted small">{t('ui.week.nothing')}</p>
      )}
      {(w.spending.length > 0 || meters.length > 0) && (
        <Fold icon="budget" label={t('ui.week.detail')}>
          <ul class="week-detail">
            {w.spending.map((s) => (
              <li key={s.group}>
                <span>{t(`ui.week.group.${s.group}`)}</span>
                <span>{euros(s.euros)}</span>
              </li>
            ))}
            {meters.map((m) => (
              <li key={m.id}>
                <span>{t(`ui.meters.${m.id}`)}</span>
                <span>{signed(m.change)}</span>
              </li>
            ))}
          </ul>
        </Fold>
      )}
      {decided && (
        <p class="small">
          <strong>{t('ui.week.decided')}</strong> {t(`events.weeklyMeeting.options.${decided}`)}
        </p>
      )}
      {!past && <p class="muted small">{t('ui.week.caveat')}</p>}
    </section>
  );
}

/** En Vigilancia: todas las semanas cerradas, la última primero, con lo que se acordó en cada reunión. */
export function WeekHistory() {
  // Las reuniones son de la planta de la misión, se mire la que se mire.
  const { reports } = getSession().weeks;
  return (
    <section class="week-history" aria-labelledby="weeks-title">
      <h3 id="weeks-title">{t('ui.week.history')}</h3>
      {reports.length === 0 ? (
        <p class="muted small">{t('ui.week.historyEmpty')}</p>
      ) : (
        <>
          {[...reports].reverse().map((w) => (
            <Fold
              key={w.dialogId}
              label={t('ui.week.title', { week: w.week })}
              note={`${t('ui.week.newCases', { count: w.cases })} · ${euros(w.spent)}`}
            >
              <WeekSummary
                week={w}
                past
                decided={view.value?.dialogs.resolved.find((d) => d.id === w.dialogId)?.option}
              />
            </Fold>
          ))}
          <p class="muted small">{t('ui.week.caveat')}</p>
        </>
      )}
    </section>
  );
}
