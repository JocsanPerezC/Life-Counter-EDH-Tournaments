// Las cartas de Planechase, Archenemy y Bounty. Se bajan de Scryfall la primera vez que se elige el
// formato y quedan en el dispositivo: después se juega sin conexión.
import type { Mode } from '@/domain/formats';
import { planarOrder, shuffle } from '@/domain/modes';
import { facesOf, searchAll, type RawCard } from '@/lib/scryfall';
import { readStored, writeStored } from '@/lib/storage';

export interface ModeCard {
  /** Nombre en inglés: no cambia aunque se vuelvan a bajar. */
  id: string;
  type: string;
  text: string;
  image?: string;
  artist?: string;
  /** Lo que dice la carta impresa en español, si existe. */
  spanish?: { name: string; type: string; text: string };
}

const QUERIES: Record<Mode, string> = {
  planechase: '(t:plane or t:phenomenon) -t:planeswalker -is:funny game:paper',
  archenemy: 't:scheme -is:funny',
  bounty: 'name:/^bounty:/ include:extras',
};
/** Cada tanto se vuelven a bajar, por si salieron cartas nuevas. */
const FRESH_FOR = 90 * 24 * 60 * 60 * 1000;
const cardsKey = (mode: Mode) => `life-counter.cards.${mode}`;

export const isPhenomenon = ({ type }: ModeCard) => type.startsWith('Phenomenon');
export const isOngoing = ({ type }: ModeCard) => type.startsWith('Ongoing');
/** Planos que llevan contadores encima. */
export const hasCounters = ({ id, text }: ModeCard) =>
  text.split('\n').some((line) => /\bcounters? on\b/.test(line) && line.includes(`on ${id}`));

/**
 * El mazo planar es uno solo y se recorre en orden: quedan fuera las pocas cartas que lo revisan o
 * que ponen dos planos a la vez, y los fenómenos que cambian lo que dice el dado.
 */
const isPlayable = (card: ModeCard) =>
  !/planar deck/i.test(card.text) && !(isPhenomenon(card) && /planar die/i.test(card.text));

function toModeCard(raw: RawCard): ModeCard {
  const [face] = facesOf(raw);
  const image = face.image_uris?.art_crop ?? raw.image_uris?.art_crop;
  const artist = face.artist ?? raw.artist;
  return {
    id: (face.name ?? raw.name).replace(/^Bounty: /, ''),
    type: face.type_line ?? raw.type_line ?? '',
    text: face.oracle_text ?? '',
    ...(image ? { image } : {}),
    ...(artist ? { artist } : {}),
  };
}

async function download(mode: Mode): Promise<ModeCard[]> {
  const found = await searchAll(QUERIES[mode]);
  // Las recompensas no se imprimieron en español; sus textos están en src/i18n.
  const printed =
    mode === 'bounty' ? [] : await searchAll(`${QUERIES[mode]} lang:es`).catch(() => []);
  const spanish = new Map(
    printed.flatMap(({ name, printed_name, printed_type_line, printed_text }) =>
      printed_name && printed_text
        ? [[name, { name: printed_name, type: printed_type_line ?? '', text: printed_text }]]
        : [],
    ),
  );
  return found
    .map(toModeCard)
    .filter(isPlayable)
    .map((card) => {
      const translation = spanish.get(card.id);
      return translation ? { ...card, spanish: translation } : card;
    });
}

/** Las guardadas en el dispositivo; si faltan o son viejas, las baja. */
export async function loadModeCards(mode: Mode, now: number): Promise<ModeCard[]> {
  const stored = (readStored(cardsKey(mode)) ?? {}) as { at?: number; cards?: ModeCard[] };
  const saved =
    Array.isArray(stored.cards) &&
    stored.cards.length &&
    stored.cards.every((card) => typeof card?.id === 'string')
      ? stored.cards
      : undefined;
  if (saved && now - (stored.at ?? 0) < FRESH_FOR) return saved;
  try {
    const cards = await download(mode);
    if (!cards.length) throw new Error('scryfall');
    writeStored(cardsKey(mode), { at: now, cards });
    return cards;
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
}

/** El mazo de la mesa, barajado. */
export function dealCards(
  mode: Mode,
  cards: ModeCard[],
  players: number,
  random: (max: number) => number,
): string[] {
  const ids = (list: ModeCard[]) => list.map(({ id }) => id);
  if (mode !== 'planechase') return shuffle(ids(cards), random);
  return planarOrder(
    ids(cards.filter((card) => !isPhenomenon(card))),
    ids(cards.filter(isPhenomenon)),
    players,
    random,
  );
}
