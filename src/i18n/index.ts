import type { Language } from '../types/index.ts';
import { en, type TranslationKeys } from './en.ts';
import { hi } from './hi.ts';
import { mr } from './mr.ts';
import { useVendor } from '../context/VendorContext.tsx';

export const TRANSLATIONS: Record<Language, TranslationKeys> = {
  en,
  hi,
  mr,
};

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export function useI18n() {
  const { db, updateSettings } = useVendor();
  const language = db.settings.language;
  const t = TRANSLATIONS[language] ?? en;

  const setLanguage = (lang: Language) => {
    updateSettings({ language: lang });
  };

  return { t, language, setLanguage };
}
