import { STATUS_GLYPHS, type StatusKind } from '../game/logic/statusGlyphs';

/**
 * Iconos propios en dos tonos, en una caja de 24 × 24. `soft` es la masa (color actual con menos
 * opacidad), `line` el trazo grueso redondeado y `fill` una forma maciza. Siempre decorativos: el
 * nombre accesible lo da el control.
 */
interface Glyph {
  soft?: string;
  line?: string;
  fill?: string;
}

const DISC = 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z';
const HEART = 'M12 20S4 15.2 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15.2 12 20 12 20z';
const DROP = 'M12 4s6 6.2 6 10.3a6 6 0 0 1-12 0C6 10.2 12 4 12 4z';
const SHIELD = 'M12 3.5l7 2.7v5.3c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6.2z';
const GOWN = 'M8 4.5L4 8l2.5 3L8 10v9.5h8V10l1.5 1L20 8l-4-3.5c-1 2.5-7 2.5-8 0z';

const GLYPHS = {
  walk: {
    soft: 'M9 7a3 3 0 1 1 6 0a3 3 0 1 1-6 0',
    line: 'M12 10.5v5M12 15.5l-3 5M12 15.5l3 5M8 12.5l4-2 4 2',
  },
  staffCam: {
    line: 'M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M9 10a3 3 0 1 1 6 0a3 3 0 1 1-6 0M7 18c0-5 10-5 10 0',
  },
  install: {
    soft: 'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z',
    line: 'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM12 7.5v7M9 12l3 3 3-3',
  },
  play: { fill: 'M8 5.2c0-1.2 1.3-1.9 2.3-1.3l9 6.1c.9.6.9 2 0 2.6l-9 6.1c-1 .6-2.3 0-2.3-1.3z' },
  pause: {
    fill: 'M6 6.2a2.2 2.2 0 0 1 4.4 0v11.6a2.2 2.2 0 0 1-4.4 0zM13.6 6.2a2.2 2.2 0 0 1 4.4 0v11.6a2.2 2.2 0 0 1-4.4 0z',
  },
  rewind: {
    fill: 'M17.5 6.4v11.2c0 1-1.1 1.6-1.9 1L8.6 13.2V18a1.3 1.3 0 0 1-2.6 0V6a1.3 1.3 0 0 1 2.6 0v4.8l7-5.4c.8-.6 1.9 0 1.9 1z',
  },
  forward: {
    fill: 'M6.5 6.4v11.2c0 1 1.1 1.6 1.9 1l7-5.4V18a1.3 1.3 0 0 0 2.6 0V6a1.3 1.3 0 0 0-2.6 0v4.8l-7-5.4c-.8-.6-1.9 0-1.9 1z',
  },
  close: { line: 'M7 7l10 10M17 7L7 17' },
  menu: { line: 'M5 7h14M5 12h14M5 17h14' },
  check: { line: 'M6 12.5l4 4 8-9' },
  zoomIn: { line: 'M12 6v12M6 12h12' },
  zoomOut: { line: 'M6 12h12' },
  center: {
    line: 'M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3M12 12v.01',
  },
  rotateLeft: { line: 'M5 12a7.5 7.5 0 1 0 2.6-5.7M8.5 2.8L7 6.8l4 1.2' },
  rotateRight: { line: 'M19 12a7.5 7.5 0 1 1-2.6-5.7M15.5 2.8L17 6.8l-4 1.2' },
  detective: {
    soft: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z',
    line: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20M7.8 12.6l2.2-4.2 3 3',
  },
  heat: { soft: 'M4 4h7v7H4zM13 13h7v7h-7z', line: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  budget: { soft: DISC, line: `${DISC}M15.2 8.7a4.2 4.2 0 1 0 0 6.6M7.6 11h5M7.6 13.4h5` },
  hours: { soft: DISC, line: `${DISC}M12 7.5V12l3 2` },
  beds: { soft: 'M3.5 12h17v5h-17z', line: 'M3.5 6v13M3.5 17h17M20.5 19v-5a3 3 0 0 0-3-3h-7v6M7 12.2v.01' },
  trust: {
    soft: 'M5 20V6l7-2.5L19 6v14z',
    line: 'M5 20V6l7-2.5L19 6v14M3 20h18M10 20v-4h4v4M9.5 9.5v.01M14.5 9.5v.01M9.5 12.7v.01M14.5 12.7v.01',
  },
  morale: { soft: HEART, line: HEART },
  reputation: {
    soft: 'M4 9.5v5h4l8 4.5v-14L8 9.5z',
    line: 'M4 9.5v5h4l8 4.5v-14L8 9.5zM8 14.5l1.2 5M19.5 10v4',
  },
  surveillance: {
    soft: 'M6 13h3v6H6zM15 9h3v10h-3z',
    line: 'M4 4v14a2 2 0 0 0 2 2h14M8.5 14.5l3.5-4 3 2.5 4.5-6',
  },
  actions: {
    soft: 'M5 5.5h14V20H5z',
    line: 'M9 5H6.5A1.5 1.5 0 0 0 5 6.5v12A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-12A1.5 1.5 0 0 0 17.5 5H15M9 3.5h6V7H9zM8.5 13.5l2.3 2.3 4.7-5',
  },
  alerts: {
    soft: 'M6 16.5V10a6 6 0 0 1 12 0v6.5z',
    line: 'M6 16.5V10a6 6 0 0 1 12 0v6.5l1.5 1h-15zM10 20.5h4',
  },
  ward: { soft: 'M4 5h16v14H4z', line: 'M4 5h16v14H4zM8 9.5h.01M11.5 9.5H16M8 14.5h.01M11.5 14.5H16' },
  screening: { soft: 'M9 10h6v8a3 3 0 0 1-6 0z', line: 'M9 4v14a3 3 0 0 0 6 0V4M7.5 4h9M9 10.5h6' },
  hygiene: { soft: DROP, line: `${DROP}M9.3 14.5a2.8 2.8 0 0 0 2.7 2.8` },
  hand: {
    soft: 'M8 11h11v4a6 6 0 0 1-6 6c-3 0-4.5-1.5-6-4z',
    line: 'M8 13.5V6.8a1.4 1.4 0 0 1 2.8 0V11M10.8 11V4.9a1.4 1.4 0 0 1 2.8 0V11M13.6 11V6.2a1.4 1.4 0 0 1 2.8 0V12M16.4 12V8.8a1.3 1.3 0 0 1 2.6 0v5.7a6.3 6.3 0 0 1-6.3 6.3c-2.7 0-4.3-1.1-5.6-3.1l-2.3-3.6a1.4 1.4 0 0 1 2.3-1.6L8 13.5',
  },
  organisation: {
    soft: 'M3.5 19.5a5.5 5.5 0 0 1 11 0z',
    line: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 19.5a5.5 5.5 0 0 1 11 0zM16 5a3.3 3.3 0 0 1 0 6.2M17.5 14.5a5.5 5.5 0 0 1 3 5',
  },
  environment: {
    soft: 'M6 12h7v8H6z',
    line: 'M6 12.5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2V20H6zM8 10.5V6h6l2 2M8 8h4M18.5 5v.01M20.5 8v.01M18.5 11v.01',
  },
  arcade: {
    soft: 'M4 5h16v10.5H4z',
    line: 'M4 5h16v10.5H4zM9 20h6M12 15.5V20M8 8.8v3M6.5 10.3h3M14.5 11.5v.01M17 9.2v.01',
  },
  antibiotics: {
    soft: 'M9 9l6 6-2.8 3A4.4 4.4 0 0 1 6 18a4.4 4.4 0 0 1 0-6.2z',
    line: 'M6 18a4.4 4.4 0 0 1 0-6.2L11.8 6A4.4 4.4 0 0 1 18 12.2L12.2 18A4.4 4.4 0 0 1 6 18zM9 9l6 6',
  },
  outbreak: {
    soft: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z',
    line: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20M9 9.2v.01M12.3 9.6v.01M10.2 12.6v.01',
  },
  contact: { soft: GOWN, line: `${GOWN}M12 12.5v7` },
  isolation: {
    soft: 'M6 20V4h12v16z',
    line: 'M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15M3.5 20h17M14.5 12.5v.01',
  },
  move: { line: 'M4 9h14l-3.5-3.5M20 15H6l3.5 3.5' },
  decolonize: { soft: SHIELD, line: `${SHIELD}M9 12l2.2 2.2L15.2 10` },
  clean: {
    soft: 'M7 13h10l1.5 7h-13z',
    line: 'M12 3.5V10M7 13a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3l1.5 7h-13zM10 20v-3M14 20v-3',
  },
  drain: {
    soft: 'M4 11h16a7 7 0 0 1-7 6h-2a7 7 0 0 1-7-6z',
    line: 'M4 11h16a7 7 0 0 1-7 6h-2a7 7 0 0 1-7-6zM12 17v3.5M8 11V6.5a2.5 2.5 0 0 1 5 0',
  },
  uv: {
    soft: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    line: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1 1M17.4 17.4l1 1M18.4 5.6l-1 1M6.6 17.4l-1 1',
  },
  calendar: { soft: 'M4.5 9.5h15V20h-15z', line: 'M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5V7M15.5 3.5V7' },
  severity: { line: 'M3 12.5h4l2.5-6 4 11 2.5-5H21' },
  device: { soft: 'M8 4h8v8H8z', line: 'M8 4h8v7a4 4 0 0 1-8 0zM12 15v2.5a2.5 2.5 0 0 0 5 0V17M8 7.5h4' },
  transfer: {
    soft: 'M3 7h11v9H3z',
    line: 'M3 7h11v9H3zM14 10h3.5l3.5 3v3h-7M7 18.5v.01M17 18.5v.01M8.5 9.5v4M6.5 11.5h4',
  },
  surgical: { line: 'M4 20L15 9M15 9l2.5-4.5c1.5 2 2 5-.5 7.5L13 13' },
  // Autoclave: el tambor de la central de esterilización, con su puerta redonda y el manómetro.
  autoclave: {
    soft: 'M4.5 7.5h15V20h-15z',
    line: 'M4.5 7.5h15V20h-15zM4.5 7.5V5h15v2.5M9 13.7a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0M12.2 13.7l1.8-1.6M6.8 17.8v.01',
  },
  // Aire del edificio: una reja de climatización con el flujo saliendo.
  air: {
    soft: 'M4.5 5h15v7h-15z',
    line: 'M4.5 5h15v7h-15zM7 7.5h10M7 9.8h10M8.5 15c0 2 1.5 2 1.5 4M13 14.6c1.6 1.2.6 2.6 2.3 3.4',
  },
  // Urgencias: la camilla con sus ruedas, esperando en el pasillo.
  stretcher: {
    soft: 'M4 10.5h16v3H4z',
    line: 'M4 10.5h16v3H4zM7 13.5v3M17 13.5v3M7 18a1.5 1.5 0 1 0 .01 0M17 18a1.5 1.5 0 1 0 .01 0M6 10.5V8h4',
  },
  // Radiología: el anillo del TC y la mesa que entra en él.
  scanner: {
    soft: 'M12 4a7 7 0 1 0 .01 0',
    line: 'M12 4.5a7 7 0 1 0 .01 0M12 8.5a3 3 0 1 0 .01 0M3 18.5h18M8 16.5h8',
  },
  // Bayeta y cubo de la limpieza exprés.
  mop: {
    soft: 'M8 13h8l-1 7H9z',
    line: 'M8 13h8l-1 7H9zM12 13V4M9.5 7.5 12 4l2.5 3.5M6.5 13h11',
  },
  // Los contenedores de residuos: tapa y pedal.
  waste: {
    soft: 'M6 8.5h12L17 20H7z',
    line: 'M6 8.5h12L17 20H7zM4.5 8.5h15M9.5 8.5V6h5v2.5M10 12v4.5M14 12v4.5',
  },
  language: {
    soft: DISC,
    line: `${DISC}M3.7 12h16.6M12 3.5c-5 5-5 12 0 17M12 3.5c5 5 5 12 0 17`,
  },
  exit: {
    soft: 'M5 4h8v16H5z',
    line: 'M13 8V5a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-3M10 12h10M17 8.5l3.5 3.5-3.5 3.5',
  },
  download: { soft: 'M5 15h14v5H5z', line: 'M12 4v10M8 10.5l4 4 4-4M5 16v4h14v-4' },
  share: { line: 'M12 15V4M8 7.5L12 3.5l4 4M7.5 11H5.500v9h13v-9h-2' },
  repeat: { line: 'M19 8.5A8 8 0 1 0 20 13M19.5 4v5h-5' },
  wait: {
    soft: 'M7 20c0-6 10-6 10 0z',
    line: 'M7 4h10M7 20h10M8 4c0 5 2 6 4 8 2-2 4-3 4-8M8 20c0-5 2-6 4-8 2 2 4 3 4 8',
  },
  info: { soft: DISC, line: `${DISC}M12 11.5V16M12 8v.01` },
  warning: { soft: 'M12 4.5l8.5 15h-17z', line: 'M12 4.5l8.5 15h-17zM12 10v4M12 16.8v.01' },
  up: { line: 'M7 14.5l5-5 5 5' },
  next: { line: 'M9.5 7l5 5-5 5' },
  lock: { soft: 'M6 11h12v9H6z', line: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2' },
  star: {
    soft: 'M12 4l2.5 5 5.500.8-4 3.900 1 5.500L12 16.600 7 19.200l1-5.500-4-3.900L9.500 9z',
    line: 'M12 4l2.5 5 5.500.8-4 3.900 1 5.500L12 16.600 7 19.200l1-5.500-4-3.900L9.500 9z',
  },
  goal: { soft: 'M6 5h11l-2.500 4L17 13H6z', line: 'M6 21V4M6 5h11l-2.500 4L17 13H6' },
  down: { line: 'M7 9.5l5 5 5-5' },
  exterior: {
    soft: 'M11 5h9v15h-9z',
    line: 'M11 20V5.5a.9.9 0 0 1 .9-.9h7.2a.9.9 0 0 1 .9.9V20M3 20h18M14.2 8.5h2.6M14.2 12h2.6M15.5 20v-3.5M6.5 20v-5M6.5 15a3 3 0 1 1 0-6 3 3 0 0 1 0 6z',
  },
  settings: {
    line: 'M4 8h9M17.5 8H20M4 16h2.5M11 16h9M15.2 5.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6zM8.8 13.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z',
  },
  press: {
    soft: 'M4 10v4h3l8 4V6l-8 4z',
    line: 'M4 10v4h3l8 4V6l-8 4zM18.5 9.5a4 4 0 0 1 0 5M8 14.5l1 4.5',
  },
  lift: {
    soft: 'M5.5 3.5h13v17h-13z',
    line: 'M5.5 3.5h13v17h-13zM12 3.5v17M8 9.5l1.5-1.5 1.5 1.5M13 14.5l1.5 1.5 1.5-1.5',
  },
} as const satisfies Record<string, Glyph>;

export type IconName = keyof typeof GLYPHS;

/** Trazo de un icono en su caja de 24 × 24, para dibujarlo en un canvas. */
export const iconLine = (name: IconName): string => (GLYPHS[name] as Glyph).line ?? '';

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const g: Glyph = GLYPHS[name];
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {g.soft && <path d={g.soft} fill="currentColor" opacity="0.25" />}
      {g.fill && <path d={g.fill} fill="currentColor" />}
      {g.line && (
        <path
          d={g.line}
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      )}
    </svg>
  );
}

