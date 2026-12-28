import type { Texts } from '@/i18n/es';
import type { CounterState } from '@/domain/lifeCounter';

export const SEAT_COLORS = ['#3d5afb', '#c1272d', '#17804f', '#5b1fe0', '#b84d10', '#0b7272'];

/** Los mismos asientos en la gráfica: tonos que se distinguen en líneas finas y con daltonismo. */
export const CHART_COLORS = ['#3d5afb', '#c1272d', '#1fa368', '#5b1fe0', '#c96a10', '#008f8f'];

export const seatName = (counter: CounterState, index: number, t: Texts) =>
  counter.seats[index]?.name ?? t.player(index + 1);

/** Nombre corto del comandante: sin el título ni la otra cara de la carta. */
export const shortCommander = (name: string) => name.split(' // ')[0].split(',')[0];

/** Nombre de un contador propio: traducido si es de los que ofrece la app. */
export const extraName = (name: string, t: Texts) =>
  (t.extras as Record<string, string | undefined>)[name] ?? name;

export function formatClock(milliseconds: number) {
  const total = Math.floor(milliseconds / 1000);
  const two = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${hours ? `${hours}:${two(minutes)}` : two(minutes)}:${two(total % 60)}`;
}
