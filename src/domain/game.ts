/**
 * Partida en curso: la mesa, los turnos, el reloj y el historial que permite deshacer.
 * Lógica pura: la hora siempre llega como argumento.
 */
import { layoutsFor, turnOrder, type Layout } from '@/domain/layouts';
import {
  TAX_STEP,
  freshCounter,
  identity,
  outReason,
  restoreCounter,
  type CounterState,
} from '@/domain/lifeCounter';
import { restoreOfficial, type OfficialTable } from '@/domain/official';

export type ChangeKind =
  | 'life'
  | 'mulligans'
  | 'commander'
  | 'poison'
  | 'energy'
  | 'experience'
  | 'rad'
  | 'tax'
  | 'monarch'
  | 'initiative'
  | 'blessing'
  | 'extra'
  | 'daytime';

export interface Change {
  /** Sin definir en lo que es de toda la mesa: el día y la noche. */
  seat?: number;
  kind: ChangeKind;
  /** Nombre del contador propio. */
  name?: string;
  /** Asiento dueño del comandante que hizo el daño. */
  source?: number;
  delta: number;
  /** Valor antes y después; en el daño de comandante, la vida; 1 es de día y 2 de noche. */
  from: number;
  to: number;
}

interface Moment {
  /** La mesa sin nombres ni comandantes: deshacer no los toca. */
  counter: CounterState;
  /** Vuelta de la mesa: sube cuando el turno regresa a quien empezó. */
  turn: number;
  active?: number;
}

/** Tiempo de cada asiento, medido sobre el reloj de la mesa: en pausa, nadie gasta. */
interface SeatTimes {
  /** Lo que llevaba cada asiento al empezar el turno actual. */
  spent: number[];
  /** Lo que marcaba el reloj de la mesa al empezar el turno actual. */
  mark: number;
}

export interface LogEntry {
  id: number;
  at: number;
  turn: number;
  active?: number;
  /** Vacío cuando la entrada es un cambio de turno. */
  changes: Change[];
  before: Moment;
  /** Los tiempos de antes; falta en partidas guardadas con una versión vieja. */
  times?: SeatTimes & { elapsed: number };
}

export interface Clock {
  elapsed: number;
  /** Desde cuándo corre; sin definir, está en pausa. */
  since?: number;
}

export interface Game extends Moment, SeatTimes {
  layout: Layout;
  clock: Clock;
  /** Quién jugó el primer turno. */
  first?: number;
  /** Torneo en el que se juega, cuando no es la mesa oficial. */
  event?: string;
  /** Mesa oficial: al terminar, su resultado se envía a quien organiza. */
  tournament?: OfficialTable;
  log: LogEntry[];
}

/** Los toques seguidos sobre lo mismo se juntan en una sola entrada del historial. */
const MERGE_WINDOW = 2500;
const LOG_LIMIT = 300;
/** Si la app se cerró más tiempo que esto, el reloj vuelve en pausa donde iba. */
const STALE_CLOCK = 2 * 60 * 60 * 1000;

export function newGame(counter: CounterState, layout: Layout = 'sides'): Game {
  const valid = layoutsFor(counter.players).includes(layout);
  return {
    counter,
    layout: valid ? layout : 'sides',
    turn: 0,
    spent: counter.seats.map(() => 0),
    mark: 0,
    clock: { elapsed: 0 },
    log: [],
  };
}

/** La misma mesa sin el torneo: nombres, comandantes y vidas quedan igual. */
export function leaveTournament({ tournament: _tournament, event: _event, ...game }: Game): Game {
  void _tournament;
  void _event;
  const seats = game.counter.seats.map(({ player: _player, ...seat }) => {
    void _player;
    return seat;
  });
  return { ...game, counter: { ...game.counter, seats } };
}

/** Empieza de nuevo con la misma gente. Con otra cantidad de jugadores deja de ser la del torneo. */
export function restartGame(
  game: Game,
  players = game.counter.players,
  startingLife = game.counter.startingLife,
): Game {
  const { counter, layout, tournament, event } =
    players === game.counter.players ? game : leaveTournament(game);
  return {
    ...newGame(freshCounter(players, startingLife, counter.seats.map(identity)), layout),
    ...(event ? { event } : {}),
    ...(tournament ? { tournament } : {}),
  };
}

/** Otra partida después de terminar: ya no es la del torneo. */
export const rematch = (game: Game): Game => restartGame(leaveTournament(game));

export const hasStarted = ({ log, turn, clock }: Game) =>
  log.length > 0 || turn > 0 || clock.since !== undefined || clock.elapsed > 0;

function moment({ counter, turn, active }: Game): Moment {
  const seats = counter.seats.map(
    ({ name: _name, commander: _commander, player: _player, ...seat }) => {
      void _name;
      void _commander;
      void _player;
      return seat;
    },
  );
  return { counter: { ...counter, seats }, turn, ...(active === undefined ? {} : { active }) };
}

const DAYTIMES = [undefined, 'day', 'night'];

