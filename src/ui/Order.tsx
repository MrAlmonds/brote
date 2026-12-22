import type { Action } from '../engine';
import { t } from '../app/i18n';
import { dispatch, isPending } from '../app/store';
import { Icon, type IconName } from './Icon';

interface OrderProps {
  action: Action;
  icon: IconName;
  label: string;
  cost: string;
  hint?: string;
  /** Medida que ya está puesta: el botón la retira. */
  active?: boolean;
  /** Cómo se envía (por defecto, en cola para la próxima hora). */
  send?: (action: Action) => void;
}

/** Orden sobre el paciente o su habitación: un botón grande con icono, efecto y coste. */
export function Order({ action, icon, label, cost, hint, active = false, send = dispatch }: OrderProps) {
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(action));
  return (
    <li>
      <button
        type="button"
        class={`order${active ? ' order-active' : ''}`}
        disabled={pending}
        aria-busy={pending}
        onClick={() => send(action)}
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
