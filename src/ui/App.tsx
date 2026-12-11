import { LOCALES, type Locale } from '../i18n';
import { locale, setLocale, t } from '../app/i18n';

export function App() {
  return (
    <div class="overlay">
      <header class="topbar">
        <div>
          <h1 class="title-pixel">{t('app.title')}</h1>
          <p class="tagline">{t('app.tagline')}</p>
        </div>
        <label class="lang">
          <span>{t('ui.language.label')}</span>
          <select
            value={locale.value}
            onChange={(e) => setLocale((e.currentTarget as HTMLSelectElement).value as Locale)}
          >
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {t(`ui.language.names.${l}`)}
              </option>
            ))}
          </select>
        </label>
      </header>
      <p class="status">{t('app.status')}</p>
    </div>
  );
}
