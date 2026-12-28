import { createContext, useContext } from 'react';
import { en } from '@/i18n/en';
import { es, type Texts } from '@/i18n/es';

export type Language = 'es' | 'en';
export const LANGUAGES: Record<Language, { name: string; texts: Texts }> = {
  es: { name: 'Español', texts: es },
  en: { name: 'English', texts: en },
};

export const deviceLanguage = (): Language =>
  navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';

export const TextsContext = createContext<Texts>(es);
export const useTexts = () => useContext(TextsContext);
