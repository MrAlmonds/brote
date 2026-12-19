import { t } from '../app/i18n';
import { commonFloor, detective, heatLayer, moveCamera, onMissionFloor } from '../app/store';
import { IconButton } from './IconButton';

/** Botones sobre la planta: zoom, giro, vista general, mapa de calor y visión de investigador. */
export function MapControls() {
  const heat = heatLayer.value;
  const investigating = detective.value;
  return (
    <div class="map-controls" role="group" aria-label={t('ui.map.controls')}>
      <IconButton icon="zoomIn" label={t('ui.map.zoomIn')} onClick={() => moveCamera('in')} />
      <IconButton icon="zoomOut" label={t('ui.map.zoomOut')} onClick={() => moveCamera('out')} />
      <IconButton icon="rotateLeft" label={t('ui.map.rotateLeft')} onClick={() => moveCamera('left')} />
      <IconButton icon="rotateRight" label={t('ui.map.rotateRight')} onClick={() => moveCamera('right')} />
      <IconButton icon="center" label={t('ui.map.center')} onClick={() => moveCamera('center')} />
      {commonFloor.value === null && (
        <IconButton icon="staffCam" label={t('echo.follow')} onClick={() => moveCamera('staff')} />
      )}
      {commonFloor.value === null && (
        <IconButton
          icon="heat"
          label={t('ui.map.heat')}
          pressed={heat}
          onClick={() => (heatLayer.value = !heat)}
        />
      )}
      {commonFloor.value === null && onMissionFloor() && (
        <IconButton
          icon="detective"
          label={t('ui.map.detective')}
          pressed={investigating}
          onClick={() => (detective.value = !investigating)}
        />
      )}
    </div>
  );
}
