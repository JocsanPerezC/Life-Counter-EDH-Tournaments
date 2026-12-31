import { describe, expect, it } from 'vitest';
import { archiveGame, outcome } from '@/domain/archive';
import { FORMATS, knownFormat, modeOf, winnerCounts, type Format } from '@/domain/formats';
import {
  activeSeats,
  dealMode,
  formatDefaults,
  giveTurn,
  newGame,
  passTurn,
  play,
  playMode,
  restartGame,
  restoreGame,
  seatTime,
  setArchenemy,
  swapSeats,
  teamOf,
  undo,
  type Game,
} from '@/domain/game';
import {
  changeCommanderDamage,
  changeLife,
  everyoneLoses,
  freshCounter,
  renameSeat,
} from '@/domain/lifeCounter';
import {
  claim,
  currentBounty,
  currentPlane,
  lastScheme,
  planarOrder,
  planarRoll,
  reveal,
  shuffle,
  walk,
} from '@/domain/modes';
import { seatTournament, type TournamentDetail } from '@/domain/tournament';

const CARDS = ['uno', 'dos', 'tres', 'cuatro'];
const start = (format: Format, players = 4) =>
  dealMode(newGame(freshCounter(players, 40), 'sides', format), CARDS);
const lives = (game: Game) => game.counter.seats.map((seat) => seat.life);
const pass = (game: Game, times = 1) =>
  Array.from({ length: times }).reduce<Game>((current) => passTurn(current, 0), game);
const last = (max: number) => max;

describe('formatos', () => {
  it('reconoce los de EDH-Tournaments y juega normal los que no conoce', () => {
    expect([' cedh', 'ARCHENEMY', 'Pauper', undefined].map(knownFormat)).toEqual([
      'cEDH',
      'Archenemy',
      'Commander',
      'Commander',
    ]);
    expect(FORMATS.filter(modeOf)).toEqual(['Archenemy', 'Planechase', 'Bounty']);
    expect(winnerCounts('Planechase', 4)).toEqual([1]);
  });

  it('cada uno prepara la mesa', () => {
    expect(formatDefaults('Dual Commander', 5)).toMatchObject({ players: 2, startingLife: 20 });
    expect(formatDefaults('Dual Commander', 4)).toMatchObject({ players: 4 });
    expect(formatDefaults('Oathbreaker', 5)).toMatchObject({ players: 5, startingLife: 20 });
    expect(formatDefaults('Planechase', 3)).toMatchObject({ players: 3, startingLife: 40 });
  });

  it('la mesa del torneo trae el suyo', () => {
    const detail: TournamentDetail = {
      id: 't',
      name: 'Liga',
      freeTables: false,
      format: 'oathbreaker',
      tracksKills: false,
      tracksFirstBlood: false,
      winMethods: [],
      me: 'a',
      players: ['a', 'b', 'c'].map((id) => ({ id, name: id, hasAccount: true })),
      table: {
        podId: 'p',
        round: 1,
        number: 1,
        playerIds: ['a', 'b', 'c'],
        saved: false,
        reported: false,
      },
    };
    const game = seatTournament(detail, detail.table!, ['a', 'b', 'c'], 'yo', 'sides');
    expect(game).toMatchObject({ format: 'Oathbreaker', tournament: { format: 'oathbreaker' } });
    expect(lives(game)).toEqual([20, 20, 20]);
    expect(restartGame(game).tournament).toBeDefined();
    // En otro formato ya no es la mesa del torneo.
    expect(restartGame(game, 3, 40, 'Commander').tournament).toBeUndefined();
    const planar = seatTournament(
      { ...detail, format: 'Planechase' },
      detail.table!,
      ['a', 'b', 'c'],
      'yo',
      'sides',
    );
    expect(planar.setup?.kind).toBe('planechase');
  });

  it('una partida guardada antes de los formatos sigue siendo de Commander', () => {
    const { format: _format, ...old } = play(
      newGame(freshCounter(4, 40)),
      (c) => changeLife(c, 0, -3),
      0,
    );
    void _format;
    const game = restoreGame(old, 0)!;
    expect(game.format).toBe('Commander');
    expect(game.mode).toBeUndefined();
    expect(lives(game)[0]).toBe(37);
  });
});

