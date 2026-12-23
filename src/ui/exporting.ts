// Exportación del informe para clase: JSON con el resumen y una imagen PNG con lo esencial.
// Todo se genera en el navegador; no se envía nada a ningún servidor.

import type { Debrief } from '../engine';
import type { Translate } from '../i18n/t';
import { formatNumber } from './format';
import { ICON } from './glyphs';

export function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJson(data: unknown, filename: string): void {
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename);
}

/** Mismos colores que los tokens de styles.css. */
const COLORS = { bg: '#f4f8f8', text: '#132c3b', muted: '#4a6270', grid: '#cfdcdf', accent: '#d9541e' };
/** Series de los gráficos: distinguibles con daltonismo sobre fondo claro (ΔE ≥ 8, contraste ≥ 3:1). */
export const SERIES_COLORS = { you: '#3b6fd1', none: '#e0601f', expert: '#12866a' };

/** Comparte la imagen con el menú del dispositivo; donde no lo hay, la descarga. Dice qué ha pasado. */
export async function shareImage(blob: Blob, filename: string): Promise<'shared' | 'saved'> {
  const file = new File([blob], filename, { type: blob.type });
  // En el ordenador el menú de compartir suele estar vacío: ahí es más útil tener el fichero.
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      // Cerrar el menú sin elegir nada no es un fallo.
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
    }
  }
  download(blob, filename);
  return 'saved';
}

/** Tarjeta PNG (1000×600) con el resultado y la curva de adquisiciones reales acumuladas. */
export function downloadPng(d: Debrief, t: Translate, locale: string, seed: number, filename: string): void {
  const W = 1000;
  const H = 600;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return;
  const n = (v: number) => formatNumber(locale, v);
  g.fillStyle = COLORS.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = COLORS.accent;
  g.fillRect(0, 0, W, 10);
  g.font = 'bold 30px system-ui, sans-serif';
  g.fillText(t('ui.debrief.pngTitle'), 40, 56);
  g.fillStyle = COLORS.muted;
  g.font = '16px system-ui, sans-serif';
  const r = d.result;
  const day = Math.floor(r.outcome.tick / 24);
  g.fillText(
    `${t(`ui.debrief.outcome.${r.outcome.reason}`, { day })} · ${t('ui.debrief.seed', { seed })}`,
    40,
    86,
  );
  g.fillStyle = '#e09a1f';
  g.font = '40px system-ui, sans-serif';
  g.fillText(
    Array.from({ length: 3 }, (_, i) => (i < r.stars ? ICON.star : ICON.starEmpty)).join(' '),
    40,
    150,
  );
  g.fillStyle = COLORS.text;
  g.font = 'bold 22px system-ui, sans-serif';
  g.fillText(t('ui.end.score', { score: n(r.score) }), 40, 192);

  // Tabla comparativa
  const rows: [string, number, number, number | null][] = [
    [t('ui.debrief.row.acquired'), r.player.acquired, r.counterfactual.acquired, d.expert?.acquired ?? null],
    [
      t('ui.debrief.row.infections'),
      r.player.infections,
      r.counterfactual.infections,
      d.expert?.infections ?? null,
    ],
    [
      t('ui.debrief.row.deaths'),
      r.player.attributableDeaths,
      r.counterfactual.attributableDeaths,
      d.expert?.attributableDeaths ?? null,
    ],
  ];
  // Primera columna a la izquierda; las cifras, alineadas a la derecha de cada columna.
  const right = [0, 360, 450, 540];
  g.font = '12px system-ui, sans-serif';
  g.fillStyle = COLORS.muted;
  g.textAlign = 'left';
  g.fillText(t('ui.debrief.col.measure'), 40, 240);
  g.textAlign = 'right';
  // Cabeceras en dos líneas como mucho (primera palabra arriba) para que no se solapen.
  [t('ui.debrief.col.you'), t('ui.debrief.col.none'), t('ui.debrief.col.expert')].forEach((h, i) => {
    const [first, ...rest] = h.split(' ');
    if (rest.length === 0) g.fillText(h, right[i + 1]!, 240);
    else {
      g.fillText(first!, right[i + 1]!, 225);
      g.fillText(rest.join(' '), right[i + 1]!, 240);
    }
  });
  g.font = '14px system-ui, sans-serif';
  g.fillStyle = COLORS.text;
  rows.forEach((row, j) => {
    const yy = 268 + j * 26;
    g.textAlign = 'left';
    g.fillText(row[0], 40, yy);
    g.textAlign = 'right';
    g.fillText(n(row[1]), right[1]!, yy);
    g.fillText(n(row[2]), right[2]!, yy);
    g.fillText(row[3] === null ? ICON.dash : n(row[3]), right[3]!, yy);
  });
  g.textAlign = 'left';
  g.fillStyle = COLORS.muted;
  g.fillText(
    t('ui.debrief.detection', {
      real: d.detection.realCarriers,
      detected: d.detection.detectedCarriers,
      never: d.detection.neverDetected,
    }),
    40,
    368,
  );

  // Curva acumulada
  const px = 610;
  const py = 120;
  const pw = 350;
  const ph = 300;
  const series = [
    {
      color: SERIES_COLORS.you,
      values: d.timeline.map((x) => x.real.cumAcquired),
      label: t('ui.debrief.series.you'),
    },
    {
      color: SERIES_COLORS.none,
      values: d.timeline.map((x) => x.counterfactual?.cumAcquired ?? 0),
      label: t('ui.debrief.series.none'),
    },
    ...(d.expert
      ? [
          {
            color: SERIES_COLORS.expert,
            values: d.timeline.map((x) => x.expert?.cumAcquired ?? 0),
            label: t('ui.debrief.series.expert'),
          },
        ]
      : []),
  ];
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const len = Math.max(2, d.timeline.length);
  g.fillStyle = COLORS.text;
  g.font = 'bold 15px system-ui, sans-serif';
  g.fillText(t('ui.debrief.cumChart'), px, py - 14);
  g.strokeStyle = COLORS.grid;
  g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    const yy = py + ph - (ph * k) / 4;
    g.beginPath();
    g.moveTo(px, yy);
    g.lineTo(px + pw, yy);
    g.stroke();
    g.fillStyle = COLORS.muted;
    g.font = '12px system-ui, sans-serif';
    g.fillText(n(Math.round((max * k) / 4)), px - 28, yy + 4);
  }
  series.forEach((s, si) => {
    g.strokeStyle = s.color;
    g.lineWidth = 3;
    g.setLineDash(si === 1 ? [8, 6] : []);
    g.beginPath();
    s.values.forEach((v, i) => {
      const xx = px + (pw * i) / (len - 1);
      const yy = py + ph - (ph * v) / max;
      if (i === 0) g.moveTo(xx, yy);
      else g.lineTo(xx, yy);
    });
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = s.color;
    g.fillRect(px + si * 140, py + ph + 24, 14, 4);
    g.fillStyle = COLORS.text;
    g.font = '13px system-ui, sans-serif';
    g.fillText(s.label, px + si * 140 + 20, py + ph + 30);
  });
  g.fillStyle = COLORS.muted;
  g.font = '12px system-ui, sans-serif';
  g.fillText(t('ui.menu.synthetic'), 40, H - 24);
  c.toBlob((b) => b && download(b, filename), 'image/png');
}