/** Qué cambió entre dos estados de la misma mesa. */
export function compare(before: CounterState, after: CounterState): Change[] {
  const changes: Change[] = [];
  after.seats.forEach((seat, index) => {
    const old = before.seats[index];
    let explained = 0;
    seat.damage.forEach((pair, source) => {
      const delta = pair[0] + pair[1] - old.damage[source][0] - old.damage[source][1];
      if (!delta) return;
      explained -= delta;
      changes.push({
        seat: index,
        kind: 'commander',
        source,
        delta: -delta,
        from: old.life,
        to: seat.life,
      });
    });
    const add = (kind: ChangeKind, from: number, to: number) => {
      if (from !== to) changes.push({ seat: index, kind, delta: to - from, from, to });
    };
    add('life', old.life + explained, seat.life);
    add('mulligans', old.mulligans ?? 0, seat.mulligans);
    for (const kind of ['poison', 'energy', 'experience', 'rad'] as const)
      add(kind, old[kind], seat[kind]);
    const tax = (casts: [number, number]) => (casts[0] + casts[1]) * TAX_STEP;
    add('tax', tax(old.casts), tax(seat.casts));
    for (const kind of ['monarch', 'initiative'] as const)
      add(kind, Number(before[kind] === index), Number(after[kind] === index));
    add('blessing', Number(old.blessing ?? false), Number(seat.blessing));
    // Las partidas guardadas con una versión vieja no traen contadores propios.
    const extras = [old.extras ?? [], seat.extras];
    for (const name of new Set(extras.flat().map((extra) => extra.name))) {
      const [from, to] = extras.map(
        (list) => list.find((extra) => extra.name === name)?.value ?? 0,
      );
      if (from !== to)
        changes.push({ seat: index, kind: 'extra', name, delta: to - from, from, to });
    }
  });
  const from = DAYTIMES.indexOf(before.daytime);
  const to = DAYTIMES.indexOf(after.daytime);
  if (from !== to) changes.push({ kind: 'daytime', delta: to - from, from, to });
  return changes;
}

const signature = (changes: Change[]) =>
  changes
    .map(({ seat, kind, source, name }) => `${seat}:${kind}:${source ?? ''}:${name ?? ''}`)
    .sort()
    .join('|');

function record(game: Game, now: number, changes: Change[]): LogEntry[] {
  const entry: LogEntry = {
    id: (game.log.at(-1)?.id ?? 0) + 1,
    at: now,
    turn: game.turn,
    ...(game.active === undefined ? {} : { active: game.active }),
    changes,
    before: moment(game),
    times: { spent: game.spent, mark: game.mark, elapsed: elapsedAt(game.clock, now) },
  };
  return [...game.log, entry].slice(-LOG_LIMIT);
}

/** Aplica un cambio de la mesa y lo anota en el historial. */
export function play(
  game: Game,
  change: (counter: CounterState) => CounterState,
  now: number,
): Game {
  const counter = change(game.counter);
  const changes = compare(game.counter, counter);
  if (!changes.length) return { ...game, counter };
  const last = game.log.at(-1);
  if (
    last?.changes.length &&
    now - last.at <= MERGE_WINDOW &&
    signature(last.changes) === signature(changes)
  ) {
    const merged = compare(last.before.counter, counter);
    const rest = game.log.slice(0, -1);
    return {
      ...game,
      counter,
      // Subir y bajar lo mismo se cancela: no queda nada que anotar.
      log: merged.length ? [...rest, { ...last, at: now, changes: merged }] : rest,
    };
  }
  return { ...game, counter, log: record(game, now, changes) };
}

/** Anota el tiempo de quien tenía el turno y empieza a contar el del siguiente. */
function settle(game: Game, now: number): SeatTimes {
  const elapsed = elapsedAt(game.clock, now);
  const running = Math.max(0, elapsed - game.mark);
  return {
    spent: game.spent.map((time, seat) => (seat === game.active ? time + running : time)),
    mark: elapsed,
  };
}

function restoreMoment(
  game: Game,
  { before: { counter, turn, active }, times }: LogEntry,
  log: LogEntry[],
  now: number,
): Game {
  // En el mismo turno el tiempo sigue corriendo; si cambia, cada quien recupera el que tenía.
  const sameTurn = turn === game.turn && active === game.active;
  const restored = times
    ? { spent: times.spent, mark: elapsedAt(game.clock, now) - (times.elapsed - times.mark) }
    : settle(game, now);
  const seats = counter.seats.map((seat, index) => ({
    ...seat,
    // Una entrada guardada con una versión vieja no los trae.
    mulligans: seat.mulligans ?? 0,
    extras: seat.extras ?? [],
    blessing: seat.blessing ?? false,
    ...identity(game.counter.seats[index]),
  }));
  const first = turn === 0 ? undefined : game.first;
  return {
    ...game,
    ...(sameTurn ? {} : restored),
    counter: { ...counter, seats },
    turn,
    active,
    first,
    log,
  };
}

export function undo(game: Game, now: number): Game {
  const last = game.log.at(-1);
  return last ? restoreMoment(game, last, game.log.slice(0, -1), now) : game;
}

