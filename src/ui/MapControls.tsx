import { t } from '../app/i18n';
import {
  commonFloor,
  detective,
  heatLayer,
  moveCamera,
  onMissionFloor,
  outside,
  walkMode,
} from '../app/store';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { WalkPad } from './WalkPad';

/** Botones sobre la planta: zoom, giro, vista general, mapa de calor y visión de investigador. */
export function MapControls() {
  const heat = heatLayer.value;
  const investigating = detective.value;
  const inWard = commonFloor.value === null && !outside.value;
  const walking = walkMode.value;
  // A pie sobran los mandos de la cámara: solo queda por dónde salir.
  if (walking)
    return (
      <>
        <WalkPad />
        <button
          type="button"
          class="btn walk-exit"
          aria-label={t('ui.map.walkExit')}
          onClick={() => (walkMode.value = false)}
        >
          <Icon name="exit" size={20} />
          {t('ui.walk.exit')}
        </button>
      </>
    );
  return (
    <>
      <div class="map-controls" role="group" aria-label={t('ui.map.controls')}>
        <IconButton
          class="mc-pinch"
          icon="zoomIn"
          label={t('ui.map.zoomIn')}
          caption={t('ui.map.short.zoomIn')}
          onClick={() => moveCamera('in')}
        />
        <IconButton
          class="mc-pinch"
          icon="zoomOut"
          label={t('ui.map.zoomOut')}
          caption={t('ui.map.short.zoomOut')}
          onClick={() => moveCamera('out')}
        />
        <IconButton
          class="mc-pinch"
          icon="rotateLeft"
          label={t('ui.map.rotateLeft')}
          caption={t('ui.map.short.left')}
          onClick={() => moveCamera('left')}
        />
        <IconButton
          class="mc-pinch"
          icon="rotateRight"
          label={t('ui.map.rotateRight')}
          caption={t('ui.map.short.right')}
          onClick={() => moveCamera('right')}
        />
        <IconButton
          icon="center"
          label={t('ui.map.center')}
          caption={t('ui.map.short.center')}
          onClick={() => moveCamera('center')}
        />
        {inWard && (
          <IconButton
            icon="staffCam"
            label={t('echo.follow')}
            caption={t('ui.map.short.follow')}
            onClick={() => moveCamera('staff')}
          />
        )}
        <IconButton
          icon="walk"
          label={t('ui.map.walk')}
          caption={t('ui.map.short.walk')}
          onClick={() => (walkMode.value = true)}
        />
        {inWard && (
          <IconButton
            icon="heat"
            label={t('ui.map.heat')}
            caption={t('ui.map.short.heat')}
            pressed={heat}
            onClick={() => (heatLayer.value = !heat)}
          />
        )}
        {inWard && onMissionFloor() && (
          <IconButton
            icon="detective"
            label={t('ui.map.detective')}
            caption={t('ui.map.short.detective')}
            pressed={investigating}
            onClick={() => (detective.value = !investigating)}
          />
        )}
      </div>
    </>
  );
}
