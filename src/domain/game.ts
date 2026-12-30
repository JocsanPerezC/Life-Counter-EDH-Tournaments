/**
 * Partida en curso: la mesa, los turnos, el reloj y el historial que permite deshacer.
 * Lógica pura: la hora siempre llega como argumento.
 */
import { knownFormat, startingLifeFor, type Format } from '@/domain/formats';
import { layoutsFor, turnOrder, type Layout } from '@/domain/layouts';
import {
  TAX_STEP,
  freshCounter,
  identity,
  outReason,
  restoreCounter,
  swapPeople,
  type CounterState,
} from '@/domain/lifeCounter';
import {
  ARCHENEMY_LIFE,
  newPlay,
  newSetup,
  restorePlay,
  restoreSetup,
  startTurn,
  type ModePlay,
  type ModeSetup,
} from '@/domain/modes';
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
  | 'daytime'
  /** Vida del equipo en Archenemy, cuando la comparten. */
  | 'team'
  /** Lo que pasa con las cartas del centro; `name` dice cuál. */
  | 'plane'
  | 'roll'
  | 'scheme'
  | 'abandon'
  | 'bounty';

export interface Change {
  /** Sin definir en lo que es de toda la mesa, como el día y la noche. */
  seat?: number;
  kind: ChangeKind;
  /** Nombre del contador propio o de la carta del centro. */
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
  /** Quién jugó el primer turno. */
  first?: number;
  /** Cómo van las cartas del centro, en los formatos que las usan. */
  mode?: ModePlay;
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
  format: Format;
  /** Lo que el formato pone en el centro de la mesa, si pone algo. */
  setup?: ModeSetup;
  clock: Clock;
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

/** Los asientos que juegan juntos: en Archenemy, todos menos el villano. */
export function teamOf({ counter, setup }: Pick<Game, 'counter' | 'setup'>, seat: number) {
  const villain = setup?.villain;
  if (villain === undefined || seat === villain) return [seat];
  return counter.seats.flatMap((_, index) => (index === villain ? [] : [index]));
}
/** Quiénes tienen el turno: el equipo que comparte la vida también lo juega junto. */
export const activeSeats = (game: Game): number[] =>
  game.active === undefined ? [] : game.setup?.shared ? teamOf(game, game.active) : [game.active];

/** Vida con la que empieza un asiento: en Archenemy depende de quién es el villano. */
export function initialLife({ counter, setup }: Pick<Game, 'counter' | 'setup'>, seat: number) {
  const { startingLife } = counter;
  if (setup?.villain === undefined) return startingLife;
  return seat === setup.villain || setup.shared ? startingLife + ARCHENEMY_LIFE : startingLife;
}

const withInitialLives = (game: Game): Game => ({
  ...game,
  counter: {
    ...game.counter,
    seats: game.counter.seats.map((seat, index) => ({ ...seat, life: initialLife(game, index) })),
  },
});

export function newGame(
  counter: CounterState,
  layout: Layout = 'sides',
  format: Format = 'Commander',
  before?: ModeSetup,
): Game {
  const valid = layoutsFor(counter.players).includes(layout);
  const setup = newSetup(format, counter.players, before);
  const game: Game = {
    counter,
    layout: valid ? layout : 'sides',
    format,
    ...(setup ? { setup, mode: newPlay(counter.players) } : {}),
    turn: 0,
    spent: counter.seats.map(() => 0),
    mark: 0,
    clock: { elapsed: 0 },
    log: [],
  };
  return setup?.villain === undefined ? game : withInitialLives(game);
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

/**
 * Empieza de nuevo con la misma gente. Con otra cantidad de jugadores o en otro formato deja de ser
 * la del torneo.
 */
export function restartGame(
  game: Game,
  players = game.counter.players,
  startingLife = game.counter.startingLife,
  format = game.format,
): Game {
  const same = players === game.counter.players && format === game.format;
  const { counter, layout, tournament, event, setup } = same ? game : leaveTournament(game);
  return {
    ...newGame(
      freshCounter(players, startingLife, counter.seats.map(identity)),
      layout,
      format,
      setup,
    ),
    ...(event ? { event } : {}),
    ...(tournament ? { tournament } : {}),
  };
}

/** Con cuánta gente y cuánta vida se empieza en un formato: Dual Commander es de 2 o de 4. */
export const formatDefaults = (format: Format, players: number) => ({
  players: format === 'Dual Commander' && players !== 4 ? 2 : players,
  startingLife: startingLifeFor(format),
  format,
});

/** Dos personas cambian de lugar antes de empezar; quien es el villano lo sigue siendo. */
export function swapSeats(game: Game, one: number, other: number): Game {
  const { setup } = game;
  const villain = setup?.villain === one ? other : setup?.villain === other ? one : setup?.villain;
  return withInitialLives({
    ...game,
    counter: swapPeople(game.counter, one, other),
    ...(setup ? { setup: { ...setup, ...(villain === undefined ? {} : { villain }) } } : {}),
  });
}

/** Archenemy: elige quién juega contra todos y si el equipo comparte la vida. Es para empezar. */
export function setArchenemy(game: Game, villain: number | undefined, shared: boolean): Game {
  const { setup } = game;
  if (setup?.kind !== 'archenemy') return game;
  return withInitialLives({
    ...game,
    setup: { ...setup, shared, ...(villain === undefined ? {} : { villain }) },
    log: [],
  });
}

/** Pone en el centro el mazo ya barajado, la primera vez que se tienen las cartas. */
export const dealMode = (game: Game, order: string[]): Game =>
  game.setup && !game.setup.order.length ? { ...game, setup: { ...game.setup, order } } : game;

/** Otra partida después de terminar: ya no es la del torneo. */
export const rematch = (game: Game): Game => restartGame(leaveTournament(game));

export const hasStarted = ({ log, turn, clock }: Game) =>
  log.length > 0 || turn > 0 || clock.since !== undefined || clock.elapsed > 0;

function moment({ counter, turn, active, first, mode }: Game): Moment {
  const seats = counter.seats.map(
    ({ name: _name, commander: _commander, player: _player, ...seat }) => {
      void _name;
      void _commander;
      void _player;
      return seat;
    },
  );
  return {
    counter: { ...counter, seats },
    turn,
    ...(active === undefined ? {} : { active }),
    ...(first === undefined ? {} : { first }),
    ...(mode ? { mode } : {}),
  };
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

/** Con vida compartida, lo que pierde o gana cualquiera del equipo le pasa a todo el equipo. */
function shareLife({ setup }: Game, before: CounterState, after: CounterState): CounterState {
  if (setup?.villain === undefined || !setup.shared) return after;
  const { villain } = setup;
  const total = after.seats.reduce(
    (sum, seat, index) => (index === villain ? sum : sum + seat.life - before.seats[index].life),
    0,
  );
  if (!total) return after;
  return {
    ...after,
    seats: after.seats.map((seat, index) =>
      index === villain ? seat : { ...seat, life: before.seats[index].life + total },
    ),
  };
}

/** Qué cambió, contando la vida del equipo una sola vez. */
function changesIn({ setup }: Game, before: CounterState, after: CounterState): Change[] {
  const changes = compare(before, after);
  if (setup?.villain === undefined || !setup.shared) return changes;
  const { villain } = setup;
  const own = (change: Change) => change.seat !== undefined && change.seat !== villain;
  const hero = villain === 0 ? 1 : 0;
  const from = before.seats[hero].life;
  const to = after.seats[hero].life;
  const explained = changes.reduce(
    (sum, change) => (own(change) && change.kind === 'commander' ? sum + change.delta : sum),
    0,
  );
  const delta = to - from - explained;
  return [
    ...changes.filter((change) => !(own(change) && change.kind === 'life')),
    ...(delta ? [{ kind: 'team' as const, delta, from, to }] : []),
  ];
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
  const counter = shareLife(game, game.counter, change(game.counter));
  const changes = changesIn(game, game.counter, counter);
  if (!changes.length) return { ...game, counter };
  const last = game.log.at(-1);
  if (
    last?.changes.length &&
    now - last.at <= MERGE_WINDOW &&
    signature(last.changes) === signature(changes)
  ) {
    const merged = changesIn(game, last.before.counter, counter);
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

/** Mueve las cartas del centro. Sin `note` no sale en el historial, pero también se deshace. */
export function playMode(
  game: Game,
  change: (play: ModePlay, setup: ModeSetup) => ModePlay,
  now: number,
  note?: Pick<Change, 'kind'> & Partial<Change>,
): Game {
  if (!game.setup || !game.mode) return game;
  const mode = change(game.mode, game.setup);
  if (mode === game.mode) return game;
  const changes = note ? [{ delta: 1, from: 0, to: 1, ...note }] : [];
  return { ...game, mode, log: record(game, now, changes) };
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
  { before, times }: LogEntry,
  log: LogEntry[],
  now: number,
): Game {
  const { counter, turn, active, mode } = before;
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
  // Una entrada guardada con una versión vieja no dice quién empezó.
  const first = turn === 0 ? undefined : (before.first ?? game.first);
  return {
    ...game,
    ...(sameTurn ? {} : restored),
    counter: { ...counter, seats },
    turn,
    active,
    first,
    ...(game.mode ? { mode: restorePlay(mode, counter.players) } : {}),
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

const modeTurn = ({ setup, mode }: Game, turn: number) =>
  setup && mode ? { mode: startTurn(setup, mode, turn) } : {};

/**
 * Le da el turno a un asiento. La primera vez empieza la cuenta de turnos y el reloj; si quien
 * empezó todavía no ha pasado, corrige quién empieza.
 */
export function giveTurn(game: Game, seat: number, now: number): Game {
  if (game.active === seat) return game;
  const first = game.turn === 0;
  const correction = game.turn === 1 && game.active === game.first;
  return {
    ...game,
    ...settle(game, now),
    active: seat,
    turn: first ? 1 : game.turn,
    ...modeTurn(game, first ? 1 : game.turn),
    ...(first || correction ? { first: seat } : {}),
    clock: first && game.clock.since === undefined ? resume(game.clock, now) : game.clock,
    log: record(game, now, []),
  };
}

/**
 * Pasa al siguiente asiento en juego, en el sentido del reloj; en Archenemy, del equipo al villano. La
 * cuenta de turnos sube al completar la vuelta, aunque quien empezó ya esté fuera.
 */
export function passTurn(game: Game, now: number): Game {
  if (game.active === undefined) return game;
  const order = turnOrder(game.counter.players, game.layout);
  const start = order.indexOf(game.active);
  const shared = game.setup?.villain !== undefined && game.setup.shared;
  const team = shared && game.active !== game.setup?.villain ? activeSeats(game) : [];
  const next = order
    .map((_, step) => order[(start + step + 1) % order.length])
    .find((seat) => !team.includes(seat) && !outReason(game.counter.seats[seat]));
  if (next === undefined) return game;
  const from = Math.max(0, order.indexOf(game.first ?? order[0]));
  const position = (seat: number) => (order.indexOf(seat) - from + order.length) % order.length;
  const wraps = shared
    ? teamOf(game, next).includes(game.first ?? next)
    : position(next) <= position(game.active);
  const turn = game.turn + (wraps ? 1 : 0);
  return {
    ...game,
    ...settle(game, now),
    ...modeTurn(game, turn),
    active: next,
    turn,
    log: record(game, now, []),
  };
}

/**
 * Tiempo que ha usado un asiento: en toda la partida y en el turno que está jugando. El equipo que
 * juega su turno junto también gasta el mismo tiempo.
 */
export function seatTime(game: Game, seat: number, now: number) {
  const seats = game.setup?.shared ? teamOf(game, seat) : [seat];
  const turn = seats.includes(game.active ?? -1)
    ? Math.max(0, elapsedAt(game.clock, now) - game.mark)
    : 0;
  return { game: seats.reduce((sum, index) => sum + game.spent[index], turn), turn };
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
  const format = knownFormat(value.format);
  const setup = restoreSetup(value.setup, format, counter.players);
  const base: Game = {
    ...newGame(counter, value.layout, format),
    // Las vidas guardadas mandan: no se vuelven a poner las del principio.
    counter,
    ...(setup ? { setup, mode: restorePlay(value.mode, counter.players) } : {}),
  };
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
