/** Partidas terminadas: qué se guarda de cada una y las estadísticas que salen de ahí. */
import { elapsedAt, seatTime, type Game } from '@/domain/game';
import type { WinMethod } from '@/domain/winMethods';
import { outReason, type Commander, type OutReason } from '@/domain/lifeCounter';

export interface ArchivedPlayer {
  name?: string;
  commander?: Commander;
  life: number;
  /** Sin definir si se quedó con la primera mano. */
  mulligans?: number;
  out?: OutReason;
  /** Tiempo que usó en sus turnos, si se llevaron. */
  time?: number;
}

export interface ArchivedGame {
  id: string;
  endedAt: number;
  duration: number;
  turns: number;
  startingLife: number;
  players: ArchivedPlayer[];
  /** Asiento que ganó; sin definir, fue empate. */
  winner?: number;
  /** Todos los que ganaron, cuando fue más de uno (parejas o contra un archienemigo). */
  winners?: number[];
  method?: WinMethod;
  first?: number;
  event?: string;
  /** Vida de cada asiento en cada momento de la partida. */
  lives: number[][];
}

/** Quiénes ganaron (nadie, si fue empate) y cómo. */
export interface GameResult {
  winners: number[];
  method?: WinMethod;
}

const ARCHIVE_LIMIT = 200;
/** Puntos de la gráfica: suficientes para un celular sin llenar el almacenamiento. */
const SERIES_LIMIT = 60;

/** El único asiento que sigue en juego, si los demás ya salieron. */
export function survivor(game: Game): number | undefined {
  const alive = game.counter.seats.flatMap((seat, index) => (outReason(seat) ? [] : [index]));
  return alive.length === 1 ? alive[0] : undefined;
}

/**
 * Cómo terminó, si ya no queda duda: gana el último en pie o, en Archenemy, el lado que queda. Con
 * todos fuera es empate.
 */
export function outcome(game: Game): number[] | 'draw' | undefined {
  const { counter, setup } = game;
  const villain = setup?.villain;
  const isOut = (seat: number) => outReason(counter.seats[seat]) !== undefined;
  if (counter.seats.every((_, seat) => isOut(seat))) return 'draw';
  if (villain === undefined) {
    const last = survivor(game);
    return last === undefined ? undefined : [last];
  }
  const heroes = counter.seats.flatMap((_, index) => (index === villain ? [] : [index]));
  if (isOut(villain)) return heroes;
  return heroes.every(isOut) ? [villain] : undefined;
}

/** Forma de victoria que sugieren las salidas; solo cuando no hay duda. */
export function suggestMethod(game: Game): WinMethod | undefined {
  const reasons = new Set(
    game.counter.seats.flatMap((seat) => {
      const reason = outReason(seat);
      return reason ? [reason] : [];
    }),
  );
  if (reasons.size !== 1) return undefined;
  if (reasons.has('commander')) return 'commanderDamage';
  return reasons.has('poison') ? 'poison' : undefined;
}

/** Vida de cada asiento a lo largo de la partida, de la salida al final. */
export function lifeSeries(game: Game): number[][] {
  const moments = [
    ...game.log.filter((entry) => entry.changes.length).map((entry) => entry.before.counter),
    game.counter,
  ].map((counter) => counter.seats.map((seat) => seat.life));
  const distinct = moments.filter(
    (lives, index) => index === 0 || lives.some((life, seat) => life !== moments[index - 1][seat]),
  );
  if (distinct.length <= SERIES_LIMIT) return distinct;
  // Recorta de forma pareja y siempre conserva el inicio y el final.
  const step = (distinct.length - 1) / (SERIES_LIMIT - 1);
  return Array.from({ length: SERIES_LIMIT }, (_, index) => distinct[Math.round(index * step)]);
}

