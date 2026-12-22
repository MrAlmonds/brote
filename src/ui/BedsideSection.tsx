import type { BedView, HandsSession, PatientView, SimView, StaffView, SwabView } from '../engine';
import { locale, t } from '../app/i18n';
import { viewedScenario, walkMode } from '../app/store';
import { useTool } from '../app/tools';
import { toggleLamp } from '../app/walk';
import { handsDone } from './feedLine';
import { formatCost, listOf } from './format';
import { Icon } from './Icon';
import { LineArt } from './LineArt';
import { Order } from './Order';
import { UvScene } from './UvScene';

/** Horas que el dibujo de una comprobación se queda en la ficha: después basta con la línea. */
const CHECK_SHOWN = 24;
const hoursSince = (now: number, tick: number): number => Math.max(0, now - tick);
const dayOf = (tick: number): number => Math.floor(tick / 24) + 1;

/** ¿Hay algo de la linterna que enseñar ahora mismo? Una limpieza por mirar o una recién mirada. */
export function lampNow(bed: BedView, v: SimView): boolean {
  if (bed.terminal?.checkable) return true;
  const check = v.bedside.checks.findLast((c) => c.bedId === bed.id);
  return !!check && v.tick - check.tick < CHECK_SHOWN && check.tick >= (bed.terminal?.tick ?? 0);
}

/** Linterna UV: se ofrece durante el día siguiente a una limpieza terminal y después queda lo que se vio. */
export function LampCheck({ bed, view: v }: { bed: BedView; view: SimView }) {
  const last = bed.terminal;
  const cost = formatCost(t, locale.value, viewedScenario().bedside.costs.checkCleaning);
  const check = v.bedside.checks.findLast((c) => c.bedId === bed.id);
  if (!last?.checkable && !check) return <p class="muted small">{t('ui.bedside.lamp.none')}</p>;
  if (!last?.checkable && check) {
    const { of, missed } = check;
    const fresh = v.tick - check.tick < CHECK_SHOWN;
    return (
      <div class="uv-result">
        {fresh && <UvScene missed={missed} />}
        <strong>{t('ui.bedside.lamp.score', { clean: of - missed.length, of })}</strong>
        {missed.length > 0 ? (
          <>
            <p>
              {t('ui.bedside.lamp.missed', {
                list: listOf(
                  locale.value,
                  missed.map((p) => t(`ui.bedside.points.${p}`)),
                ),
              })}
            </p>
            {fresh && <p class="muted small">{t('ui.bedside.lamp.fixed')}</p>}
          </>
        ) : (
          <p>{t('ui.bedside.lamp.perfect')}</p>
        )}
        <p class="muted small">{t('ui.bedside.lamp.checked', { day: dayOf(check.tick) })}</p>
      </div>
    );
  }
  const hours = hoursSince(v.tick, last!.tick);
  return (
    <div class="tool-offer">
      <p>
        <Icon name="uv" size={20} />
        {hours === 0 ? t('ui.bedside.lamp.readyNow') : t('ui.bedside.lamp.ready', { count: hours })}
      </p>
      <ul class="orders">
        <Order
          action={{ type: 'checkCleaning', bedId: bed.id }}
          icon="uv"
          label={t('ui.bedside.lamp.use')}
          hint={t('ui.bedside.lamp.hint')}
          cost={cost}
          // A pie, la linterna se usa de verdad: se cierra la ficha y se busca.
          send={walkMode.value ? () => toggleLamp(bed.id) : useTool}
        />
      </ul>
    </div>
  );
}

const SITES = ['bed', 'sink'] as const;
/** De los cinco momentos, los dos que se cuentan en cada contacto. */
const MOMENTS = ['before', 'after'] as const;

/** Qué dice un hisopo: en el laboratorio, no crece nada o qué crece. */
export function swabLine(s: SwabView): string {
  const result =
    s.pathogens === null
      ? t('ui.bedside.swab.pending')
      : s.pathogens.length === 0
        ? t('ui.bedside.swab.negative')
        : t('ui.bedside.swab.positive', {
            pathogen: listOf(
              locale.value,
              s.pathogens.map((p) => t(`ui.bedside.pathogen.${p}`)),
            ),
          });
  return t('ui.bedside.swab.line', {
    place: t(`ui.bedside.swab.place.${s.site}`, { bed: s.bedId }),
    result,
  });
}

export function SwabItem({ s }: { s: SwabView }) {
  const icon = s.pathogens === null ? 'wait' : s.pathogens.length > 0 ? 'outbreak' : 'check';
  return (
    <li class={s.pathogens?.length ? 'swab-found' : undefined}>
      <Icon name={icon} size={18} />
      <span>{swabLine(s)}</span>
    </li>
  );
}