describe('Planechase', () => {
  it('baraja sin perder cartas; empieza en un plano y limita los fenómenos', () => {
    expect(shuffle(CARDS, last)).toEqual(CARDS);
    expect(shuffle(CARDS, () => 1).sort()).toEqual([...CARDS].sort());
    const planes = Array.from({ length: 30 }, (_, index) => `plano ${index}`);
    const phenomena = Array.from({ length: 12 }, (_, index) => `fenómeno ${index}`);
    let seed = 7;
    const random = (max: number) => ((seed = (seed * 48271) % 2147483647) % max) + 1;
    for (let time = 0; time < 50; time++) {
      const order = planarOrder(planes, phenomena, 3, random);
      expect(order[0]).toMatch(/^plano/);
      expect(new Set(order).size).toBe(36);
    }
    expect(planarOrder([], phenomena, 3, random)).toEqual([]);
  });

  it('el dado tiene una cara de viajar, una de caos y cuatro vacías', () => {
    expect([1, 2, 3, 4, 5, 6].map(planarRoll)).toEqual([
      'walk',
      'blank',
      'blank',
      'blank',
      'blank',
      'chaos',
    ]);
  });

  it('viaja en orden, vuelve al inicio y se puede deshacer', () => {
    let game = start('Planechase');
    const travel = () => playMode(game, walk, 0, { kind: 'plane' });
    const plane = () => currentPlane(game.setup!, game.mode!);
    game = playMode(game, (mode) => ({ ...mode, counters: 2, roll: 'walk' }), 0, { kind: 'roll' });
    expect(plane()).toBe('uno');
    game = travel();
    expect(plane()).toBe('dos');
    expect(game.mode).toMatchObject({ counters: 0 });
    expect(game.mode).not.toHaveProperty('roll');
    game = undo(game, 0);
    expect(plane()).toBe('uno');
    expect(game.mode).toMatchObject({ counters: 2, roll: 'walk' });
    for (let time = 0; time < 4; time++) game = travel();
    expect(plane()).toBe('uno');
  });

  it('la tirada vuelve a ser gratis al pasar el turno', () => {
    let game = giveTurn(start('Planechase'), 0, 0);
    const roll = () =>
      playMode(game, (mode) => ({ ...mode, rolls: mode.rolls + 1, roll: 'blank' }), 0, {
        kind: 'roll',
      });
    game = roll();
    game = roll();
    expect(game.mode?.rolls).toBe(2);
    game = pass(game);
    expect(game.mode?.rolls).toBe(0);
    expect(game.mode?.roll).toBeUndefined();
    expect(undo(game, 0).mode?.rolls).toBe(2);
  });
});

describe('Archenemy', () => {
  const versus = (shared = true) => setArchenemy(start('Archenemy'), 3, shared);

  it('el villano y el equipo empiezan en 60, o cada quien con su vida', () => {
    expect(lives(start('Archenemy'))).toEqual([40, 40, 40, 40]);
    expect(lives(versus())).toEqual([60, 60, 60, 60]);
    expect(lives(versus(false))).toEqual([40, 40, 40, 60]);
  });

  it('el equipo comparte la vida y el historial la cuenta una vez', () => {
    let game = play(versus(), (counter) => changeLife(counter, 1, -3), 0);
    expect(lives(game)).toEqual([57, 57, 57, 60]);
    expect(game.log.at(-1)?.changes).toEqual([{ kind: 'team', delta: -3, from: 60, to: 57 }]);
    game = play(game, (counter) => changeLife(counter, 1, -2), 100);
    expect(game.log).toHaveLength(1);
    expect(game.log[0].changes).toEqual([{ kind: 'team', delta: -5, from: 60, to: 55 }]);
    // Si cada uno pierde 1, el equipo pierde 3.
    game = play(game, (counter) => everyoneLoses(counter, 1, 3), 5000);
    expect(lives(game)).toEqual([52, 52, 52, 60]);
    game = play(game, (counter) => changeLife(counter, 3, -4), 9000);
    expect(lives(game)).toEqual([52, 52, 52, 56]);
    expect(game.log.at(-1)?.changes).toEqual([
      { seat: 3, kind: 'life', delta: -4, from: 60, to: 56 },
    ]);
    game = undo(undo(game, 0), 0);
    expect(lives(game)).toEqual([55, 55, 55, 60]);
  });

  it('el daño de comandante también baja la vida del equipo, sin contarlo dos veces', () => {
    const game = play(versus(), (counter) => changeCommanderDamage(counter, 0, 3, 0, 5), 0);
    expect(lives(game)).toEqual([55, 55, 55, 60]);
    expect(game.log[0].changes).toEqual([
      { seat: 0, kind: 'commander', source: 3, delta: -5, from: 60, to: 55 },
    ]);
  });

  it('sin compartir, cada quien lleva la suya', () => {
    const game = play(versus(false), (counter) => changeLife(counter, 1, -3), 0);
    expect(lives(game)).toEqual([40, 37, 40, 60]);
  });

  it('revela sin repetir los que siguen en juego', () => {
    const { setup, mode } = versus();
    const ongoing = (card: string) => card === 'dos';
    let current = mode!;
    const seen: (string | undefined)[] = [];
    for (let time = 0; time < 5; time++) {
      current = reveal(setup!, current, ongoing);
      seen.push(lastScheme(setup!, current));
    }
    expect(seen).toEqual(['uno', 'dos', 'tres', 'cuatro', 'uno']);
    expect(lastScheme(setup!, reveal(setup!, current, ongoing))).toBe('tres');
    expect(current).toMatchObject({ ongoing: ['dos'], revealed: true });
    expect(lastScheme(setup!, mode!)).toBeUndefined();
  });

  it('el villano revela otra vez en su próximo turno', () => {
    let game = giveTurn(versus(), 3, 0);
    game = playMode(game, (mode, setup) => reveal(setup, mode, () => false), 0, { kind: 'scheme' });
    expect(game.mode?.revealed).toBe(true);
    game = pass(game, 2);
    expect([game.active, game.turn, game.mode?.revealed]).toEqual([3, 2, false]);
  });

  it('el equipo juega su turno junto; sin compartir, uno por uno', () => {
    let game = pass(giveTurn(versus(), 3, 0));
    expect(activeSeats(game)).toEqual([0, 1, 2]);
    expect([game.turn, pass(game).active]).toEqual([1, 3]);
    game = pass(giveTurn(versus(), 1, 0));
    expect([game.active, game.turn]).toEqual([3, 1]);
    expect([pass(game).turn, activeSeats(pass(game))]).toEqual([2, [0, 1, 2]]);
    game = giveTurn(versus(false), 3, 0);
    expect([pass(game, 3).turn, pass(game, 4).active, pass(game, 4).turn]).toEqual([1, 3, 2]);
    expect(activeSeats(pass(game))).toHaveLength(1);
    expect(teamOf(game, 0)).toEqual([0, 1, 2]);
    // El tiempo del equipo es uno solo.
    game = passTurn(giveTurn(versus(), 3, 0), 5000);
    expect([0, 1, 2, 3].map((seat) => seatTime(game, seat, 7000).game)).toEqual([
      2000, 2000, 2000, 5000,
    ]);
  });

  it('gana el villano o todos los demás', () => {
    const out = (game: Game, seat: number, by: number) =>
      play(game, (counter) => changeLife(counter, seat, -by), 0);
    expect(outcome(versus())).toBeUndefined();
    expect(outcome(out(versus(), 0, 60))).toEqual([3]);
    expect(outcome(out(versus(), 3, 60))).toEqual([0, 1, 2]);
    expect(outcome(out(versus(false), 0, 40))).toBeUndefined();
    const nobody = (game: Game) => play(game, (counter) => everyoneLoses(counter, 200), 0);
    expect(
      [versus(), versus(false), start('Commander')].map((game) => outcome(nobody(game))),
    ).toEqual(['draw', 'draw', 'draw']);
  });

  it('el villano sigue a la persona al cambiar de lugar, y se conserva en la revancha', () => {
    const named = {
      ...versus(),
      counter: renameSeat(versus().counter, 3, 'Marco'),
    };
    const moved = swapSeats(named, 3, 0);
    expect(moved.counter.seats[0].name).toBe('Marco');
    expect(moved.setup?.villain).toBe(0);
    const again = restartGame(moved);
    expect(again.setup).toMatchObject({ villain: 0, order: [] });
    expect(lives(again)).toEqual([60, 60, 60, 60]);
    // Con menos gente, el villano puede ya no estar.
    expect(restartGame(versus(), 3).setup).not.toHaveProperty('villain');
    expect(restartGame(versus(), 4, 40, 'Commander')).not.toHaveProperty('setup');
  });
});

