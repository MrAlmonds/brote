import { Icon, type IconName } from './Icon';

interface Props {
  icon: IconName;
  /** Nombre accesible y texto de ayuda al pasar el ratón. */
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'ghost';
  pressed?: boolean;
  disabled?: boolean;
  class?: string;
  /** Nombre corto visible bajo el icono. */
  caption?: string;
}

/** Botón cuadrado con icono: siempre con nombre accesible y 44 px de lado como mínimo. */
export function IconButton({
  icon,
  label,
  onClick,
  variant,
  pressed,
  disabled,
  class: extra,
  caption,
}: Props) {
  return (
    <button
      type="button"
      class={`btn btn-icon${variant ? ` btn-${variant}` : ''}${extra ? ` ${extra}` : ''}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
      {caption && <span class="btn-caption">{caption}</span>}
    </button>
  );
}