export function archiveGame(
  game: Game,
  { winners, method }: GameResult,
  now: number,
  event = game.event ?? (game.format === 'Commander' ? undefined : game.format),
): ArchivedGame {
  const { counter } = game;
  return {
    id: `${now}-${counter.players}`,
    endedAt: now,
    duration: elapsedAt(game.clock, now),
    turns: game.turn,
    startingLife: counter.startingLife,
    players: counter.seats.map((seat, index) => {
      const out = outReason(seat);
      return {
        ...(seat.name ? { name: seat.name } : {}),
        ...(seat.commander ? { commander: seat.commander } : {}),
        life: seat.life,
        ...(seat.mulligans ? { mulligans: seat.mulligans } : {}),
        ...(out ? { out } : {}),
        ...(game.turn > 0 ? { time: seatTime(game, index, now).game } : {}),
      };
    }),
    ...(winners.length ? { winner: winners[0] } : {}),
    ...(winners.length > 1 ? { winners } : {}),
    ...(winners.length && method ? { method } : {}),
    ...(game.first === undefined ? {} : { first: game.first }),
    ...(event ? { event } : {}),
    lives: lifeSeries(game),
  };
}

/** Asientos que ganaron; vacío si fue empate. */
export const winnersOf = ({ winner, winners }: ArchivedGame) =>
  Array.isArray(winners) ? winners : winner === undefined ? [] : [winner];

export const addToArchive = (archive: ArchivedGame[], game: ArchivedGame) =>
  [game, ...archive].slice(0, ARCHIVE_LIMIT);

export function restoreArchive(saved: unknown): ArchivedGame[] {
  if (!Array.isArray(saved)) return [];
  return (saved as ArchivedGame[]).filter(
    (game) =>
      typeof game?.id === 'string' &&
      Number.isFinite(game.endedAt) &&
      Number.isFinite(game.duration) &&
      Array.isArray(game.players) &&
      game.players.every((player) => player && Number.isFinite(player.life)) &&
      Array.isArray(game.lives) &&
      game.lives.every((lives) => Array.isArray(lives) && lives.length === game.players.length),
  );
}

export interface Tally {
  key: string;
  games: number;
  wins: number;
  /** Arte del comandante, o el último comandante que jugó esa persona. */
  commander?: Commander;
}

/** Partidas y victorias por persona o por comandante; primero quien más ganó. */
export function tally(archive: ArchivedGame[], by: 'name' | 'commander'): Tally[] {
  const rows = new Map<string, Tally>();
  // El archivo va de la más reciente a la más vieja: se queda el primer comandante visto.
  for (const game of archive)
    game.players.forEach((player, seat) => {
      const key = by === 'name' ? player.name : player.commander?.name;
      if (!key) return;
      const row = rows.get(key) ?? { key, games: 0, wins: 0 };
      row.games += 1;
      if (winnersOf(game).includes(seat)) row.wins += 1;
      row.commander ??= player.commander;
      rows.set(key, row);
    });
  return [...rows.values()].sort(
    (a, b) => b.wins - a.wins || b.wins / b.games - a.wins / a.games || a.key.localeCompare(b.key),
  );
}

export interface Person {
  name: string;
  commander?: Commander;
}

/** Con quién se ha jugado, de lo más reciente a lo más viejo. */
export function knownPeople(archive: ArchivedGame[]): Person[] {
  const people = new Map<string, Person>();
  for (const { players } of archive)
    for (const { name, commander } of players) {
      if (!name) continue;
      const known = people.get(name);
      if (!known) people.set(name, { name, ...(commander ? { commander } : {}) });
      else if (!known.commander && commander) known.commander = commander;
    }
  return [...people.values()];
}

/** Cuántas veces ganó quien jugó primero, entre las partidas donde se sabe. */
export function firstPlayerWins(archive: ArchivedGame[]) {
  const known = archive.filter((game) => game.first !== undefined && game.winner !== undefined);
  return {
    games: known.length,
    wins: known.filter((game) => winnersOf(game).includes(game.first ?? -1)).length,
  };
}
