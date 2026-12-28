/** Las mismas formas de victoria que EDH-Tournaments (src/domain/winMethods.ts). */
export const WIN_METHODS = [
  'combat',
  'commanderDamage',
  'noncombat',
  'combo',
  'poison',
  'alternate',
  'concession',
] as const;
export type WinMethod = (typeof WIN_METHODS)[number];
