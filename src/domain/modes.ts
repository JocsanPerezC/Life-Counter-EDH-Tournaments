/**
 * Planechase, Archenemy y Bounty: las cartas del centro de la mesa. `ModeSetup` no cambia durante la
 * partida; `ModePlay` sí, y por eso deshacer lo devuelve a como estaba. Lógica pura: las cartas
 * llegan ya barajadas.
 */
import { modeOf, type Format, type Mode } from '@/domain/formats';

/** Cara del dado planar. */
export type PlanarRoll = 'blank' | 'chaos' | 'walk';

export interface ModeSetup {
  kind: Mode;
  /** El mazo, ya barajado; vacío mientras no se han descargado las cartas. */
  order: string[];
  /** Archenemy: asiento que juega contra todos. */
  villain?: number;
  /** Archenemy: el equipo comparte una sola vida, como en las reglas de Commander. */
  shared: boolean;
}

export interface ModePlay {
  /** Planos por los que ya se pasó, planes revelados o recompensas cobradas. */
  at: number;
  /** Veces que se tiró el dado planar en este turno: es lo que cuesta la próxima. */
  rolls: number;
  roll?: PlanarRoll;
  /** Contadores que algunos planos llevan encima. */
  counters: number;
  /** Planes que siguen en juego hasta que se abandonan. */
  ongoing: string[];
  /** El villano ya reveló su plan en este turno. */
  revealed: boolean;
  /** Nivel de la recompensa a la vista; 0 si no hay ninguna. */
  level: number;
  /** Recompensas que cobró cada asiento. */
  claims: number[];
}

export const MAX_REWARD = 4;
/** La primera recompensa sale en el tercer turno de quien empezó. */
export const BOUNTY_TURN = 3;
/** Vida de más del villano, y del equipo si la comparte: con 40, empiezan en 60. */
export const ARCHENEMY_LIFE = 20;

export const newPlay = (players: number): ModePlay => ({
  at: 0,
  rolls: 0,
  counters: 0,
  ongoing: [],
  revealed: false,
  level: 0,
  claims: Array.from({ length: players }, () => 0),
});

export function newSetup(format: Format, players: number, before?: ModeSetup) {
  const kind = modeOf(format);
  if (!kind) return undefined;
  const villain = before?.villain;
  return {
    kind,
    order: [],
    shared: before?.shared ?? true,
    ...(kind === 'archenemy' && villain !== undefined && villain < players ? { villain } : {}),
  } satisfies ModeSetup;
}

/** Baraja sin tocar la lista. `random(n)` da un número de 1 a n. */
export function shuffle<T>(list: readonly T[], random: (max: number) => number): T[] {
  const cards = [...list];
  for (let left = cards.length - 1; left > 0; left--) {
    const other = random(left + 1) - 1;
    [cards[left], cards[other]] = [cards[other], cards[left]];
  }
  return cards;
}

/**
 * Mazo planar de la mesa: como mucho dos fenómenos por jugador, y el primero que se ve es un plano.
 */
export function planarOrder(
  planes: string[],
  phenomena: string[],
  players: number,
  random: (max: number) => number,
): string[] {
  const [first, ...others] = shuffle(planes, random);
  if (!first) return [];
  const few = shuffle(phenomena, random).slice(0, players * 2);
  return [first, ...shuffle([...others, ...few], random)];
}

/** Lo que sale al tirar el dado planar (1 a 6): una cara de caos, una de viajar y cuatro vacías. */
export const planarRoll = (value: number): PlanarRoll =>
  value === 1 ? 'walk' : value === 6 ? 'chaos' : 'blank';

const cardAt = ({ order }: ModeSetup, at: number): string | undefined => order[at % order.length];

/** El plano en el que está la mesa. */
export const currentPlane = (setup: ModeSetup, { at }: ModePlay) => cardAt(setup, at);
/** La recompensa a la vista, si hay una. */
export const currentBounty = (setup: ModeSetup, { at, level }: ModePlay) =>
  level ? cardAt(setup, at) : undefined;
/** El último plan que se reveló. */
export const lastScheme = (setup: ModeSetup, { at }: ModePlay) =>
  at ? cardAt(setup, at - 1) : undefined;

/** Se deja el plano: el siguiente llega sin contadores ni resultado del dado. */
export const walk = ({ roll: _roll, ...play }: ModePlay): ModePlay => {
  void _roll;
  return { ...play, at: play.at + 1, counters: 0 };
};

/** Revela el siguiente plan, sin repetir los que siguen en juego. */
export function reveal(
  setup: ModeSetup,
  play: ModePlay,
  isOngoing: (card: string) => boolean,
): ModePlay {
  let { at } = play;
  for (let tries = 0; tries < setup.order.length; tries++) {
    const card = cardAt(setup, at)!;
    at += 1;
    if (play.ongoing.includes(card)) continue;
    return {
      ...play,
      at,
      revealed: true,
      ongoing: isOngoing(card) ? [...play.ongoing, card] : play.ongoing,
    };
  }
  return play;
}

/** Muestra una recompensa o, si nadie cobró la que está, le sube el premio. */
export const raiseBounty = (play: ModePlay): ModePlay => ({
  ...play,
  level: Math.min(MAX_REWARD, play.level + 1),
});

export const claim = (play: ModePlay, seat: number): ModePlay => ({
  ...play,
  at: play.at + 1,
  level: 0,
  claims: play.claims.map((count, index) => (index === seat ? count + 1 : count)),
});

/** Lo que pasa solo al empezar un turno: el dado vuelve a ser gratis y la recompensa sube. */
export function startTurn({ kind }: ModeSetup, play: ModePlay, turn: number): ModePlay {
  const { roll: _roll, ...rest } = play;
  void _roll;
  const fresh: ModePlay = { ...rest, rolls: 0, revealed: false };
  return kind === 'bounty' && turn >= BOUNTY_TURN ? raiseBounty(fresh) : fresh;
}

const isText = (value: unknown): value is string => typeof value === 'string';
const texts = (value: unknown) => (Array.isArray(value) ? value.filter(isText) : []);
const count = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) ? Math.max(0, value) : 0;

/** Lee lo guardado; lo que no se entienda vuelve a como empieza. */
export function restoreSetup(saved: unknown, format: Format, players: number) {
  const value = (saved ?? {}) as Partial<ModeSetup>;
  const { villain } = value;
  const setup = newSetup(format, players, {
    kind: 'archenemy',
    order: [],
    shared: value.shared !== false,
    ...(Number.isInteger(villain) && villain! >= 0 ? { villain } : {}),
  });
  return setup && { ...setup, order: value.kind === setup.kind ? texts(value.order) : [] };
}

export function restorePlay(saved: unknown, players: number): ModePlay {
  const value = (saved ?? {}) as Partial<ModePlay>;
  const { roll } = value;
  return {
    at: count(value.at),
    rolls: count(value.rolls),
    ...(roll === 'blank' || roll === 'chaos' || roll === 'walk' ? { roll } : {}),
    counters: count(value.counters),
    ongoing: texts(value.ongoing),
    revealed: value.revealed === true,
    level: Math.min(MAX_REWARD, count(value.level)),
    claims: newPlay(players).claims.map((_, seat) => count(value.claims?.[seat])),
  };
}
