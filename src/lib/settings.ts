import { deviceLanguage, type Language } from '@/i18n';
import { readStored } from '@/lib/storage';

export interface Settings {
  language: Language;
  /** Lleva de quién es el turno y en qué vuelta van. */
  turns: boolean;
  /** Muestra el tiempo: de cada jugador si hay turnos; si no, uno para la mesa. */
  clock: boolean;
  /** Tiempo de cada jugador, igual para todos: cronómetro (sube) o temporizador (baja). */
  timer: 'up' | 'down';
  /** Sobre qué se mide: toda la partida o cada turno por separado. */
  timerScope: 'game' | 'turn';
  timerMinutes: number;
  /** El primer mulligan no quita carta. */
  freeMulligan: boolean;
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
    // Antes era un solo interruptor: quien lo había apagado sigue sin ver el tiempo.
    clock: (saved.clock ?? saved.turns) !== false,
    timer: saved.timer === 'down' ? 'down' : 'up',
    timerScope: saved.timerScope === 'turn' ? 'turn' : 'game',
    timerMinutes:
      Number.isInteger(saved.timerMinutes) && saved.timerMinutes! > 0
        ? Math.min(TIMER_MAX, saved.timerMinutes!)
        : 20,
    freeMulligan: saved.freeMulligan !== false,
    vibration: saved.vibration !== false,
    animations: saved.animations !== false,
  };
}
