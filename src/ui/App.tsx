import { t } from '../app/i18n';
import { activeTab, briefing, nextDialog, noWebGL, pauseMenu, screen, sheetOpen, view } from '../app/store';
import { Debrief } from './Debrief';
import { DetectivePanel } from './DetectivePanel';
import { EndScreen } from './EndScreen';
import { EventDialog } from './EventDialog';
import { Legend } from './Legend';
import { MapControls } from './MapControls';
import { Icon } from './Icon';
import { Briefing } from './Briefing';
import { DeferredDialogs } from './DeferredDialogs';
import { Menu } from './Menu';
import { PauseMenu } from './PauseMenu';
import { SidePanel } from './SidePanel';
import { Toasts } from './Toasts';
import { TopBar } from './TopBar';
import { Tutorial } from './Tutorial';

export function App() {
  const s = screen.value;
  if (s === 'menu') return <Menu />;
  if (s === 'debrief') return <Debrief />;
  const v = view.value;
  if (!v) return null;
  const dialog = nextDialog(v);
  return (
    <div class="overlay">
      <TopBar />
      <main class="main" aria-label={t('ui.game.canvasLabel')}>
        <div class="map-layer">
          <DetectivePanel view={v} />
          <Toasts view={v} />
          {noWebGL.value && (
            <div class="no-webgl note note-yellow" role="alert">
              <Icon name="warning" size={20} />
              <div>
                <p>{t('ui.game.noWebGL')}</p>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => {
                    activeTab.value = 'ward';
                    sheetOpen.value = true;
                  }}
                >
                  {t('ui.game.noWebGLAction')}
                </button>
              </div>
            </div>
          )}
          <DeferredDialogs view={v} />
          {!noWebGL.value && <MapControls />}
          <Legend compact />
        </div>
        <SidePanel view={v} />
      </main>
      {pauseMenu.value ? (
        <PauseMenu />
      ) : briefing.value ? (
        <Briefing />
      ) : v.ending ? (
        <EndScreen ending={v.ending} />
      ) : (
        dialog && <EventDialog dialog={dialog} />
      )}
      <Tutorial />
    </div>
  );
}
