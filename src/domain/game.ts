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

export type ChangeKind =
  | 'life'
  | 'commander'
  | 'poison'
  | 'energy'
  | 'experience'
  | 'rad'
  | 'tax'
  | 'monarch'
  | 'initiative';

export interface Change {
  seat: number;
  kind: ChangeKind;
  /** Asiento dueño del comandante que hizo el daño. */
  source?: number;
  delta: number;
  /** Valor antes y después; en el daño de comandante, la vida. */
  from: number;
  to: number;
}

interface Moment {
  /** La mesa sin nombres ni comandantes: deshacer no los toca. */
  counter: CounterState;
  turn: number;
  active?: number;
}

export interface LogEntry {
  id: number;
  at: number;
  turn: number;
  active?: number;
  /** Vacío cuando la entrada es un cambio de turno. */
  changes: Change[];
  before: Moment;
}

export interface Clock {
  elapsed: number;
  /** Desde cuándo corre; sin definir, está en pausa. */
  since?: number;
}

export interface Game extends Moment {
  layout: Layout;
  clock: Clock;
  /** Quién jugó el primer turno. */
  first?: number;
  /** Torneo del que se cargó la mesa, por ejemplo «Liga del viernes · Ronda 2, mesa 1». */
  event?: string;
  log: LogEntry[];
}

/** Los toques seguidos sobre lo mismo se juntan en una sola entrada del historial. */
const MERGE_WINDOW = 2500;
const LOG_LIMIT = 300;
/** Si la app se cerró más tiempo que esto, el reloj vuelve en pausa donde iba. */
const STALE_CLOCK = 2 * 60 * 60 * 1000;

export function newGame(counter: CounterState, layout: Layout = 'sides'): Game {
  const valid = layoutsFor(counter.players).includes(layout);
  return { counter, layout: valid ? layout : 'sides', turn: 0, clock: { elapsed: 0 }, log: [] };
}

/** Otra partida con la misma gente. */
export function restartGame(
  game: Game,
  players = game.counter.players,
  startingLife = game.counter.startingLife,
): Game {
  return newGame(
    freshCounter(players, startingLife, game.counter.seats.map(identity)),
    game.layout,
  );
}

export const hasStarted = (game: Game) => game.log.length > 0 || game.turn > 0;

function moment({ counter, turn, active }: Game): Moment {
  const seats = counter.seats.map(({ name: _name, commander: _commander, ...seat }) => {
    void _name;
    void _commander;
    return seat;
  });
  return { counter: { ...counter, seats }, turn, ...(active === undefined ? {} : { active }) };
}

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
    for (const kind of ['poison', 'energy', 'experience', 'rad'] as const)
      add(kind, old[kind], seat[kind]);
    const tax = (casts: [number, number]) => (casts[0] + casts[1]) * TAX_STEP;
    add('tax', tax(old.casts), tax(seat.casts));
    for (const kind of ['monarch', 'initiative'] as const)
      add(kind, Number(before[kind] === index), Number(after[kind] === index));
  });
  return changes;
}

const signature = (changes: Change[]) =>
  changes
    .map(({ seat, kind, source }) => `${seat}:${kind}:${source ?? ''}`)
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

function restoreMoment(game: Game, { counter, turn, active }: Moment, log: LogEntry[]): Game {
  const seats = counter.seats.map((seat, index) => ({
    ...seat,
    ...identity(game.counter.seats[index]),
  }));
  const first = turn === 0 ? undefined : game.first;
  return { ...game, counter: { ...counter, seats }, turn, active, first, log };
}

export function undo(game: Game): Game {
  const last = game.log.at(-1);
  return last ? restoreMoment(game, last.before, game.log.slice(0, -1)) : game;
}

/** Vuelve al momento justo después de una entrada: deshace todo lo que vino luego. */
export function rewindTo(game: Game, id: number): Game {
  const index = game.log.findIndex((entry) => entry.id === id);
  const next = game.log[index + 1];
  return index >= 0 && next ? restoreMoment(game, next.before, game.log.slice(0, index + 1)) : game;
}

/** Le da el turno a un asiento. La primera vez empieza la cuenta de turnos y el reloj. */
export function giveTurn(game: Game, seat: number, now: number): Game {
  if (game.active === seat) return game;
  const first = game.turn === 0;
  return {
    ...game,
    active: seat,
    turn: first ? 1 : game.turn,
    ...(first ? { first: seat } : {}),
    clock: first && game.clock.since === undefined ? resume(game.clock, now) : game.clock,
    log: record(game, now, []),
  };
}

/** Pasa al siguiente asiento en juego, en el sentido del reloj. */
export function passTurn(game: Game, now: number): Game {
  if (game.active === undefined) return game;
  const order = turnOrder(game.counter.players, game.layout);
  const start = order.indexOf(game.active);
  const next = order
    .map((_, step) => order[(start + step + 1) % order.length])
    .find((seat) => !outReason(game.counter.seats[seat]));
  if (next === undefined) return game;
  return { ...game, active: next, turn: game.turn + 1, log: record(game, now, []) };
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
  const game: Game = {
    ...base,
    turn: active === undefined || !isNumber(value.turn) ? 0 : value.turn,
    ...(active === undefined ? {} : { active }),
    ...(seatOf(value.first) === undefined ? {} : { first: seatOf(value.first) }),
    ...(typeof value.event === 'string' ? { event: value.event } : {}),
    log: readable ? log : [],
  };
  const elapsed = isNumber(value.clock?.elapsed) ? value.clock.elapsed : 0;
  const since = value.clock?.since;
  if (!isNumber(since)) return { ...game, clock: { elapsed } };
  const lastSeen = Math.max(since, game.log.at(-1)?.at ?? 0);
  const clock = { elapsed, since };
  return { ...game, clock: now - lastSeen > STALE_CLOCK ? pause(clock, lastSeen) : clock };
}
