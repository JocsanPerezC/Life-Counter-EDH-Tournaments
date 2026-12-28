import { describe, expect, it } from 'vitest';
import {
  addToArchive,
  archiveGame,
  firstPlayerWins,
  knownPeople,
  lifeSeries,
  restoreArchive,
  suggestMethod,
  survivor,
  tally,
} from '@/domain/archive';
import { giveTurn, newGame, passTurn, play, undo, type Game } from '@/domain/game';
import {
  changeCommanderDamage,
  changeCount,
  changeLife,
  freshCounter,
  openingHand,
  renameSeat,
  setCommander,
} from '@/domain/lifeCounter';

const people = (names: string[]) =>
  newGame(
    names.reduce(
      (counter, name, seat) =>
        setCommander(renameSeat(counter, seat, name), seat, { name: `Comandante de ${name}` }),
      freshCounter(names.length, 40),
    ),
  );
const hit = (game: Game, seat: number, delta: number, now: number) =>
  play(game, (counter) => changeLife(counter, seat, delta), now);

describe('partidas guardadas', () => {
  it('reconoce a quien queda y sugiere la forma de victoria', () => {
    let game = people(['Ana', 'Luis', 'Sofi']);
    expect(survivor(game)).toBeUndefined();
    game = play(game, (counter) => changeCommanderDamage(counter, 1, 0, 0, 21), 0);
    game = play(game, (counter) => changeCommanderDamage(counter, 2, 0, 0, 21), 10);
    expect(survivor(game)).toBe(0);
    expect(suggestMethod(game)).toBe('commanderDamage');
    expect(suggestMethod(hit(game, 2, -40, 20))).toBeUndefined();
  });

  it('guarda ganador, duración, quién empezó y la vida en cada momento', () => {
    let game = giveTurn(people(['Ana', 'Luis']), 1, 0);
    game = hit(game, 0, -5, 1000);
    game = passTurn(game, 5000);
    game = hit(game, 1, -40, 60_000);
    const saved = archiveGame(game, { winners: [0], method: 'combo' }, 90_000);
    expect(saved).toMatchObject({
      winner: 0,
      method: 'combo',
      first: 1,
      duration: 90_000,
      turns: 1,
    });
    expect(saved.lives).toEqual([
      [40, 40],
      [35, 40],
      [35, 0],
    ]);
    expect(saved.players[1]).toMatchObject({ name: 'Luis', life: 0, out: 'life', time: 5000 });
    expect(saved.players[0].time).toBe(85_000);
    expect(archiveGame(game, { winners: [], method: 'combo' }, 0).method).toBeUndefined();
    expect(restoreArchive(JSON.parse(JSON.stringify([saved, { id: 3 }, null])))).toEqual([saved]);
  });

  it('los mulligans quedan en la partida guardada y se pueden deshacer', () => {
    const before = people(['Ana', 'Luis', 'Sofi']);
    const game = play(before, (counter) => changeCount(counter, 1, 'mulligans', 2), 0);
    expect(game.log[0].changes).toEqual([{ seat: 1, kind: 'mulligans', delta: 2, from: 0, to: 2 }]);
    const { players } = archiveGame(game, { winners: [1] }, 0);
    expect(players.map(({ mulligans }) => mulligans)).toEqual([undefined, 2, undefined]);
    expect(undo(game, 1).counter.seats[1].mulligans).toBe(0);
    expect([0, 1, 2, 3, 12].map((count) => openingHand(count, true))).toEqual([7, 7, 6, 5, 0]);
    expect(openingHand(1, false)).toBe(6);
  });

  it('quién empezó se olvida al deshacer el primer turno', () => {
    const game = giveTurn(people(['Ana', 'Luis']), 1, 0);
    expect(game.first).toBe(1);
    expect(undo(game, 1).first).toBeUndefined();
  });

  it('la gráfica de una partida larga se recorta sin perder los extremos', () => {
    let game = people(['Ana', 'Luis']);
    for (let step = 0; step < 150; step++) game = hit(game, step % 2, -1, step * 10_000);
    const series = lifeSeries(game);
    expect(series).toHaveLength(60);
    expect(series[0]).toEqual([40, 40]);
    expect(series.at(-1)).toEqual([-35, -35]);
  });

  it('cuenta victorias por persona y por comandante', () => {
    const save = (names: string[], winner: number | undefined, now: number) =>
      archiveGame(
        giveTurn(people(names), 0, now),
        { winners: winner === undefined ? [] : [winner] },
        now,
      );
    let archive = addToArchive([], save(['Ana', 'Luis'], 0, 1));
    archive = addToArchive(archive, save(['Ana', 'Sofi'], 1, 2));
    archive = addToArchive(archive, save(['Ana', 'Luis'], undefined, 3));
    expect(tally(archive, 'name').map(({ key, games, wins }) => [key, games, wins])).toEqual([
      ['Sofi', 1, 1],
      ['Ana', 3, 1],
      ['Luis', 2, 0],
    ]);
    expect(tally(archive, 'commander')[0].key).toBe('Comandante de Sofi');
    expect(knownPeople(archive).map(({ name }) => name)).toEqual(['Ana', 'Luis', 'Sofi']);
    expect(firstPlayerWins(archive)).toEqual({ games: 2, wins: 1 });
  });
});
