import { describe, expect, it } from 'vitest';
import { archiveGame, tally, winnersOf } from '@/domain/archive';
import { winnerCounts } from '@/domain/formats';
import {
  giveTurn,
  leaveTournament,
  play,
  rematch,
  restartGame,
  restoreGame,
  undo,
} from '@/domain/game';
import { changeCount, changeLife, setCommander, swapPeople } from '@/domain/lifeCounter';
import {
  nextReport,
  queueReport,
  restoreReports,
  settleReport,
  type TableReport,
} from '@/domain/report';
import {
  buildSummary,
  emptyDraft,
  gameResult,
  isComplete,
  readTournament,
  reportResults,
  seatTournament,
  tablePlayers,
  toggleWinner,
  type ResultDraft,
  type TournamentDetail,
} from '@/domain/tournament';

const player = (id: string, hasAccount = true) => ({ id, name: `Jugador ${id}`, hasAccount });
const answer = {
  id: 't',
  name: 'Liga',
  format: 'Commander',
  tracksKills: true,
  tracksFirstBlood: true,
  winMethods: ['combo', 'inventada'],
  me: 'c',
  players: [
    player('a', false),
    player('b', false),
    { ...player('c'), commander: 'Atraxa', commanderImage: 'https://x/a.jpg' },
    { ...player('d'), commander: null, commanderImage: null },
  ],
  table: {
    podId: 'pod',
    round: 2,
    number: 1,
    playerIds: ['a', 'c', 'd'],
    saved: false,
    reported: false,
  },
};
const detail = readTournament(answer) as TournamentDetail;
const table = ['a', 'c', 'd'];
const official = () => seatTournament(detail, detail.table!, ['c', 'a', 'd'], 'yo', 'sides');
const saved = <T>(value: T): T => JSON.parse(JSON.stringify(value));

describe('la mesa del torneo', () => {
  it('en mesas libres no hay ronda; una base que no las conoce sigue por rondas', () => {
    const free = readTournament({ ...answer, freeTables: true }) as TournamentDetail;
    expect(free).toMatchObject({ freeTables: true, table: { round: 0, number: 1 } });
    expect(detail).toMatchObject({ freeTables: false, table: { round: 2 } });
    const game = seatTournament(free, free.table!, ['c', 'a', 'd'], 'yo', 'sides');
    expect(game.tournament).toMatchObject({ round: 0, table: 1 });
  });

  it('ofrece solo a los de la mesa, conmigo de primero', () => {
    expect(detail.winMethods).toEqual(['combo']);
    expect(tablePlayers(detail).map(({ id }) => id)).toEqual(['c', 'a', 'd']);
    // Quien se retiró sigue en la mesa, aunque ya no esté entre los participantes.
    const gone = { ...detail, players: detail.players.filter(({ id }) => id !== 'a') };
    expect(tablePlayers(gone).map(({ name }) => name)).toEqual(['Jugador c', '', 'Jugador d']);
    const early = readTournament({ ...answer, table: null }) as TournamentDetail;
    expect(tablePlayers(early)).toEqual([]);
    expect(readTournament(null)).toBeUndefined();
  });

  it('sienta a cada quien donde eligió, con su comandante', () => {
    const game = seatTournament(detail, detail.table!, ['a', 'd', 'c'], 'yo', 'sides');
    expect(game.tournament).toMatchObject({ account: 'yo', podId: 'pod', round: 2, table: 1 });
    expect(game.counter.seats.map((seat) => seat.player)).toEqual(['a', 'd', 'c']);
    expect(game.counter.seats[2].commander).toEqual({ name: 'Atraxa', image: 'https://x/a.jpg' });
  });

  it('sigue siendo oficial al cambiar de lugar, deshacer, reiniciar y volver a abrir', () => {
    let game = official();
    game = { ...game, counter: swapPeople(game.counter, 0, 2) };
    game = play(game, (counter) => changeLife(counter, 1, -3), 0);
    game = play(game, (counter) => setCommander(counter, 1, { name: 'Krenko' }), 10);
    const reopened = restoreGame(saved(game), 20);
    expect(reopened?.tournament).toEqual(game.tournament);
    const players = (value = game) => value.counter.seats.map((seat) => seat.player);
    expect(players(reopened)).toEqual(['d', 'a', 'c']);
    expect(players(undo(reopened!, 30))).toEqual(['d', 'a', 'c']);
    const again = restartGame(game);
    expect([again.tournament?.podId, players(again)]).toEqual(['pod', ['d', 'a', 'c']]);
  });

  it('deja de serlo con otra cantidad de jugadores, en la revancha o al salir', () => {
    const game = play(official(), (counter) => changeLife(counter, 0, -3), 0);
    for (const next of [restartGame(game, 4), rematch(game), leaveTournament(game)]) {
      expect(next.tournament).toBeUndefined();
      expect(next.counter.seats.some((seat) => seat.player)).toBe(false);
      expect(next.counter.seats[0].name).toBe('Jugador c');
    }
    expect(leaveTournament(game).counter.seats[0].life).toBe(37);
    // Sin saber quién es cada quien, no se puede enviar.
    const broken = saved(game);
    delete broken.counter.seats[1].player;
    expect(restoreGame(broken, 1)?.tournament).toBeUndefined();
  });
});

