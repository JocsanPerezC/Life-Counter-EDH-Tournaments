/**
 * Mesa de un torneo de EDH-Tournaments: quiénes pueden jugarla, el resultado que lleva y el resumen
 * que se manda con él. El resultado cuenta cuando lo confirma quien organiza.
 */
import type { ArchivedGame, GameResult, Person } from '@/domain/archive';
import { knownFormat, startingLifeFor } from '@/domain/formats';
import { newGame, type Game } from '@/domain/game';
import { freshCounter, type SeatIdentity } from '@/domain/lifeCounter';
import { readRules, text, type Row, type TournamentRules } from '@/domain/official';
import type { WinMethod } from '@/domain/winMethods';

const rows = (value: unknown) => (Array.isArray(value) ? (value as Row[]) : []);

export interface Participant extends Person {
  id: string;
  hasAccount: boolean;
}
export interface TournamentDetail extends TournamentRules {
  id: string;
  name: string;
  me: string;
  /** Mesas libres: sin rondas, cada mesa se arma cuando hay gente. */
  freeTables: boolean;
  players: Participant[];
  /** La mesa que toca ahora. */
  table?: {
    podId: string;
    /** 0 en un torneo de mesas libres. */
    round: number;
    number: number;
    playerIds: string[];
    /** Quien organiza ya guardó el resultado. */
    saved: boolean;
    /** Ya se envió un resultado desde la app. */
    reported: boolean;
  };
}
/** Lee la respuesta de `get_my_tournament_table`. */
export function readTournament(data: unknown): TournamentDetail | undefined {
  const row = (data ?? {}) as Row;
  if (!text(row.id) || !text(row.me)) return undefined;
  const table = row.table as Row | null | undefined;
  // La base solo lo manda si ya conoce las mesas libres.
  const freeTables = row.freeTables === true;
  return {
    ...readRules(row),
    id: text(row.id),
    name: text(row.name),
    me: text(row.me),
    freeTables,
    players: rows(row.players).map((player) => {
      const image = text(player.commanderImage);
      return {
        id: text(player.id),
        name: text(player.name),
        hasAccount: player.hasAccount === true,
        ...(text(player.commander)
          ? {
              commander: {
                name: text(player.commander),
                ...(image.startsWith('https://') ? { image } : {}),
              },
            }
          : {}),
      };
    }),
    ...(table
      ? {
          table: {
            podId: text(table.podId),
            round: freeTables ? 0 : Number(table.round),
            number: Number(table.number),
            playerIds: (Array.isArray(table.playerIds) ? table.playerIds : []).map(String),
            saved: table.saved === true,
            reported: table.reported === true,
          },
        }
      : {}),
  };
}

/** Los de la mesa que toca, conmigo de primero. Quien ya se retiró del torneo llega sin nombre. */
export function tablePlayers({ me, players, table }: TournamentDetail): Participant[] {
  const ids = table?.playerIds ?? [];
  return [...ids.filter((id) => id === me), ...ids.filter((id) => id !== me)].map(
    (id) => players.find((player) => player.id === id) ?? { id, name: '', hasAccount: false },
  );
}

/** Partida nueva y oficial con los de la mesa, en los asientos que eligieron. */
export function seatTournament(
  detail: TournamentDetail,
  table: NonNullable<TournamentDetail['table']>,
  order: string[],
  account: string,
  layout: Game['layout'],
): Game {
  const people = tablePlayers(detail);
  const seats = order.map((player): SeatIdentity => {
    const { name, commander } = people.find(({ id }) => id === player) ?? {};
    return {
      ...(name ? { name } : {}),
      ...(commander ? { commander } : {}),
      partner: false,
      player,
    };
  });
  const { format, tracksKills, tracksFirstBlood, winMethods, name } = detail;
  const known = knownFormat(format);
  return {
    // Cada formato empieza con su vida y pone lo suyo en el centro.
    ...newGame(freshCounter(seats.length, startingLifeFor(known), seats), layout, known),
    tournament: {
      account,
      podId: table.podId,
      name,
      round: table.round,
      table: table.number,
      format,
      tracksKills,
      tracksFirstBlood,
      winMethods,
    },
  };
}

/** Tocar a alguien lo suma o lo quita; si ya no cabe otro, empieza de nuevo con esa persona. */
export function toggleWinner(winners: number[], seat: number, counts: number[]): number[] {
  if (winners.includes(seat))
    return Math.max(...counts) === 1 ? winners : winners.filter((winner) => winner !== seat);
  return [...(winners.length < Math.max(...counts) ? winners : []), seat].sort((a, b) => a - b);
}

/** Kills posibles en una mesa: como mucho, eliminar a todos los demás. */
export const maxKills = (players: number) => players - 1;

/** Lo que se anota al terminar; los puntos, kills y primera sangre son del torneo. */
export interface ResultDraft {
  /** Vacío: falta elegir; `draw`: empate de toda la mesa. */
  winners: number[] | 'draw';
  method?: WinMethod;
  points: number[];
  kills: number[];
  firstBlood?: number;
}
export const emptyDraft = (players: number): ResultDraft => ({
  winners: [],
  points: Array.from({ length: players }, () => 0),
  kills: Array.from({ length: players }, () => 0),
});
export const isComplete = ({ winners }: ResultDraft, counts: number[]) =>
  winners === 'draw' || counts.includes(winners.length);

/** Quién ganó, para guardarlo en el celular. */
export const gameResult = ({ winners, method }: ResultDraft): GameResult =>
  winners === 'draw' ? { winners: [] } : { winners, ...(method ? { method } : {}) };

/** El resultado como lo recibe `send_table_report`: uno por asiento y solo lo que lleva el torneo. */
export const reportResults = (rules: TournamentRules, players: string[], draft: ResultDraft) =>
  players.map((playerId, seat) => {
    const { winners, method } = draft;
    const won = winners !== 'draw' && winners.includes(seat);
    return {
      playerId,
      points: draft.points[seat],
      kills: rules.tracksKills ? draft.kills[seat] : 0,
      firstBlood: rules.tracksFirstBlood && draft.firstBlood === seat,
      outcome: winners === 'draw' ? 'draw' : won ? 'win' : 'loss',
      ...(won && method && rules.winMethods.includes(method) ? { winMethod: method } : {}),
    };
  });

const seconds = (milliseconds: number) => Math.round(milliseconds / 1000);

/** Resumen de la partida para las estadísticas de cada quien; pesa cerca de 1 KB. */
export const buildSummary = (game: ArchivedGame, players: string[]) => ({
  duration: seconds(game.duration),
  turns: game.turns,
  startingLife: game.startingLife,
  ...(game.first === undefined ? {} : { first: players[game.first] }),
  players: game.players.map(({ life, mulligans, time, out, commander }, seat) => ({
    id: players[seat],
    life,
    mulligans: mulligans ?? 0,
    ...(time === undefined ? {} : { time: seconds(time) }),
    ...(out ? { out } : {}),
    ...(commander ? { commander: commander.name } : {}),
  })),
  lives: game.lives,
});
