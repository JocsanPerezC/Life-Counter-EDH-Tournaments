/**
 * Estado del contador de vidas de Commander: vida, veneno, impuesto y daño de comandante de cada
 * asiento, y quién tiene el monarca y la iniciativa. Lógica pura: la pantalla solo la muestra.
 */

export const PLAYER_OPTIONS = [2, 3, 4, 5, 6] as const;
export const LIFE_OPTIONS = [20, 30, 40] as const;
/** Daño de un mismo comandante que elimina a un jugador. */
export const COMMANDER_DAMAGE_LIMIT = 21;
/** Contadores de veneno que eliminan a un jugador. */
export const POISON_LIMIT = 10;
/** Maná extra por cada vez que el comandante ya se lanzó desde la zona de mando. */
export const TAX_STEP = 2;
export const MAX_STARTING_LIFE = 999;
/** Largo máximo del nombre de un asiento: tiene que caber en la pastilla del asiento. */
export const SEAT_NAME_LIMIT = 20;

export interface Commander {
  name: string;
  /** Recorte del arte en Scryfall. */
  image?: string;
  /** Quien hizo la ilustración: Scryfall pide mostrarlo junto al recorte. */
  artist?: string;
}

export interface SeatState {
  /** Nombre que eligió la mesa; sin definir, se muestra «Jugador N». */
  name?: string;
  commander?: Commander;
  life: number;
  poison: number;
  energy: number;
  experience: number;
  /** Radiación (rad). */
  rad: number;
  /** Dos comandantes (compañeros o trasfondo): daño e impuesto van por separado. */
  partner: boolean;
  /** Veces que se lanzó cada comandante desde la zona de mando: [principal, compañero]. */
  casts: [number, number];
  /** Daño recibido de cada rival: damage[asiento rival] = [principal, compañero]. */
  damage: [number, number][];
}

export interface CounterState {
  players: number;
  startingLife: number;
  seats: SeatState[];
  /** Asiento con el monarca, si alguien lo tiene. */
  monarch?: number;
  /** Asiento con la iniciativa, si alguien la tiene. */
  initiative?: number;
}

export type OutReason = 'life' | 'poison' | 'commander';

/** Lo que se conserva de cada asiento al empezar otra partida. */
export type SeatIdentity = Pick<SeatState, 'name' | 'commander' | 'partner'>;

export function identity({ name, commander, partner }: SeatState): SeatIdentity {
  return { ...(name ? { name } : {}), ...(commander ? { commander } : {}), partner };
}

/** Dos personas cambian de asiento. Solo mueve nombres y comandantes: es para antes de empezar. */
export function swapPeople(counter: CounterState, one: number, other: number): CounterState {
  const people = counter.seats.map(identity);
  [people[one], people[other]] = [people[other], people[one]];
  return freshCounter(counter.players, counter.startingLife, people);
}

/** Partida nueva. `people` conserva nombres y comandantes de los asientos que siguen existiendo. */
export function freshCounter(
  players: number,
  startingLife: number,
  people: SeatIdentity[] = [],
): CounterState {
  return {
    players,
    startingLife,
    seats: Array.from({ length: players }, (_, index) => ({
      partner: false,
      ...(people[index] as SeatIdentity | undefined),
      life: startingLife,
      poison: 0,
      energy: 0,
      experience: 0,
      rad: 0,
      casts: [0, 0],
      damage: Array.from({ length: players }, () => [0, 0] as [number, number]),
    })),
  };
}

const isInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value);
const count = (value: unknown) => (isInteger(value) ? Math.max(0, value) : 0);
const pair = (value: unknown): [number, number] =>
  Array.isArray(value) ? [count(value[0]), count(value[1])] : [0, 0];

function restoreCommander(value: unknown): Commander | undefined {
  const raw = (value ?? {}) as Partial<Commander>;
  if (typeof raw.name !== 'string' || !raw.name) return undefined;
  return {
    name: raw.name,
    ...(typeof raw.image === 'string' && raw.image.startsWith('https://')
      ? { image: raw.image }
      : {}),
    ...(typeof raw.artist === 'string' ? { artist: raw.artist } : {}),
  };
}

/** Lee una mesa guardada y descarta lo que no tenga la forma esperada. */
export function restoreCounter(saved: unknown): CounterState | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const value = saved as Record<string, unknown>;
  const { players, startingLife } = value;
  if (!PLAYER_OPTIONS.includes(players as 2) || !isInteger(startingLife)) return undefined;
  const total = players as number;
  if (!Array.isArray(value.seats) || value.seats.length !== total) return undefined;
  const seats = value.seats.map((raw): SeatState => {
    const seat = (raw ?? {}) as Partial<SeatState>;
    const name = typeof seat.name === 'string' ? cleanName(seat.name) : undefined;
    const commander = restoreCommander(seat.commander);
    return {
      ...(name ? { name } : {}),
      ...(commander ? { commander } : {}),
      partner: seat.partner === true,
      life: isInteger(seat.life) ? seat.life : startingLife,
      poison: count(seat.poison),
      energy: count(seat.energy),
      experience: count(seat.experience),
      rad: count(seat.rad),
      casts: pair(seat.casts),
      damage: Array.from({ length: total }, (_, from) => pair(seat.damage?.[from])),
    };
  });
  const holder = (seat: unknown) =>
    isInteger(seat) && seat >= 0 && seat < total ? seat : undefined;
  return {
    players: total,
    startingLife,
    seats,
    monarch: holder(value.monarch),
    initiative: holder(value.initiative),
  };
}

