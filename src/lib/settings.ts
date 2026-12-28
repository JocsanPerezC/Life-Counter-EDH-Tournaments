import { deviceLanguage, type Language } from '@/i18n';
import { readStored } from '@/lib/storage';

export interface Settings {
  language: Language;
  /** Muestra los turnos y el reloj en la franja del centro. */
  turns: boolean;
  vibration: boolean;
  animations: boolean;
}

export const SETTINGS_KEY = 'life-counter.settings';

export function loadSettings(): Settings {
  const saved = (readStored(SETTINGS_KEY) ?? {}) as Partial<Settings>;
  return {
    language:
      saved.language === 'es' || saved.language === 'en' ? saved.language : deviceLanguage(),
    turns: saved.turns !== false,
    vibration: saved.vibration !== false,
    animations: saved.animations !== false,
  };
}
