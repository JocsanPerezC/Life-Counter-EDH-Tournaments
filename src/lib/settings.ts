import { deviceLanguage, type Language } from '@/i18n';
import { readStored } from '@/lib/storage';

export interface Settings {
  language: Language;
  /** Muestra los turnos y el reloj en la franja del centro. */
  turns: boolean;
  /** Tiempo de cada jugador, igual para todos: cronómetro (sube) o temporizador (baja). */
  timer: 'up' | 'down';
  /** Sobre qué se mide: toda la partida o cada turno por separado. */
  timerScope: 'game' | 'turn';
  timerMinutes: number;
  vibration: boolean;
  animations: boolean;
}

export const TIMER_MAX = 120;
export const SETTINGS_KEY = 'life-counter.settings';

export function loadSettings(): Settings {
  const saved = (readStored(SETTINGS_KEY) ?? {}) as Partial<Settings>;
  return {
    language:
      saved.language === 'es' || saved.language === 'en' ? saved.language : deviceLanguage(),
    turns: saved.turns !== false,
    timer: saved.timer === 'down' ? 'down' : 'up',
    timerScope: saved.timerScope === 'turn' ? 'turn' : 'game',
    timerMinutes:
      Number.isInteger(saved.timerMinutes) && saved.timerMinutes! > 0
        ? Math.min(TIMER_MAX, saved.timerMinutes!)
        : 20,
    vibration: saved.vibration !== false,
    animations: saved.animations !== false,
  };
}
