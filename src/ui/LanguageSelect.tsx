import { LOCALES, type Locale } from '../i18n';
import { locale, setLocale, t } from '../app/i18n';

export function LanguageSelect() {
  return (
    <label class="lang">
      <span class="sr-only">{t('ui.language.label')}</span>
      <select
        aria-label={t('ui.language.label')}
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
  );
}
