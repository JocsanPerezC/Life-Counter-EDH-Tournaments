/** Maná disponible y hechizos lanzados este turno (storm). Se vacía al pasar el turno. */
export const MANA = ['white', 'blue', 'black', 'red', 'green', 'colorless'] as const;
export type Mana = (typeof MANA)[number];
export type Pool = Record<Mana | 'storm', number>;

export const EMPTY_POOL: Pool = {
  white: 0,
  blue: 0,
  black: 0,
  red: 0,
  green: 0,
  colorless: 0,
  storm: 0,
};

export const changePool = (pool: Pool, kind: keyof Pool, delta: number): Pool => ({
  ...pool,
  [kind]: Math.max(0, pool[kind] + delta),
});
/** Gastar o perder el maná no cambia cuántos hechizos se lanzaron. */
export const emptyMana = ({ storm }: Pool): Pool => ({ ...EMPTY_POOL, storm });
export const totalMana = (pool: Pool) => MANA.reduce((sum, kind) => sum + pool[kind], 0);
