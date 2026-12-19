import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from './Icon';

/** Texto de ayuda que el jugador despliega cuando lo quiere: el título siempre a la vista, el resto no. */
export function More({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <details class="more">
      <summary>{label}</summary>
      <div class="more-body">{children}</div>
    </details>
  );
}

interface FoldProps {
  label: string;
  icon?: IconName;
  /** Dato corto a la derecha: lo esencial de la sección sin tener que abrirla. */
  note?: string | number;
  open?: boolean;
  children: ComponentChildren;
}

/** Sección plegada: una fila con título, dato y flecha que abre el resto. */
export function Fold({ label, icon, note, open = false, children }: FoldProps) {
  return (
    <details class="fold" open={open}>
      <summary>
        {icon && <Icon name={icon} size={20} />}
        <span class="fold-title">{label}</span>
        {note !== undefined && <span class="fold-note">{note}</span>}
        <span class="fold-arrow">
          <Icon name="down" size={18} />
        </span>
      </summary>
      <div class="fold-body">{children}</div>
    </details>
  );
}
