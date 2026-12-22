import { TICKS_PER_DAY, type SimView } from '../../engine';
import { t } from '../../app/i18n';
import { SwabItem } from '../BedsideSection';
import { linePath, linearScale, round } from '../charts/scale';
import { Tip, useTip } from '../charts/Tip';
import { Fold, More } from '../Disclosure';
import { handsDone } from '../feedLine';
import { capitalize } from '../format';
import { Icon } from '../Icon';
import { cleaningChecks, forgottenPoints } from './derive';

const W = 340;
const H = 150;
const M = { top: 12, right: 12, bottom: 28, left: 34 };
const LEVELS = [0, 0.5, 1];

/** Puntos limpios en cada comprobación con la linterna (puntos) y media de las seis últimas (línea). */
function CleaningTrend({ view: v }: { view: SimView }) {
  const { tip, bind } = useTip();
  const points = cleaningChecks(v);
  const title = t('ui.surv.bedside.cleaning');
  const x = linearScale([0, Math.max(v.tick, TICKS_PER_DAY * 14)], [M.left, W - M.right]);
  const y = linearScale([0, 1], [H - M.bottom, M.top]);
  const days = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round((f * x.domain[1]) / TICKS_PER_DAY));
  const at = (p: (typeof points)[number]) => [round(x(p.tick)), round(y(p.share))] as const;
  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} class="chart-svg">
          {LEVELS.map((l) => (
            <g key={l}>
              <line class={l === 0 ? 'baseline' : 'grid'} x1={M.left} x2={W - M.right} y1={y(l)} y2={y(l)} />
              <text class="axis-label" x={M.left - 5} y={y(l) + 3} text-anchor="end">
                {`${l * 100} %`}
              </text>
            </g>
          ))}
          {days.map((d) => (
            <text
              key={d}
              class="axis-label"
              x={round(x(d * TICKS_PER_DAY))}
              y={H - M.bottom + 12}
              text-anchor="middle"
            >
              {d + 1}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {t('ui.surv.curve.axisX')}
          </text>
          {points.length > 1 && (
            <path class="check-mean" d={linePath(points.map((p) => [x(p.tick), y(p.mean)] as const))} />
          )}
          {points.map((p) => {
            const [cx, cy] = at(p);
            const label = t('ui.surv.bedside.point', {
              bed: p.bedId,
              day: Math.floor(p.tick / TICKS_PER_DAY) + 1,
              percent: Math.round(p.share * 100),
            });
            return (
              <g key={`${p.tick}-${p.bedId}`} class="hit" {...bind(cx, cy, [label])}>
                <circle cx={cx} cy={cy} r="13" fill="transparent" />
                <circle class="check-dot" cx={cx} cy={cy} r="4.5" />
              </g>
            );
          })}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
    </figure>
  );
}

/** Lo comprobado en persona: limpieza, manos y cultivos del entorno. */
export function BedsideChecks({ view: v }: { view: SimView }) {
  const { checks, sessions, swabs } = v.bedside;
  const seen = sessions.filter((s) => s.contacts.length > 0);
  const total = checks.length + sessions.length + swabs.length;
  const forgotten = forgottenPoints(v);
  return (
    <Fold icon="uv" label={t('ui.surv.bedside.title')} note={total || undefined}>
      {total === 0 && <p class="muted">{t('ui.surv.bedside.empty')}</p>}
      {checks.length > 0 && <CleaningTrend view={v} />}
      {forgotten.length > 0 && (
        <>
          <h4>{t('ui.surv.bedside.forgotten')}</h4>
          <ul class="forgotten">
            {forgotten.map((f) => (
              <li key={f.point}>
                <span>
                  {t('ui.surv.bedside.forgottenLine', {
                    point: capitalize(t(`ui.bedside.points.${f.point}`)),
                    missed: f.missed,
                    of: f.of,
                  })}
                </span>
                <span class="forgotten-bar" aria-hidden="true">
                  <i style={{ width: `${(f.missed / f.of) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {seen.length > 0 && (
        <>
          <h4>{t('ui.surv.bedside.hands')}</h4>
          <ul class="hands-log">
            {seen
              .slice(-6)
              .reverse()
              .map((s) => (
                <li key={`${s.tick}-${s.staffId}`}>
                  <span>{t('ui.bedside.coach.person', { name: s.name, role: t(`ui.roles.${s.role}`) })}</span>
                  <strong>{`${handsDone(s)}/${s.contacts.length * 2}`}</strong>
                  <span class="pips" aria-hidden="true">
                    {s.contacts
                      .flatMap((c) => [c.before, c.after])
                      .map((ok, i) => (
                        <span key={i} class={ok ? 'hands-yes' : 'hands-no'}>
                          <Icon name={ok ? 'check' : 'close'} size={12} />
                        </span>
                      ))}
                  </span>
                </li>
              ))}
          </ul>
        </>
      )}
      {swabs.length > 0 && (
        <>
          <h4>{t('ui.surv.bedside.swabs')}</h4>
          <ul class="swab-list">
            {swabs
              .slice(-6)
              .reverse()
              .map((s) => (
                <SwabItem key={s.id} s={s} />
              ))}
          </ul>
          {swabs.some((s) => s.pathogens?.length === 0) && (
            <p class="muted small">{t('ui.bedside.swab.caveat')}</p>
          )}
        </>
      )}
      {total > 0 && (
        <More label={t('ui.info.howRead')}>
          <p class="chart-caveat">{t('ui.surv.bedside.caveat')}</p>
        </More>
      )}
    </Fold>
  );
}
