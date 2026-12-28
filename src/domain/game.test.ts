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
  toggleClock,
  undo,
} from '@/domain/game';
import {
  changeCommanderDamage,
  changeLife,
  everyoneLoses,
  freshCounter,
  renameSeat,
  setCommander,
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
    expect([game.active, game.turn]).toEqual([1, 2]);
    game = undo(game);
    expect([game.active, game.turn]).toEqual([0, 1]);
    game = undo(game);
    expect(lives(game)[1]).toBe(40);
    game = undo(game);
    expect([game.active, game.turn]).toEqual([undefined, 0]);
    expect(undo(game)).toBe(game);
  });

  it('deshacer conserva los nombres y comandantes puestos después', () => {
    let game = play(start(), hit(0, -5), 0);
    game = play(game, (counter) => renameSeat(counter, 0, 'Ana'), 10);
    game = play(game, (counter) => setCommander(counter, 0, { name: 'Atraxa' }), 20);
    expect(game.log).toHaveLength(1);
    game = undo(game);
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
    const back = rewindTo(game, game.log[0].id);
    expect(lives(back)).toEqual([39, 40, 40, 40]);
    expect(back.log).toHaveLength(1);
    expect(rewindTo(game, game.log[2].id)).toBe(game);
    expect(rewindTo(game, 99)).toBe(game);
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

  it('la pérdida de toda la mesa es una sola entrada y respeta a quien ya salió', () => {
    let game = play(start(), hit(3, -40), 0);
    game = play(game, (counter) => everyoneLoses(counter, 2, 0), 10);
    expect(lives(game)).toEqual([40, 38, 38, 0]);
    expect(game.log).toHaveLength(2);
    expect(lives(undo(game))).toEqual([40, 40, 40, 0]);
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
    expect(lives(undo(restored!))[1]).toBe(40);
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
