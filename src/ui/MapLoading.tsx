import { t } from '../app/i18n';
import { reloadGame } from '../app/launch';
import { activeTab, noWebGL, rookie, sheetOpen } from '../app/store';
import { engineProgress, engineState, sceneShown } from '../game/godot/engine';
import { Icon } from './Icon';

/** Mientras llega la planta: cuánto falta por descargar. Si algo falla, cómo seguir jugando. */
export function MapLoading() {
  const state = engineState.value;
  if (state === 'failed' || state === 'lost') {
    return (
      <div class="map-loading is-broken">
        <div class="map-broken note note-yellow" role="alert">
          <Icon name="warning" size={20} />
          <div>
            <p>
              <strong>{t(`ui.map.${state}.title`)}</strong>
            </p>
            <p>{t(`ui.map.${state}.body`)}</p>
            {rookie.value === null && <p>{t('ui.map.savedNote')}</p>}
            <div class="map-broken-actions">
              <button type="button" class="btn btn-primary btn-sm" onClick={reloadGame}>
                <Icon name="repeat" size={18} />
                {t('ui.map.reload')}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => {
                  noWebGL.value = true;
                  activeTab.value = 'ward';
                  sheetOpen.value = true;
                }}
              >
                {t('ui.map.panelsOnly')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (sceneShown.value) return null;
  const share = engineProgress.value;
  const downloading = state === 'loading' && share < 1;
  return (
    <div class="map-loading" role="status">
      <div class="map-loading-box">
        <p>
          {downloading ? t('ui.map.downloading', { percent: Math.round(share * 100) }) : t('ui.map.loading')}
        </p>
        <div class={`map-loading-bar${downloading ? '' : ' is-busy'}`} aria-hidden="true">
          <i style={{ transform: `scaleX(${downloading ? Math.max(0.03, share) : 1})` }} />
        </div>
      </div>
    </div>
  );
}
