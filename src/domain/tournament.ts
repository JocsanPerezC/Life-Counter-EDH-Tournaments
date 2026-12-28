/**
 * Mesa de un torneo de EDH-Tournaments: quiénes pueden jugarla, el resultado que lleva y el resumen
 * que se manda con él. El resultado cuenta cuando lo confirma quien organiza.
 */
import type { ArchivedGame, GameResult, Person } from '@/domain/archive';
import { newGame, type Game } from '@/domain/game';
import { PLAYER_OPTIONS, freshCounter, type SeatIdentity } from '@/domain/lifeCounter';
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
  players: Participant[];
  /** La mesa que toca en la ronda en juego. */
  table?: {
    podId: string;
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
  return {
    ...readRules(row),
    id: text(row.id),
    name: text(row.name),
    me: text(row.me),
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
            round: Number(table.round),
            number: Number(table.number),
            playerIds: (Array.isArray(table.playerIds) ? table.playerIds : []).map(String),
            saved: table.saved === true,
            reported: table.reported === true,
          },
        }
      : {}),
  };
}

/** A quién se puede sentar: los de mi mesa, conmigo de primero, y los demás que tienen cuenta. */
export function candidates({ me, players, table }: TournamentDetail) {
  const mine = table?.playerIds ?? [me];
  const own = players.filter(({ id }) => mine.includes(id));
  return {
    table: [...own.filter(({ id }) => id === me), ...own.filter(({ id }) => id !== me)],
    others: players.filter(({ id, hasAccount }) => hasAccount && !mine.includes(id)),
  };
}

export const canSeat = (count: number) => PLAYER_OPTIONS.includes(count as 2);

/** Por qué una partida con esas personas no se puede enviar; sin definir, es la mesa oficial. */
export function unofficialReason(
  { table }: TournamentDetail,
  chosen: string[],
): 'noTable' | 'saved' | 'otherPlayers' | undefined {
  if (!table) return 'noTable';
  const same =
    chosen.length === table.playerIds.length && table.playerIds.every((id) => chosen.includes(id));
  if (!same) return 'otherPlayers';
  return table.saved ? 'saved' : undefined;
}

/** Partida nueva con las personas elegidas; si son las de la mesa que toca, queda como oficial. */
export function seatTournament(
  detail: TournamentDetail,
  chosen: string[],
  account: string,
  layout: Game['layout'],
): Game {
  const { table: mine, others } = candidates(detail);
  const people = [...mine, ...others].filter(({ id }) => chosen.includes(id));
  const { table } = detail;
  const official = table && !unofficialReason(detail, chosen) ? table : undefined;
  const seats = people.map(({ id, name, commander }): SeatIdentity => ({
    name,
    ...(commander ? { commander } : {}),
    partner: false,
    ...(official ? { player: id } : {}),
  }));
  const { format, tracksKills, tracksFirstBlood, winMethods, name } = detail;
  return {
    ...newGame(freshCounter(people.length, 40, seats), layout),
    ...(official
      ? {
          tournament: {
            account,
            podId: official.podId,
            name,
            round: official.round,
            table: official.number,
            format,
            tracksKills,
            tracksFirstBlood,
            winMethods,
          },
        }
      : { event: name }),
  };
}

/**
 * Cuántas personas pueden ganar, igual que en EDH-Tournaments (src/domain/formats.ts): dos en una
 * mesa de 4 de Dual Commander, uno o todos menos uno en Archenemy, y uno en lo demás.
 */
export function winnerCounts(format: string | undefined, players: number): number[] {
  const name = format?.trim().toLowerCase();
  if (name === 'dual commander' && players === 4) return [2];
  if (name === 'archenemy' && players > 2) return [1, players - 1];
  return [1];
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