describe('el resultado', () => {
  it('cuántos ganan depende del formato', () => {
    expect(winnerCounts(undefined, 4)).toEqual([1]);
    expect(winnerCounts('dual commander', 4)).toEqual([2]);
    expect(winnerCounts('Dual Commander', 2)).toEqual([1]);
    expect(winnerCounts('Archenemy', 4)).toEqual([1, 3]);
    expect(toggleWinner([0], 2, [1])).toEqual([2]);
    expect(toggleWinner([0], 0, [1])).toEqual([0]);
    expect(toggleWinner([2], 0, [2])).toEqual([0, 2]);
    expect(toggleWinner([0, 2], 1, [2])).toEqual([1]);
    expect(toggleWinner([0, 2], 2, [2])).toEqual([0]);
    const draft = (winners: ResultDraft['winners']) => ({ ...emptyDraft(4), winners });
    expect([[], [0], [0, 1], [0, 1, 2]].map((list) => isComplete(draft(list), [1, 3]))).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect(isComplete(draft('draw'), [2])).toBe(true);
  });

  it('manda solo lo que lleva el torneo', () => {
    const draft: ResultDraft = {
      winners: [1],
      method: 'combo',
      points: [0, 3, 1],
      kills: [0, 2, 0],
      firstBlood: 1,
    };
    expect(reportResults(detail, table, draft)[1]).toEqual({
      playerId: 'c',
      points: 3,
      kills: 2,
      firstBlood: true,
      outcome: 'win',
      winMethod: 'combo',
    });
    const plain = {
      ...detail,
      tracksKills: false,
      tracksFirstBlood: false,
      winMethods: [],
    };
    expect(reportResults(plain, table, draft)[1]).toEqual({
      playerId: 'c',
      points: 3,
      kills: 0,
      firstBlood: false,
      outcome: 'win',
    });
    const draw = reportResults(detail, table, { ...draft, winners: 'draw' });
    expect(draw.map(({ outcome }) => outcome)).toEqual(['draw', 'draw', 'draw']);
    expect(draw.some((result) => 'winMethod' in result)).toBe(false);
    expect(gameResult({ ...draft, winners: 'draw' })).toEqual({ winners: [] });
  });

  it('resume la partida sin pasarse de peso', () => {
    let game = giveTurn(official(), 1, 0);
    game = play(game, (counter) => changeCount(counter, 0, 'mulligans', 2), 0);
    for (let step = 0; step < 400; step++)
      game = play(game, (counter) => changeLife(counter, step % 3, step % 2 ? -7 : 5), step * 4000);
    const archived = archiveGame(game, { winners: [0, 2] }, 1_800_000, 'Liga · Ronda 2, mesa 1');
    const summary = buildSummary(archived, ['c', 'a', 'd']);
    expect(summary).toMatchObject({ duration: 1800, turns: 1, startingLife: 40, first: 'a' });
    expect(summary.players[0]).toMatchObject({
      id: 'c',
      mulligans: 2,
      time: 0,
      commander: 'Atraxa',
    });
    expect(summary.players[1].time).toBe(1800);
    expect(summary.lives.length).toBeLessThanOrEqual(60);
    expect(JSON.stringify(summary).length).toBeLessThan(5000);
    // Ganaron dos: las dos victorias cuentan en el celular.
    expect(winnersOf(archived)).toEqual([0, 2]);
    expect(tally([archived], 'name').map(({ wins }) => wins)).toEqual([1, 1, 0]);
  });
});

describe('los envíos', () => {
  const report = (podId: string, account = 'yo'): Omit<TableReport, 'revision' | 'status'> => {
    const game = official();
    const archived = archiveGame(game, { winners: [0] }, 1000);
    return {
      table: { ...game.tournament!, podId, account },
      seats: ['c', 'a', 'd'].map((id) => ({ player: id, name: id })),
      draft: { ...emptyDraft(3), winners: [0] },
      summary: buildSummary(archived, ['c', 'a', 'd']),
      finishedAt: 1000,
    };
  };

  it('salen del más viejo al más nuevo y solo con la cuenta que cargó la mesa', () => {
    let reports = queueReport(queueReport([], report('uno')), report('dos'));
    reports = queueReport(reports, report('ajena', 'otra'));
    expect(nextReport(reports, 'yo')?.table.podId).toBe('uno');
    reports = settleReport(reports, nextReport(reports, 'yo')!, 'updated');
    expect(nextReport(reports, 'yo')?.table.podId).toBe('dos');
    reports = settleReport(reports, nextReport(reports, 'yo')!, 'closed');
    expect(nextReport(reports, 'yo')).toBeUndefined();
    expect(reports.map(({ status }) => status)).toEqual(['waiting', 'closed', 'sent']);
  });

  it('una respuesta vieja no marca como enviada la corrección', () => {
    const first = queueReport([], report('uno'));
    const corrected = queueReport(first, report('uno'));
    expect(corrected).toHaveLength(1);
    expect(settleReport(corrected, first[0], 'sent')[0].status).toBe('waiting');
    expect(settleReport(corrected, corrected[0], 'sent')[0].status).toBe('sent');
  });

  it('sobreviven a cerrar la app y descartan lo que no se entiende', () => {
    const reports = queueReport([], report('uno'));
    expect(restoreReports(saved(reports))).toEqual(reports);
    expect(restoreReports([null, {}, { ...saved(reports[0]), draft: {} }])).toEqual([]);
    expect(restoreReports(null)).toEqual([]);
  });
});