/** Vuelve al momento justo después de una entrada: deshace todo lo que vino luego. */
export function rewindTo(game: Game, id: number, now: number): Game {
  const index = game.log.findIndex((entry) => entry.id === id);
  const next = game.log[index + 1];
  return index >= 0 && next ? restoreMoment(game, next, game.log.slice(0, index + 1), now) : game;
}

/** Le da el turno a un asiento. La primera vez empieza la cuenta de turnos y el reloj. */
export function giveTurn(game: Game, seat: number, now: number): Game {
  if (game.active === seat) return game;
  const first = game.turn === 0;
  return {
    ...game,
    ...settle(game, now),
    active: seat,
    turn: first ? 1 : game.turn,
    ...(first ? { first: seat } : {}),
    clock: first && game.clock.since === undefined ? resume(game.clock, now) : game.clock,
    log: record(game, now, []),
  };
}

/**
 * Pasa al siguiente asiento en juego, en el sentido del reloj. La cuenta de turnos sube al completar
 * la vuelta, aunque quien empezó ya esté fuera.
 */
export function passTurn(game: Game, now: number): Game {
  if (game.active === undefined) return game;
  const order = turnOrder(game.counter.players, game.layout);
  const start = order.indexOf(game.active);
  const next = order
    .map((_, step) => order[(start + step + 1) % order.length])
    .find((seat) => !outReason(game.counter.seats[seat]));
  if (next === undefined) return game;
  const from = Math.max(0, order.indexOf(game.first ?? order[0]));
  const position = (seat: number) => (order.indexOf(seat) - from + order.length) % order.length;
  const wraps = position(next) <= position(game.active);
  return {
    ...game,
    ...settle(game, now),
    active: next,
    turn: game.turn + (wraps ? 1 : 0),
    log: record(game, now, []),
  };
}

/** Tiempo que ha usado un asiento: en toda la partida y en el turno que está jugando. */
export function seatTime(game: Game, seat: number, now: number) {
  const turn = game.active === seat ? Math.max(0, elapsedAt(game.clock, now) - game.mark) : 0;
  return { game: game.spent[seat] + turn, turn };
}

export const elapsedAt = (clock: Clock, now: number) =>
  clock.elapsed + (clock.since === undefined ? 0 : Math.max(0, now - clock.since));
const resume = (clock: Clock, now: number): Clock => ({ elapsed: clock.elapsed, since: now });
export const pause = (clock: Clock, now: number): Clock => ({ elapsed: elapsedAt(clock, now) });
export const toggleClock = (clock: Clock, now: number) =>
  clock.since === undefined ? resume(clock, now) : pause(clock, now);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Lee la partida guardada; si el historial no se entiende, conserva la mesa sin él. */
export function restoreGame(saved: unknown, now: number): Game | undefined {
  const value = (saved ?? {}) as Partial<Game>;
  const counter = restoreCounter(value.counter);
  if (!counter) return undefined;
  const base = newGame(counter, value.layout);
  const seatOf = (seat: unknown) =>
    isNumber(seat) && counter.seats[seat] !== undefined ? seat : undefined;
  const log = (Array.isArray(value.log) ? value.log : []) as LogEntry[];
  const readable = log.every(
    (entry) =>
      isNumber(entry?.id) &&
      isNumber(entry.at) &&
      Array.isArray(entry.changes) &&
      restoreCounter(entry.before?.counter)?.players === counter.players,
  );
  const active = seatOf(value.active);
  // Oficial solo si se sabe quién es cada quien.
  const known = new Set(counter.seats.flatMap(({ player }) => player ?? []));
  const tournament = known.size === counter.players ? restoreOfficial(value.tournament) : undefined;
  const game: Game = {
    ...base,
    turn: active === undefined || !isNumber(value.turn) ? 0 : value.turn,
    ...(active === undefined ? {} : { active }),
    ...(seatOf(value.first) === undefined ? {} : { first: seatOf(value.first) }),
    ...(typeof value.event === 'string' ? { event: value.event } : {}),
    ...(tournament ? { tournament } : {}),
    log: readable ? log : [],
  };
  const elapsed = isNumber(value.clock?.elapsed) ? value.clock.elapsed : 0;
  const since = value.clock?.since;
  if (
    isNumber(value.mark) &&
    Array.isArray(value.spent) &&
    value.spent.length === counter.players &&
    value.spent.every(isNumber)
  )
    Object.assign(game, { spent: value.spent, mark: value.mark });
  // Partidas de antes de los tiempos por jugador: empiezan a contar desde ahora.
  else game.mark = elapsedAt({ elapsed, ...(isNumber(since) ? { since } : {}) }, now);
  if (!isNumber(since)) return { ...game, clock: { elapsed } };
  const lastSeen = Math.max(since, game.log.at(-1)?.at ?? 0);
  const clock = { elapsed, since };
  return { ...game, clock: now - lastSeen > STALE_CLOCK ? pause(clock, lastSeen) : clock };
}
