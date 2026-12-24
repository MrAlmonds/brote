import type { PcGame } from '../app/arcade';

const EYES = 'M-4 0a1.6 2.3 0 1 0 .01 0M4 0a1.6 2.3 0 1 0 .01 0';

const AROUND = [
  [13, 16, '#f5b941'],
  [84, 20, '#a884f0'],
  [15, 58, '#3fcf9b'],
  [83, 58, '#ef6a86'],
] as const;

/** La carátula de cada juego del ordenador, dibujada con sus propios personajes. */
export function GameCover({ id }: { id: PcGame }) {
  return (
    <svg class="game-cover" viewBox="0 0 96 72" aria-hidden="true">
      {id === 'zone' ? (
        <>
          <rect width="96" height="72" fill="#1b4452" />
          <circle cx="48" cy="38" r="26" fill="#ffcf9a" opacity=".3" />
          <circle cx="48" cy="38" r="26" fill="none" stroke="#ffb272" stroke-width="3" />
          <circle cx="48" cy="38" r="10" fill="#f7f5fd" />
          <path d="M43 38h10M48 33v10" stroke="#ff7f48" stroke-width="3.4" />
          {AROUND.map(([x, y, fill]) => (
            <g key={fill} transform={`translate(${x} ${y})`}>
              <circle r="9.5" fill={fill} />
              <path d={EYES} fill="#231b33" />
            </g>
          ))}
        </>
      ) : id === 'gram' ? (
        <>
          <rect width="96" height="72" fill="#d5655f" />
          <path d="M10 0q6 18 0 36t0 36h76q-6-18 0-36t0-36z" fill="#7a1f30" />
          <g transform="translate(30 20)">
            <circle cx="-6" cy="-4" r="7" fill="#9a72ee" />
            <circle cx="6" cy="-4" r="7" fill="#9a72ee" />
            <circle cy="6" r="7.5" fill="#9a72ee" />
            <path d={EYES} fill="#231b33" />
          </g>
          <g transform="translate(64 18)">
            <rect x="-8" y="-14" width="16" height="28" rx="8" fill="#f2789c" />
            <path d={EYES} fill="#231b33" />
          </g>
          <path d="M44 46v-7M52 46v-7" stroke="#cdb6ff" stroke-width="3" stroke-linecap="round" />
          <rect x="37" y="50" width="22" height="18" rx="5" fill="#f7f5fd" />
          <rect x="41" y="54" width="14" height="11" rx="3" fill="#9a72ee" />
        </>
      ) : (
        <>
          <rect width="96" height="72" fill="#1b4452" />
          {[14, 31, 48, 65, 82].map((x, i) => (
            <g key={x} transform={`translate(${x} 13)`}>
              <circle r="7.5" fill={i % 2 ? '#ef6a86' : '#f5b941'} />
              <path d={EYES} fill="#231b33" />
            </g>
          ))}
          {[14, 31, 82].map((x) => (
            <g key={x} transform={`translate(${x} 30)`}>
              <rect x="-8" y="-5.5" width="16" height="11" rx="5.5" fill="#3fcf9b" />
              <path d={EYES} fill="#231b33" />
            </g>
          ))}
          <path d="M48 58L60 38" stroke="#ffdf8a" stroke-width="2" stroke-dasharray="3 4" />
          <g transform="translate(62 34) rotate(30)">
            <path d="M0-9l6 3.5v7L0 5l-6-3.5v-7z" fill="#ffdf8a" />
            <path d="M0 4v7M-6 16l6-6 6 6" stroke="#ffdf8a" stroke-width="2" fill="none" />
          </g>
          <rect x="30" y="60" width="36" height="7" rx="3.5" fill="#f7f5fd" />
          <rect x="33" y="62" width="30" height="3" rx="1.5" fill="#f5b941" />
        </>
      )}
    </svg>
  );
}