describe('Bounty', () => {
  it('sale en el tercer turno de quien empezó y sube si nadie la cobra', () => {
    let game = giveTurn(start('Bounty'), 1, 0);
    game = pass(game, 7);
    expect([game.turn, game.mode?.level]).toEqual([2, 0]);
    game = pass(game);
    expect([game.turn, game.active, game.mode?.level]).toEqual([3, 1, 1]);
    expect(currentBounty(game.setup!, game.mode!)).toBe('uno');
    game = pass(game, 5);
    expect(game.mode?.level).toBe(4);
    game = playMode(game, (mode) => claim(mode, 2), 0, { kind: 'bounty', seat: 2 });
    expect(game.mode).toMatchObject({ level: 0, claims: [0, 0, 1, 0] });
    expect(currentBounty(game.setup!, game.mode!)).toBeUndefined();
    game = pass(game);
    expect(currentBounty(game.setup!, game.mode!)).toBe('dos');
    expect(game.mode?.level).toBe(1);
  });
});

describe('guardar', () => {
  it('vuelve igual después de cerrar la app', () => {
    for (const format of ['Planechase', 'Archenemy', 'Bounty'] as const) {
      let game = giveTurn(setArchenemy(start(format), 2, true), 0, 0);
      game = play(game, (counter) => changeLife(counter, 0, -7), 10);
      game = playMode(game, (mode, setup) => reveal(setup, mode, () => true), 20, {
        kind: 'scheme',
      });
      const back = restoreGame(JSON.parse(JSON.stringify(game)), 30)!;
      expect(back).toEqual(game);
      expect(undo(back, 40).mode).toEqual(undo(game, 40).mode);
    }
  });

  it('descarta lo que no entiende', () => {
    const game = { ...start('Archenemy'), setup: { kind: 'x', villain: 9, order: 'no' }, mode: 5 };
    expect(restoreGame(game, 0)).toMatchObject({
      setup: { kind: 'archenemy', order: [], shared: true },
      mode: { at: 0, claims: [0, 0, 0, 0] },
    });
  });

  it('la partida guardada dice en qué formato fue', () => {
    const saved = (format: Format) => archiveGame(start(format), { winners: [0] }, 0).event;
    expect([saved('Commander'), saved('Planechase')]).toEqual([undefined, 'Planechase']);
  });
});
