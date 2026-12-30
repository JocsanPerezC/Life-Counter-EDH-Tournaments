import { describe, expect, it } from 'vitest';
import {
  compare,
  elapsedAt,
  giveTurn,
  hasStarted,
  newGame,
  passTurn,
  play,
  restartGame,
  restoreGame,
  rewindTo,
  seatTime,
  toggleClock,
  undo,
  type Game,
} from '@/domain/game';
import {
  changeCommanderDamage,
  changeExtra,
  changeLife,
  everyoneLoses,
  freshCounter,
  renameSeat,
  setCommander,
  setDaytime,
  toggleBlessing,
  toggleHolder,
} from '@/domain/lifeCounter';

const start = () => newGame(freshCounter(4, 40));
const hit = (seat: number, delta: number) => (counter: ReturnType<typeof freshCounter>) =>
  changeLife(counter, seat, delta);
const lives = (game: ReturnType<typeof start>) => game.counter.seats.map((seat) => seat.life);

describe('historial', () => {
  it('junta los toques seguidos y separa los que no lo son', () => {
    let game = play(start(), hit(0, -1), 0);
    game = play(game, hit(0, -1), 1000);
    game = play(game, hit(0, -1), 3000);
    expect(game.log).toHaveLength(1);
    expect(game.log[0].changes).toEqual([{ seat: 0, kind: 'life', delta: -3, from: 40, to: 37 }]);
    game = play(game, hit(1, -1), 3100);
    game = play(game, hit(1, -1), 9000);
    expect(game.log).toHaveLength(3);
  });

  it('no deja rastro si un toque se corrige enseguida', () => {
    const game = play(play(start(), hit(0, -1), 0), hit(0, 1), 500);
    expect(game.log).toEqual([]);
    expect(lives(game)).toEqual([40, 40, 40, 40]);
  });

  it('deshace en orden, incluso el cambio de turno', () => {
    let game = giveTurn(start(), 0, 0);
    game = play(game, hit(1, -5), 10);
    game = passTurn(game, 20);
    expect([game.active, game.turn]).toEqual([1, 1]);
    game = undo(game, 100);
    expect([game.active, game.turn]).toEqual([0, 1]);
    game = undo(game, 100);
    expect(lives(game)[1]).toBe(40);
    game = undo(game, 100);
    expect([game.active, game.turn]).toEqual([undefined, 0]);
    expect(undo(game, 100)).toBe(game);
  });

  it('deshacer conserva los nombres y comandantes puestos después', () => {
    let game = play(start(), hit(0, -5), 0);
    game = play(game, (counter) => renameSeat(counter, 0, 'Ana'), 10);
    game = play(game, (counter) => setCommander(counter, 0, { name: 'Atraxa' }), 20);
    expect(game.log).toHaveLength(1);
    game = undo(game, 100);
    expect(game.counter.seats[0]).toMatchObject({
      name: 'Ana',
      commander: { name: 'Atraxa' },
      life: 40,
    });
  });

  it('vuelve al momento de una entrada', () => {
    let game = play(start(), hit(0, -1), 0);
    game = play(game, hit(1, -2), 10);
    game = play(game, hit(2, -3), 20);
    const back = rewindTo(game, game.log[0].id, 100);
    expect(lives(back)).toEqual([39, 40, 40, 40]);
    expect(back.log).toHaveLength(1);
    expect(rewindTo(game, game.log[2].id, 100)).toBe(game);
    expect(rewindTo(game, 99, 100)).toBe(game);
  });

  it('distingue el daño de comandante de la otra vida perdida', () => {
    const before = freshCounter(4, 40);
    const after = changeLife(changeCommanderDamage(before, 3, 0, 0, 7), 3, -2);
    expect(compare(before, after)).toEqual([
      { seat: 3, kind: 'commander', source: 0, delta: -7, from: 40, to: 31 },
      { seat: 3, kind: 'life', delta: -2, from: 33, to: 31 },
    ]);
  });

  it('anota quién pierde y quién gana el monarca', () => {
    const before = toggleHolder(freshCounter(4, 40), 'monarch', 0);
    const after = toggleHolder(before, 'monarch', 2);
    expect(compare(before, after).map(({ seat, delta }) => [seat, delta])).toEqual([
      [0, -1],
      [2, 1],
    ]);
  });

  it('anota y deshace contadores propios, bendición y noche', () => {
    let game = play(start(), (counter) => changeExtra(counter, 0, 'treasure', 1), 0);
    game = play(game, (counter) => changeExtra(counter, 0, 'treasure', 1), 100);
    game = play(game, (counter) => changeExtra(counter, 0, 'clue', 1), 200);
    game = play(game, (counter) => toggleBlessing(counter, 2), 300);
    game = play(game, (counter) => setDaytime(counter, 'night'), 400);
    expect(game.log.map((entry) => entry.changes[0])).toMatchObject([
      { seat: 0, kind: 'extra', name: 'treasure', from: 0, to: 2 },
      { seat: 0, kind: 'extra', name: 'clue', to: 1 },
      { seat: 2, kind: 'blessing', to: 1 },
      { kind: 'daytime', to: 2 },
    ]);
    for (let step = 0; step < 3; step++) game = undo(game, 500);
    expect(game.counter.daytime).toBeUndefined();
    expect(game.counter.seats[2].blessing).toBe(false);
    expect(game.counter.seats[0].extras).toEqual([{ name: 'treasure', value: 2 }]);
  });

  it('la pérdida de toda la mesa es una sola entrada y respeta a quien ya salió', () => {
    let game = play(start(), hit(3, -40), 0);
    game = play(game, (counter) => everyoneLoses(counter, 2, 0), 10);
    expect(lives(game)).toEqual([40, 38, 38, 0]);
    expect(game.log).toHaveLength(2);
    expect(lives(undo(game, 100))).toEqual([40, 40, 40, 0]);
  });
});

