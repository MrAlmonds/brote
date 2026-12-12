import { t } from '../app/i18n';
import { heatLayer, moveCamera } from '../app/store';
import { IconButton } from './IconButton';

/** Botones sobre la planta: zoom, centrar y mapa de calor. */
export function MapControls() {
  const heat = heatLayer.value;
  return (
    <div class="map-controls" role="group" aria-label={t('ui.map.controls')}>
      <IconButton icon="zoomIn" label={t('ui.map.zoomIn')} onClick={() => moveCamera('in')} />
      <IconButton icon="zoomOut" label={t('ui.map.zoomOut')} onClick={() => moveCamera('out')} />
      <IconButton icon="center" label={t('ui.map.center')} onClick={() => moveCamera('center')} />
      <IconButton
        icon="heat"
        label={t('ui.map.heat')}
        pressed={heat}
        onClick={() => (heatLayer.value = !heat)}
      />
    </div>
  );
}