/** Chapa de estado: la misma forma, color y símbolo que flota sobre la cama en la planta. */
export function StatusBadge({ kind, size = 24 }: { kind: StatusKind; size?: number }) {
  const g = STATUS_GLYPHS[kind];
  return (
    <svg
      class="status-badge"
      width={size}
      height={size}
      viewBox="0 0 34 34"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="17" cy="18.5" r="15" fill="#98afb5" />
      <circle cx="17" cy="16" r="15" fill="#ffffff" />
      <circle cx="17" cy="16" r="12.6" fill={g.color} />
      <path
        d={g.d}
        transform="translate(5 4)"
        fill="none"
        stroke={g.ink ?? '#ffffff'}
        stroke-width={g.width}
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export const STAR = 'M16 3.5l3.9 8 8.8 1.2-6.4 6.1 1.6 8.7-7.9-4.2-7.9 4.2 1.6-8.7-6.4-6.1 8.8-1.2z';

/** Estrellas del resultado: con relieve si se han ganado, hundidas si no. */
export function Stars({ count, label, size = 48 }: { count: number; label: string; size?: number }) {
  return (
    <span class="stars" role="img" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <svg
          key={i}
          class={i < count ? 'star star-on' : 'star'}
          width={size}
          height={size}
          viewBox="0 0 32 33"
          aria-hidden="true"
        >
          <path class="star-edge" d={STAR} transform="translate(0 2.5)" />
          <path class="star-face" d={STAR} />
        </svg>
      ))}
    </span>
  );
}

