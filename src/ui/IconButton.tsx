import { Icon, type IconName } from './Icon';

interface Props {
  icon: IconName;
  /** Nombre accesible y texto de ayuda al pasar el ratón. */
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'ghost';
  pressed?: boolean;
  disabled?: boolean;
}

/** Botón cuadrado con icono: siempre con nombre accesible y 44 px de lado como mínimo. */
export function IconButton({ icon, label, onClick, variant, pressed, disabled }: Props) {
  return (
    <button
      type="button"
      class={`btn btn-icon${variant ? ` btn-${variant}` : ''}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}