/** Hisopos de la cama y del desagüe de su habitación, con los últimos resultados. */
export function SwabOrders({ bed, view: v }: { bed: BedView; view: SimView }) {
  const cost = formatCost(t, locale.value, viewedScenario().bedside.costs.swab);
  const here = v.bedside.swabs
    .filter((s) => (s.site === 'sink' ? s.roomId === bed.roomId : s.bedId === bed.id))
    .slice(-3)
    .reverse();
  const waiting = (site: 'bed' | 'sink') => here.some((s) => s.site === site && s.pathogens === null);
  return (
    <>
      <h4>{t('ui.bedside.swab.title')}</h4>
      <p class="muted small">{t('ui.bedside.swab.hint')}</p>
      <ul class="orders orders-room">
        {SITES.map(
          (site) =>
            !waiting(site) && (
              <Order
                key={site}
                action={{ type: 'swab', bedId: bed.id, site }}
                icon={site === 'bed' ? 'screening' : 'drain'}
                label={t(`ui.bedside.swab.${site}`)}
                cost={cost}
              />
            ),
        )}
      </ul>
      {here.length > 0 && (
        <ul class="swab-list">
          {here.map((s) => (
            <SwabItem key={s.id} s={s} />
          ))}
        </ul>
      )}
    </>
  );
}

/** Lo que se vio al acompañar a alguien, contacto a contacto. */
export function HandsCard({ session: s }: { session: HandsSession }) {
  const of = s.contacts.length * 2;
  if (of === 0)
    return (
      <div class="hands-card">
        <p>{t('ui.bedside.coach.nobody', { name: s.name })}</p>
      </div>
    );
  const done = handsDone(s);
  const tone = done === of ? 'perfect' : done * 2 >= of ? 'good' : 'poor';
  return (
    <div class={`hands-card hands-${tone}`}>
      <strong>{t('ui.bedside.coach.score', { name: s.name, done, of })}</strong>
      <ul class="hands-contacts">
        {s.contacts.map((c, i) => (
          <li key={i}>
            <span class="hands-bed">{t('ui.bedside.coach.contact', { bed: c.bedId })}</span>
            {MOMENTS.map((when) => (
              <span key={when} class={c[when] ? 'hands-yes' : 'hands-no'}>
                <Icon name={c[when] ? 'check' : 'close'} size={16} />
                {t(`ui.bedside.coach.${when}`)}
                <span class="sr-only">{`: ${t(`ui.bedside.coach.${c[when] ? 'yes' : 'no'}`)}`}</span>
              </span>
            ))}
          </li>
        ))}
      </ul>
      <p>{t(`ui.bedside.coach.${tone}`)}</p>
    </div>
  );
}

/** Acompañar a la enfermera de la cama: se ofrece, se está haciendo o ya se hizo en este turno. */
export function CoachNurse({ nurse, view: v }: { nurse: StaffView; view: SimView }) {
  const def = viewedScenario().bedside;
  const w = v.bedside.watching;
  if (w)
    return (
      <p class="note coach-now" role="status">
        <Icon name="hygiene" size={18} />
        <span>
          {t('ui.bedside.coach.watching', { name: w.name, seen: w.seen, total: def.coaching.contacts })}
        </span>
      </p>
    );
  const last = v.bedside.sessions.findLast((s) => s.staffId === nurse.id && v.tick - s.tick < 24);
  if (last) return <HandsCard session={last} />;
  return (
    <ul class="orders">
      <Order
        action={{ type: 'coachStaff', staffId: nurse.id }}
        icon="hygiene"
        label={t('ui.bedside.coach.use', { name: nurse.name })}
        hint={t('ui.bedside.coach.hint')}
        cost={formatCost(t, locale.value, def.costs.coachStaff)}
        send={useTool}
      />
    </ul>
  );
}

/** Horas que tienen que pasar para que mirar otra vez la misma vía diga algo nuevo. */
const LOOK_AGAIN = 12;

/** La vía, de cerca: qué se ve en el brazo y qué hacer con eso. */
export function LineCheck({ patient: p, view: v }: { patient: PatientView; view: SimView }) {
  const seen = p.lines?.inspected;
  const hours = seen ? hoursSince(v.tick, seen.tick) : null;
  return (
    <>
      {seen && hours !== null && (
        <figure class={`line-check grade-${seen.grade}`}>
          <LineArt grade={seen.grade} patientId={p.id} />
          <figcaption>
            <strong>{t(`ui.bedside.line.grade.${seen.grade}`)}</strong>
            <span>{t(`ui.bedside.line.advice.${seen.grade}`)}</span>
            <span class="muted small">
              {hours === 0 ? t('ui.bedside.line.now') : t('ui.bedside.line.when', { count: hours })}
            </span>
          </figcaption>
        </figure>
      )}
      {(hours === null || hours >= LOOK_AGAIN) && (
        <ul class="orders">
          <Order
            action={{ type: 'inspectLine', patientId: p.id }}
            icon="surveillance"
            label={t('ui.bedside.line.use')}
            hint={t('ui.bedside.line.hint')}
            cost={formatCost(t, locale.value, viewedScenario().bedside.costs.inspectLine)}
            send={useTool}
          />
        </ul>
      )}
    </>
  );
}
