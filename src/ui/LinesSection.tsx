import type { Action, ImagingTest, PatientView, TherapyRegimen } from '../engine';
import { locale, t } from '../app/i18n';
import { dispatch, isPending, viewedScenario } from '../app/store';
import { More } from './Disclosure';
import { formatCost } from './format';
import { Icon, type IconName } from './Icon';

const REGIMENS: readonly TherapyRegimen[] = ['betalactam', 'glycopeptide', 'broad'];
const TESTS: readonly ImagingTest[] = ['tte', 'tee', 'imaging'];

function Order({
  action,
  icon,
  label,
  hint,
  cost,
  active = false,
}: {
  action: Action;
  icon: IconName;
  label: string;
  hint?: string;
  cost: string;
  active?: boolean;
}) {
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(action));
  return (
    <li>
      <button
        type="button"
        class={`order${active ? ' order-active' : ''}`}
        disabled={pending}
        aria-busy={pending}
        onClick={() => dispatch(action)}
      >
        <span class="order-icon">
          <Icon name={pending ? 'wait' : icon} />
        </span>
        <span class="order-text">
          <span class="order-label">{label}</span>
          {hint && <span class="order-hint">{hint}</span>}
          <span class="order-cost">{pending ? t('ui.actions.queued') : cost}</span>
        </span>
      </button>
    </li>
  );
}

function Fact({ icon, tone, children }: { icon: IconName; tone?: 'bad' | 'warn'; children: string }) {
  return (
    <li class={tone ? `fact-${tone}` : undefined}>
      <Icon name={icon} size={20} />
      <span>{children}</span>
    </li>
  );
}

/** Vías, fiebre, hemocultivos, tratamiento y pruebas: solo lo que se ve en planta y lo que informa el laboratorio. */
export function LinesSection({ patient: p }: { patient: PatientView }) {
  const l = p.lines;
  const def = viewedScenario().lines;
  if (!l || !def) return null;
  const loc = locale.value;
  const c = def.costs;
  const cost = (x: { euros: number; hours: number }) => formatCost(t, loc, x);
  const confirmed = l.bloodstream === 'confirmed';
  return (
    <section class="lines" aria-labelledby={`lines-${p.id}`}>
      <h3 id={`lines-${p.id}`}>{t('ui.lines.title')}</h3>
      {l.localSigns && l.pvc && (
        <div class="note note-yellow" role="alert">
          <Icon name="warning" size={20} />
          <p>{t('ui.lines.signs')}</p>
        </div>
      )}
      <ul class="facts">
        <Fact icon="device">{l.pvc ? t('ui.lines.pvc', { days: l.pvcDays }) : t('ui.lines.noPvc')}</Fact>
        {l.pvc && !l.localSigns && <Fact icon="check">{t('ui.lines.noSigns')}</Fact>}
        {l.febrile && (
          <Fact icon="warning" tone="warn">
            {t('ui.lines.fever')}
          </Fact>
        )}
        {l.bloodstream !== 'none' && (
          <Fact icon="screening" tone={confirmed ? 'bad' : undefined}>
            {t(`ui.lines.bloodstream.${l.bloodstream}`)}
          </Fact>
        )}
        {confirmed && <Fact icon="antibiotics">{t(`ui.lines.organism.${l.organism}`)}</Fact>}
        {l.endocarditis && (
          <Fact icon="severity" tone="bad">
            {t('ui.lines.endocarditis')}
          </Fact>
        )}
        {l.metastatic && (
          <Fact icon="severity" tone="bad">
            {t('ui.lines.metastatic')}
          </Fact>
        )}
        {(l.pendingCultures > 0 || l.pendingImaging > 0) && (
          <Fact icon="wait">
            {t('ui.lines.pendingTests', { count: l.pendingCultures + l.pendingImaging })}
          </Fact>
        )}
        <Fact icon="antibiotics">
          {l.therapy
            ? t('ui.lines.therapy', {
                regimen: t(`ui.lines.regimen.${l.therapy.regimen}`),
                done: l.therapy.daysDone,
                planned: l.therapy.plannedDays,
              })
            : t('ui.lines.noTherapy')}
        </Fact>
      </ul>
      <More label={t('ui.info.why')}>{t('ui.lines.why')}</More>

      <h4>{t('ui.lines.sections.line')}</h4>
      <ul class="orders orders-patient">
        {l.pvc && (
          <Order
            action={{ type: 'removeLine', patientId: p.id, line: 'pvc' }}
            icon="device"
            label={t('ui.lines.removePvc')}
            cost={cost(c.removeLine)}
          />
        )}
        {p.devices.cvc && (
          <Order
            action={{ type: 'removeLine', patientId: p.id, line: 'cvc' }}
            icon="device"
            label={t('ui.lines.removeCvc')}
            cost={cost(c.removeLine)}
          />
        )}
        <Order
          action={{ type: 'bloodCultures', patientId: p.id }}
          icon="screening"
          label={t('ui.lines.cultures')}
          hint={t('ui.lines.cultureHint')}
          cost={cost(c.bloodCultures)}
        />
      </ul>

      <h4>{t('ui.lines.sections.therapy')}</h4>
      <ul class="orders orders-patient">
        {REGIMENS.map((r) => (
          <Order
            key={r}
            action={{ type: 'startTherapy', patientId: p.id, regimen: r }}
            icon="antibiotics"
            label={t(`ui.lines.regimen.${r}`)}
            hint={t(`ui.lines.regimenHint.${r}`)}
            cost={cost(c.startTherapy)}
            active={l.therapy?.regimen === r}
          />
        ))}
      </ul>

      <h4>{t('ui.lines.sections.tests')}</h4>
      <ul class="orders orders-patient">
        {TESTS.map((x) => (
          <Order
            key={x}
            action={{ type: 'orderImaging', patientId: p.id, test: x }}
            icon="surveillance"
            label={t(`ui.lines.tests.${x}`)}
            hint={t(`ui.lines.testHint.${x}`)}
            cost={cost(c.imaging[x])}
          />
        ))}
      </ul>
    </section>
  );
}
