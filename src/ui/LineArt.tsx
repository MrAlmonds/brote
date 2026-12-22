import { useId } from 'preact/hooks';
import type { PatientId } from '../engine';

/** Tono de piel de cada paciente: siempre el mismo para el mismo paciente. */
const tone = (id: PatientId): number => (Number(id.replace(/\D/g, '')) * 7) % 4;

/** Antebrazo y dorso de la mano, con el pulgar hacia arriba; la mano sale del dibujo por la derecha. */
const ARM =
  'M-4 21C52 11 112 20 168 33C194 39 210 42 224 41C242 40 256 34 270 25C282 17 296 10 308 11C317 13 317 22 309 26C299 31 291 38 288 47C300 44 312 44 326 46V106C300 107 270 101 238 94C202 94 152 109 102 115C62 119 30 117-4 113Z';

/**
 * El antebrazo con la vía, de cerca: enrojecimiento (grado 1), hinchazón y dolor (grado 2) y cordón venoso que se
 * palpa (grado 3). Dibujo de apoyo: el grado va siempre también en texto.
 */
export function LineArt({ grade, patientId }: { grade: 0 | 1 | 2 | 3; patientId: PatientId }) {
  const id = useId();
  const ref = (name: string) => `url(#${id}-${name})`;
  return (
    <svg
      class={`line-art skin-${tone(patientId)}`}
      viewBox="0 0 320 132"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.1" class="arm-light" />
          <stop offset="0.9" class="arm-shade" />
        </linearGradient>
        <radialGradient id={`${id}-red`}>
          <stop offset="0" class="arm-red" stop-opacity="0.9" />
          <stop offset="0.55" class="arm-red" stop-opacity="0.5" />
          <stop offset="1" class="arm-red" stop-opacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-bump`} cx="50%" cy="34%" r="58%">
          <stop offset="0" class="arm-shine" stop-opacity="0.5" />
          <stop offset="1" class="arm-shine" stop-opacity="0" />
        </radialGradient>
        <clipPath id={`${id}-arm`}>
          <path d={ARM} />
        </clipPath>
      </defs>
      <g clip-path={ref('arm')}>
        <rect width="320" height="132" fill={ref('skin')} />
        <path class="arm-dark" d="M-4 113C62 122 152 109 202 98C260 88 300 107 326 106V140H-4Z" />
        {/* Venas a la vista, pliegues de la muñeca y tendones del dorso */}
        <path class="arm-vein" d="M-4 60C40 52 84 66 140 64S214 58 254 66M24 88C70 80 104 94 152 84" />
        <path class="arm-fold" d="M222 47C219 60 219 76 224 90M229 46C226 60 226 76 231 91" />
        <path class="arm-fold" d="M262 60L306 57M262 72L312 73M262 84L306 89" />
        {grade >= 1 && (
          <ellipse cx="138" cy="64" rx={24 + 17 * grade} ry={19 + 9 * grade} fill={ref('red')} />
        )}
        {grade >= 3 && (
          <>
            <path class="arm-halo" d="M136 64C96 67 58 53 6 58" />
            <path class="arm-cord" d="M136 64C96 67 58 53 6 58" />
            <path class="arm-gleam" d="M126 61C94 64 58 50 14 55" />
          </>
        )}
        {grade >= 2 && (
          <>
            <ellipse cx="140" cy="62" rx="46" ry="30" fill={ref('bump')} />
            <path class="arm-fold arm-swell" d="M98 44C112 30 164 29 184 46M100 86C116 98 160 98 182 84" />
          </>
        )}
      </g>
      <path class="arm-edge" d={ARM} />
      {/* Alargadera con su pinza, catéter con aletas y apósito transparente con la etiqueta de la fecha */}
      <path class="arm-tube" d="M186 64C214 64 226 82 252 92S296 100 324 114" />
      <path class="arm-tube arm-lumen" d="M186 64C214 64 226 82 252 92S296 100 324 114" />
      <rect class="arm-clamp" x="246" y="83" width="17" height="14" rx="3.5" transform="rotate(20 254 90)" />
      <path class="arm-needle" d="M126 64H152" />
      <rect class="arm-hub" x="155" y="50" width="11" height="28" rx="5.5" />
      <path class="arm-hub" d="M148 61.5L170 59.5V68.5L148 66.5Z" />
      <rect class="arm-hub" x="169" y="58" width="17" height="12" rx="3" />
      <rect class="arm-dressing" x="114" y="42" width="66" height="44" rx="10" />
      <path class="arm-gloss" d="M122 50H146M122 56H134" />
      <rect class="arm-label" x="146" y="78" width="31" height="12" rx="2.5" />
      <path class="arm-ink" d="M151 82.5H171M151 86H163" />
    </svg>
  );
}