function cleanName(name: string) {
  return name.trim().slice(0, SEAT_NAME_LIMIT) || undefined;
}

/** Cambia el nombre de un asiento; vacío vuelve a «Jugador N». */
export function renameSeat(state: CounterState, index: number, name: string): CounterState {
  return {
    ...state,
    seats: state.seats.map((seat, seatIndex) => {
      if (seatIndex !== index) return seat;
      const { name: _previous, ...rest } = seat;
      void _previous;
      const clean = cleanName(name);
      return clean ? { ...rest, name: clean } : rest;
    }),
  };
}

const updateSeat = (state: CounterState, index: number, next: (seat: SeatState) => SeatState) => ({
  ...state,
  seats: state.seats.map((seat, seatIndex) => (seatIndex === index ? next(seat) : seat)),
});

export function changeLife(state: CounterState, index: number, delta: number): CounterState {
  return updateSeat(state, index, (seat) => ({ ...seat, life: seat.life + delta }));
}

/** Todos los asientos en juego, menos `except`, pierden la misma vida. */
export function everyoneLoses(state: CounterState, amount: number, except?: number): CounterState {
  return {
    ...state,
    seats: state.seats.map((seat, index) =>
      index === except || outReason(seat) ? seat : { ...seat, life: seat.life - amount },
    ),
  };
}

/** Contadores que solo suben o bajan; nunca quedan bajo 0. */
export function changeCount(
  state: CounterState,
  index: number,
  kind: 'poison' | 'energy' | 'experience' | 'rad',
  delta: number,
): CounterState {
  return updateSeat(state, index, (seat) => ({
    ...seat,
    [kind]: Math.max(0, seat[kind] + delta),
  }));
}

export function setCommander(
  state: CounterState,
  index: number,
  commander: Commander | undefined,
): CounterState {
  return updateSeat(state, index, ({ commander: _previous, ...seat }) => {
    void _previous;
    return commander ? { ...seat, commander } : seat;
  });
}

export function changeCasts(
  state: CounterState,
  index: number,
  commander: 0 | 1,
  delta: number,
): CounterState {
  return updateSeat(state, index, (seat) => {
    const casts: [number, number] = [...seat.casts];
    casts[commander] = Math.max(0, casts[commander] + delta);
    return { ...seat, casts };
  });
}

/**
 * Daño de comandante que recibe `target` del comandante `commander` de `from`. Como en el juego,
 * ese daño también se pierde de vida; nunca baja de 0.
 */
export function changeCommanderDamage(
  state: CounterState,
  target: number,
  from: number,
  commander: 0 | 1,
  delta: number,
): CounterState {
  if (target === from) return state;
  return updateSeat(state, target, (seat) => {
    const current = seat.damage[from][commander];
    const next = Math.max(0, current + delta);
    const applied = next - current;
    if (!applied) return seat;
    const damage = seat.damage.map((pair, seatIndex) => {
      if (seatIndex !== from) return pair;
      const updated: [number, number] = [...pair];
      updated[commander] = next;
      return updated;
    });
    return { ...seat, damage, life: seat.life - applied };
  });
}

export function setPartner(state: CounterState, index: number, partner: boolean): CounterState {
  return updateSeat(state, index, (seat) => ({ ...seat, partner }));
}

/** Pasa el monarca o la iniciativa a un asiento; tocar al que ya lo tiene lo quita. */
export function toggleHolder(
  state: CounterState,
  token: 'monarch' | 'initiative',
  index: number,
): CounterState {
  return { ...state, [token]: state[token] === index ? undefined : index };
}

/** Por qué quedó fuera un asiento, o nada si sigue en juego. */
export function outReason(seat: SeatState): OutReason | undefined {
  if (seat.life <= 0) return 'life';
  if (seat.poison >= POISON_LIMIT) return 'poison';
  if (seat.damage.some((pair) => pair.some((value) => value >= COMMANDER_DAMAGE_LIMIT)))
    return 'commander';
  return undefined;
}

/** El daño de comandante más alto que recibió un asiento (para mostrarlo en la ficha). */
export function highestCommanderDamage(seat: SeatState): number {
  return Math.max(0, ...seat.damage.flat());
}