export const LETTERS = [
  'M4 5h11l12 18V5h10v33H26L14 20v18H4z',
  'M58 5c10 0 17.5 7 17.5 16.5S68 38 58 38s-17.5-7-17.5-16.5S48 5 58 5zm0 8.5c-4.5 0-7.5 3.3-7.5 8s3 8 7.5 8s7.5-3.3 7.5-8s-3-8-7.5-8z',
  'M103 7.500C99.5 5.8 95.8 5 91.5 5C83.800 5 79 9 79 15c0 6.500 4.500 8.500 10.500 10c4 1 5 1.700 5 3.200s-1.600 2.300-4.200 2.300c-3.700 0-7.300-1.200-10.300-3.300v9c3 1.200 7 1.800 11.5 1.800c8 0 12.800-4 12.800-10.300c0-6-3.600-8.500-10.600-10.200c-4-1-5-1.600-5-3c0-1.5 1.5-2.300 3.800-2.300c3.200 0 6.800 1 10.500 3z',
] as const;
export const DISH =
  'M126 5c10 0 17.5 7 17.5 16.5S136 38 126 38s-17.5-7-17.5-16.5S116 5 126 5zm0 8.5c-4.5 0-7.5 3.3-7.5 8s3 8 7.5 8s7.5-3.3 7.5-8s-3-8-7.5-8z';

/** Logotipo: letras en bloque con canto; la última O es una placa de cultivo con sus colonias. */
export function Logo() {
  const layer = ({ raised }: { raised: boolean }) => (
    <g
      class={raised ? 'logo-face' : 'logo-edge'}
      transform={raised ? undefined : 'translate(0 5)'}
      fill-rule="evenodd"
    >
      {LETTERS.map((d) => (
        <path key={d} d={d} />
      ))}
      <path class="logo-dish" d={DISH} />
    </g>
  );
  return (
    <svg class="logo" viewBox="0 0 147 45" aria-hidden="true" focusable="false">
      {layer({ raised: false })}
      {layer({ raised: true })}
      <circle class="logo-germ" cx="123" cy="19.5" r="3.2" />
      <circle class="logo-germ" cx="129.5" cy="23" r="2.2" />
      <circle class="logo-germ" cx="123.8" cy="26" r="1.8" />
    </svg>
  );
}