describe('turnos y reloj', () => {
  it('va en el sentido del reloj y salta a quien quedó fuera', () => {
    let game = giveTurn(start(), 0, 0);
    const seen = [game.active];
    for (let step = 0; step < 4; step++) {
      game = passTurn(game, step);
      seen.push(game.active);
    }
    expect(seen).toEqual([0, 1, 3, 2, 0]);
    game = play(game, hit(1, -40), 100);
    expect(passTurn(game, 200).active).toBe(3);
  });

  it('la cuenta sube al completar la vuelta, no en cada pase', () => {
    let game = giveTurn(start(), 3, 0);
    const turns = [game.turn];
    for (let step = 0; step < 5; step++) {
      game = passTurn(game, step);
      turns.push(game.turn);
    }
    expect(turns).toEqual([1, 1, 1, 1, 2, 2]);
  });

  it('mientras nadie pase, dar el turno corrige quién empieza, y se puede deshacer', () => {
    const rounds = (game: Game) => {
      const turns = [];
      for (let step = 0; step < 4; step++) {
        game = passTurn(game, step);
        turns.push(game.turn);
      }
      return turns;
    };
    const game = giveTurn(giveTurn(start(), 0, 0), 3, 5);
    expect([game.turn, game.first]).toEqual([1, 3]);
    expect(rounds(game)).toEqual([1, 1, 1, 2]);
    const back = undo(game, 10);
    expect([back.active, back.first]).toEqual([0, 0]);
    expect(rounds(back)).toEqual([1, 1, 1, 2]);
    // Con la partida andando ya no cambia quién empezó.
    expect(giveTurn(passTurn(game, 20), 0, 30).first).toBe(3);
  });

  it('la vuelta también se completa si quien empezó ya está fuera', () => {
    let game = giveTurn(start(), 0, 0);
    game = play(passTurn(game, 1), hit(0, -40), 2);
    game = passTurn(passTurn(game, 3), 4);
    expect([game.active, game.turn]).toEqual([2, 1]);
    game = passTurn(game, 5);
    expect([game.active, game.turn]).toEqual([1, 2]);
  });

  it('cada asiento gasta solo su propio tiempo, y nadie en pausa', () => {
    let game = giveTurn(start(), 0, 0);
    game = passTurn(game, 10_000);
    game = { ...game, clock: toggleClock(game.clock, 15_000) };
    game = { ...game, clock: toggleClock(game.clock, 60_000) };
    game = passTurn(game, 62_000);
    expect(seatTime(game, 0, 70_000)).toEqual({ game: 10_000, turn: 0 });
    expect(seatTime(game, 1, 70_000)).toEqual({ game: 7_000, turn: 0 });
    expect(seatTime(game, 3, 70_000)).toEqual({ game: 8_000, turn: 8_000 });
  });

  it('deshacer un pase devuelve el tiempo; deshacer una vida no lo regala', () => {
    let game = play(giveTurn(start(), 0, 0), hit(1, -1), 5_000);
    game = passTurn(game, 10_000);
    game = undo(game, 14_000);
    expect(seatTime(game, 0, 14_000)).toEqual({ game: 10_000, turn: 10_000 });
    expect(seatTime(game, 1, 14_000).game).toBe(0);
    game = undo(game, 20_000);
    expect(seatTime(game, 0, 20_000).game).toBe(16_000);
  });

  it('el reloj arranca con el primer turno y se puede pausar', () => {
    let game = giveTurn(start(), 2, 1000);
    expect(elapsedAt(game.clock, 61_000)).toBe(60_000);
    game = { ...game, clock: toggleClock(game.clock, 61_000) };
    expect(elapsedAt(game.clock, 999_000)).toBe(60_000);
    expect(elapsedAt(toggleClock(game.clock, 100_000), 105_000)).toBe(65_000);
  });
});

