import type { Action } from '../../engine';
import { t } from '../../app/i18n';
import { dispatch, isPending } from '../../app/store';

/** Botón que da una orden; mientras está en cola, lo dice. */
export function Run({
  action,
  label,
  name,
  disabled = false,
}: {
  action: Action;
  label: string;
  /** Qué se hace, para lectores de pantalla (la etiqueta visible es solo el verbo). */
  name: string;
  disabled?: boolean;
}) {
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(action));
  return (
    <button
      type="button"
      class="btn btn-sm"
      disabled={disabled || pending}
      aria-busy={pending}
      aria-label={`${label}: ${name}`}
      onClick={() => dispatch(action)}
    >
      {pending ? t('ui.actions.queued') : label}
    </button>
  );
}
