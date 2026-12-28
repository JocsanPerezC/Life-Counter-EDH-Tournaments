/** Acomodos de la mesa: dónde va cada asiento y hacia dónde mira. */

export type Layout = 'sides' | 'ends' | 'list';

export interface SeatPlace {
  /** Fila y columna desde 1. */
  row: number;
  column: 1 | 2;
  /** Ocupa las dos columnas. */
  wide: boolean;
  rotation: 0 | 90 | 180 | 270;
}

const wide = (row: number, rotation: 0 | 180 = 0): SeatPlace => ({
  row,
  column: 1,
  wide: true,
  rotation,
});
const sideRow = (row: number): SeatPlace[] => [
  { row, column: 1, wide: false, rotation: 90 },
  { row, column: 2, wide: false, rotation: 270 },
];

/** Acomodos que tienen sentido para cada cantidad de jugadores; el primero es el normal. */
export function layoutsFor(players: number): Layout[] {
  return players === 4 || players === 6 ? ['sides', 'ends', 'list'] : ['sides', 'list'];
}

export function placeSeats(players: number, layout: Layout): SeatPlace[] {
  if (layout === 'list') return Array.from({ length: players }, (_, index) => wide(index + 1));
  if (players === 2) return [wide(1, 180), wide(2)];
  const places: SeatPlace[] = [];
  const ends = layout === 'ends' && layoutsFor(players).includes('ends');
  if (ends) places.push(wide(1, 180));
  let row = places.length + 1;
  while (players - places.length >= 2) places.push(...sideRow(row++));
  if (places.length < players) places.push(wide(row));
  return places;
}

export const rowCount = (places: SeatPlace[]) => Math.max(...places.map((place) => place.row));

/** Orden de los turnos: en el sentido del reloj, o de arriba abajo si es una lista. */
export function turnOrder(players: number, layout: Layout): number[] {
  const places = placeSeats(players, layout);
  const seats = places.map((_, index) => index);
  if (layout === 'list') return seats;
  const middle = (rowCount(places) + 1) / 2;
  const angle = ({ row, column, wide: full }: SeatPlace) => {
    const x = full ? 0 : column === 1 ? -1 : 1;
    // 0 es arriba y crece en el sentido del reloj.
    const turn = Math.atan2(x, middle - row);
    return turn < 0 ? turn + 2 * Math.PI : turn;
  };
  const sorted = seats.sort((a, b) => angle(places[a]) - angle(places[b]));
  const start = sorted.indexOf(0);
  return [...sorted.slice(start), ...sorted.slice(0, start)];
}
