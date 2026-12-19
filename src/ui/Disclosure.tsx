import type { ComponentChildren } from 'preact';

/** Texto de ayuda que el jugador despliega cuando lo quiere: el título siempre a la vista, el resto no. */
export function More({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <details class="more">
      <summary>{label}</summary>
      <div class="more-body">{children}</div>
    </details>
  );
}
