import { t } from '../app/i18n';
import { view } from '../app/store';
import { EndScreen } from './EndScreen';
import { EventDialog } from './EventDialog';
import { SidePanel } from './SidePanel';
import { TopBar } from './TopBar';

export function App() {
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
    </div>
  );
}
