import type { FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { arcade, closeArcade } from '../app/arcade';
import { closeMinigame, minigame } from '../app/minigames';
import { AuditReport } from './AuditReport';
import { BedMap } from './BedMap';
import { t } from '../app/i18n';
import {
  activeTab,
  briefing,
  floorView,
  nextDialog,
  noWebGL,
  outside,
  pauseMenu,
  screen,
  sheetOpen,
  view,
  viewedUnit,
  walkMode,
} from '../app/store';
import { FloorBanner, FloorPanel, LiftDoors } from './FloorPanel';
import { HandsReport } from './HandsReport';
import { Debrief } from './Debrief';
import { DetectivePanel } from './DetectivePanel';
import { EndScreen } from './EndScreen';
import { EventDialog } from './EventDialog';
import { Legend } from './Legend';
import { MapControls } from './MapControls';
import { MapLoading } from './MapLoading';
import { StreetCard } from './Exterior';
import { Icon } from './Icon';
import { Briefing } from './Briefing';
import { DeferredDialogs } from './DeferredDialogs';
import { Menu } from './Menu';
import { RookieTour } from './RookieTour';
import { PauseMenu } from './PauseMenu';
import { SidePanel } from './SidePanel';
import { Toasts } from './Toasts';
import { TopBar } from './TopBar';
import { Tutorial } from './Tutorial';
import { WalkCard, WalkVeil } from './WalkCard';

/** Los minijuegos del hospital también se descargan aparte, la primera vez que se abre uno. */
function MinigameHost() {
  const [Screen, setScreen] = useState<FunctionComponent | null>(null);
  const on = minigame.value !== null;
  useEffect(() => {
    if (on && !Screen) import('./Minigame').then((m) => setScreen(() => m.Minigame), closeMinigame);
  }, [on]);
  return on && Screen ? <Screen /> : null;
}

/** Los juegos de los ordenadores se descargan la primera vez que alguien se sienta a jugar. */
function ArcadeHost() {
  const [Game, setGame] = useState<FunctionComponent | null>(null);
  const on = arcade.value;
  useEffect(() => {
    if (on && !Game) import('./Computer').then((m) => setGame(() => m.Computer), closeArcade);
  }, [on]);
  return on && Game ? <Game /> : null;
}

export function App() {
  const s = screen.value;
  if (s === 'menu') return <Menu />;
  if (s === 'debrief') return <Debrief />;
  const v = view.value;
  if (!v) return null;
  // La planta que se mira (para el plano y los paneles); los avisos y el final son de la misión.
  const fv = floorView.value ?? v;
  const dialog = nextDialog(v);
  return (
    <div class="overlay">
      <TopBar />
      <main class="main" aria-label={t('ui.game.canvasLabel')}>
        <div class="map-layer">
          {!noWebGL.value && <MapLoading />}
          <DetectivePanel view={v} />
          <Toasts view={v}>
            <AuditReport key={viewedUnit()} view={v} />
            <HandsReport key={`hands-${viewedUnit()}`} view={fv} />
          </Toasts>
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
          <FloorBanner />
          <FloorPanel />
          {!noWebGL.value && <WalkCard view={fv} />}
          {!noWebGL.value && <MapControls />}
          {!noWebGL.value && <BedMap view={fv} />}
          {!walkMode.value && (outside.value ? <StreetCard view={v} /> : <Legend compact />)}
          <WalkVeil />
          <LiftDoors />
        </div>
        <SidePanel view={fv} missionView={v} />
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
      <RookieTour />
      <ArcadeHost />
      <MinigameHost />
    </div>
  );
}
