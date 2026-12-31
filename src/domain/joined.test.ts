import { describe, expect, it } from 'vitest';
import { pickSeat, restoreJoined, tableStage, type Picks } from '@/domain/joined';

const table = {
  podId: 'dos',
  round: 2,
  number: 1,
  playerIds: ['a', 'b', 'c'],
  saved: false,
  reported: false,
};

describe('la espera entre rondas', () => {
  it('sin mesa se espera; con mesa se eligen los asientos', () => {
    expect(tableStage(undefined, {})).toBe('wait');
    expect(tableStage(table, {})).toBe('ready');
    expect(tableStage({ ...table, playerIds: ['a'] }, {})).toBe('wait');
    expect(tableStage({ ...table, saved: true }, {})).toBe('next');
  });

  it('después de jugar espera la próxima, con el aviso del resultado hasta cerrarlo', () => {
    expect(tableStage(table, { sent: 'dos' })).toBe('sent');
    expect(tableStage(undefined, { sent: 'dos' })).toBe('sent');
    expect(tableStage(table, { sent: 'dos', seen: true })).toBe('next');
    expect(tableStage(undefined, { sent: 'dos', seen: true })).toBe('next');
    expect(tableStage(table, { sent: 'uno' })).toBe('ready');
    // Si el anterior no se pudo enviar, se avisa antes de seguir.
    expect(tableStage(table, { sent: 'uno' }, { failed: true })).toBe('sent');
    expect(tableStage(table, { sent: 'uno', seen: true }, { failed: true })).toBe('ready');
  });

  it('avisa si otro celular ya envió el resultado, y deja seguir', () => {
    const reported = { ...table, reported: true };
    expect(tableStage(reported, {})).toBe('reported');
    expect(tableStage(reported, {}, { again: 'dos' })).toBe('ready');
    expect(tableStage(reported, {}, { again: 'uno' })).toBe('reported');
  });

  it('lee lo guardado solo si está completo', () => {
    const joined = { id: 't', name: 'Liga', account: 'yo', sent: 'uno', seen: true };
    expect(restoreJoined(joined)).toEqual(joined);
    expect(restoreJoined({ id: 't', name: 'Liga' })).toBeUndefined();
    expect(restoreJoined(null)).toBeUndefined();
  });
});

describe('elegir los asientos', () => {
  const people = ['a', 'b', 'c', 'd'];
  const empty: Picks = people.map(() => undefined);

  it('el último se llena solo', () => {
    let picks = pickSeat(empty, 2, 'a', people);
    expect(picks).toEqual([undefined, undefined, 'a', undefined]);
    picks = pickSeat(picks, 0, 'c', people);
    expect(pickSeat(picks, 1, 'd', people)).toEqual(['c', 'd', 'a', 'b']);
  });

  it('nadie se repite: elegir a quien ya está sentado los cambia de lugar', () => {
    expect(pickSeat(['a', 'b', 'c', 'd'], 0, 'c', people)).toEqual(['c', 'b', 'a', 'd']);
    expect(pickSeat(['a', undefined, undefined, undefined], 1, 'a', people)).toEqual([
      undefined,
      'a',
      undefined,
      undefined,
    ]);
  });
});
