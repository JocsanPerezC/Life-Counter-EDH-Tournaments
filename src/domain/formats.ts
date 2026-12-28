/**
 * Formatos, con los mismos nombres que en EDH-Tournaments (src/domain/formats.ts de ese repositorio):
 * si se agrega uno, va en los dos. Aquí deciden cómo se prepara la mesa.
 */
export const FORMATS = [
  'Commander',
  'cEDH',
  'Dual Commander',
  'Archenemy',
  'Oathbreaker',
  'Planechase',
  'Bounty',
] as const;
export type Format = (typeof FORMATS)[number];

/** Los que ponen cartas propias en el centro de la mesa. */
export const MODES = ['planechase', 'archenemy', 'bounty'] as const;
export type Mode = (typeof MODES)[number];

const plain = (value: string) => value.trim().toLowerCase();

/** El formato de la lista, aunque se haya escrito distinto; uno que no conoce se juega normal. */
export const knownFormat = (value: unknown): Format =>
  FORMATS.find((format) => typeof value === 'string' && plain(format) === plain(value)) ??
  'Commander';

export const modeOf = (format: Format): Mode | undefined =>
  MODES.find((mode) => mode === plain(format));

/** Dual Commander y Oathbreaker empiezan con 20 y no se pierde por daño de comandante. */
const isShort = (format: Format) => format === 'Dual Commander' || format === 'Oathbreaker';
export const startingLifeFor = (format: Format) => (isShort(format) ? 20 : 40);
export const hasCommanderDamage = (format: Format) => !isShort(format);

/**
 * Cuántas personas pueden ganar, igual que en EDH-Tournaments: dos en una mesa de 4 de Dual
 * Commander, uno o todos menos uno en Archenemy, y uno en lo demás.
 */
export function winnerCounts(format: string | undefined, players: number): number[] {
  const known = knownFormat(format);
  if (known === 'Dual Commander' && players === 4) return [2];
  if (known === 'Archenemy' && players > 2) return [1, players - 1];
  return [1];
}
