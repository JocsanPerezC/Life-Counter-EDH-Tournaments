import { describe, expect, it } from 'vitest';
import { layoutsFor, placeSeats, turnOrder } from '@/domain/layouts';

describe('acomodos', () => {
  for (const players of [2, 3, 4, 5, 6])
    for (const layout of layoutsFor(players))
      it(`${players} jugadores, ${layout}: todos caben sin encimarse`, () => {
        const places = placeSeats(players, layout);
        expect(places).toHaveLength(players);
        const cells = places.flatMap(({ row, column, wide }) =>
          wide ? [`${row}-1`, `${row}-2`] : [`${row}-${column}`],
        );
        expect(new Set(cells).size).toBe(cells.length);
        expect([...turnOrder(players, layout)].sort()).toEqual(places.map((_, index) => index));
      });

  it('los turnos siguen el sentido del reloj', () => {
    expect(turnOrder(4, 'sides')).toEqual([0, 1, 3, 2]);
    expect(turnOrder(4, 'ends')).toEqual([0, 2, 3, 1]);
    expect(turnOrder(5, 'sides')).toEqual([0, 1, 3, 4, 2]);
    expect(turnOrder(6, 'sides')).toEqual([0, 1, 3, 5, 4, 2]);
    expect(turnOrder(4, 'list')).toEqual([0, 1, 2, 3]);
  });
});
