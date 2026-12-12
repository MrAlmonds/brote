import { t } from '../app/i18n';
import { screen, view } from '../app/store';
import { Debrief } from './Debrief';
import { EndScreen } from './EndScreen';
import { EventDialog } from './EventDialog';
import { Menu } from './Menu';
import { SidePanel } from './SidePanel';
import { TopBar } from './TopBar';
import { Tutorial } from './Tutorial';

export function App() {
  const s = screen.value;
  if (s === 'menu') return <Menu />;
  if (s === 'debrief') return <Debrief />;
  const v = view.value;
  if (!v) return null;
  const dialog = v.dialogs.open[0];
  return (
    <div class="overlay">
      <TopBar />
      <div class="main">
        <SidePanel view={v} />
        <p class="hint">{t('ui.map.hint')}</p>
        {v.ending ? <EndScreen ending={v.ending} /> : dialog && <EventDialog dialog={dialog} />}
      </div>
      <Tutorial />
    </div>
  );
}
