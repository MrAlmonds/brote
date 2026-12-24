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
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <g key={a} transform={`translate(48 36) rotate(${a}) translate(0 -26)`}>
              <path d="M0-7l5 3v5l-5 3-5-3v-5z" fill="#a4f2d3" />
              <path d="M0 4v6M-5 13l5-4 5 4" stroke="#a4f2d3" stroke-width="2" fill="none" />
            </g>
          ))}
          <circle cx="48" cy="36" r="11" fill="#f5b941" />
          <path d="M42 33l4 4m0-4l-4 4M50 33l4 4m0-4l-4 4" stroke="#231b33" stroke-width="2" />
        </>
      )}
    </svg>
  );
}