describe('guardar y reiniciar', () => {
  it('recupera la partida completa', () => {
    let game = giveTurn(start(), 0, 0);
    game = play(game, hit(1, -5), 10);
    const restored = restoreGame(JSON.parse(JSON.stringify(game)), 20);
    expect(restored).toEqual(game);
    expect(lives(undo(restored!, 100))[1]).toBe(40);
  });

  it('una partida guardada sin tiempos por jugador empieza a contarlos desde ahora', () => {
    const { spent: _spent, mark: _mark, ...old } = giveTurn(start(), 0, 0);
    void [_spent, _mark];
    const restored = restoreGame(JSON.parse(JSON.stringify(old)), 60_000)!;
    expect(seatTime(restored, 0, 65_000).game).toBe(5_000);
  });

  it('descarta lo que no entiende', () => {
    expect(restoreGame(null, 0)).toBeUndefined();
    expect(restoreGame({ counter: { players: 9 } }, 0)).toBeUndefined();
    const broken = { ...start(), log: [{ id: 'x' }], active: 8, turn: 3, layout: 'nada' };
    expect(restoreGame(broken, 0)).toMatchObject({ log: [], turn: 0, layout: 'sides' });
  });

  it('pausa el reloj si la app estuvo cerrada mucho tiempo', () => {
    const game = play(giveTurn(start(), 0, 0), hit(0, -1), 60_000);
    const restored = restoreGame(JSON.parse(JSON.stringify(game)), 86_400_000)!;
    expect(restored.clock).toEqual({ elapsed: 60_000 });
  });

  it('empezar otra vez conserva a la gente y borra lo demás', () => {
    let game = play(start(), (counter) => renameSeat(counter, 1, 'Luis'), 0);
    expect(hasStarted(game)).toBe(false);
    game = play(game, hit(1, -9), 0);
    expect(hasStarted(game)).toBe(true);
    const next = restartGame(game, 3, 30);
    expect(next.counter.seats.map(({ name, life }) => [name, life])).toEqual([
      [undefined, 30],
      ['Luis', 30],
      [undefined, 30],
    ]);
    expect(hasStarted(next)).toBe(false);
  });
});
