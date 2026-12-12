import { LOCALES, type Locale } from '../i18n';
import { locale, setLocale, t } from '../app/i18n';
import { Icon } from './Icon';

export function LanguageSelect({ visibleLabel = false }: { visibleLabel?: boolean }) {
  return (
    <label class="lang">
      <span class={visibleLabel ? 'lang-label' : 'sr-only'}>{t('ui.language.label')}</span>
      <span class="select-wrap">
        <Icon name="language" size={20} />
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
      </span>
    </label>
  );
}
