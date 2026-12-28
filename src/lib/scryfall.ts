// Cartas de Scryfall (API pública, sin clave). Pide no superar ~10 solicitudes por segundo: quien
// busque debe esperar a que se deje de escribir (`useSearch`).
import type { Commander } from '@/domain/lifeCounter';

type RawFace = {
  name?: string;
  printed_name?: string;
  mana_cost?: string;
  type_line?: string;
  printed_type_line?: string;
  oracle_text?: string;
  printed_text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  defense?: string;
  image_uris?: { art_crop?: string; small?: string; normal?: string };
  artist?: string;
};
export type RawCard = RawFace & {
  id: string;
  name: string;
  card_faces?: RawFace[];
  legalities?: { commander?: string };
  game_changer?: boolean;
};

export interface CardFace {
  name: string;
  cost: string;
  type: string;
  /** Texto oficial (Oracle), siempre en inglés. */
  text: string;
  /** Fuerza y resistencia, lealtad o defensa. */
  stats?: string;
  image?: string;
}
export interface Card {
  id: string;
  name: string;
  /** Nombre impreso, si se encontró por otro idioma. */
  printed?: string;
  type: string;
  thumb?: string;
  faces: CardFace[];
  legal: boolean;
  banned: boolean;
  gameChanger: boolean;
}
export interface CardDetails {
  /** Lo que dice la carta impresa en español, si existe. */
  translation?: { name: string; text: string }[];
  /** Sin definir si no se pudieron leer. */
  rulings?: { date: string; text: string }[];
}

/** Lee de Scryfall; sin resultados o con una búsqueda que no entiende, nada. */
async function read<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const response = await fetch(`https://api.scryfall.com${path}`, { signal });
  if (response.status === 404 || response.status === 400) return [];
  if (!response.ok) throw new Error('scryfall');
  return ((await response.json()) as { data?: T[] }).data ?? [];
}
/** Todas las páginas de una búsqueda, con la pausa que pide Scryfall entre una y otra. */
export async function searchAll(query: string): Promise<RawCard[]> {
  const cards: RawCard[] = [];
  let url: string | undefined =
    `https://api.scryfall.com/cards/search?${new URLSearchParams({ q: query })}`;
  while (url) {
    const response: Response = await fetch(url);
    if (!response.ok) throw new Error('scryfall');
    const page = (await response.json()) as { data?: RawCard[]; next_page?: string };
    cards.push(...(page.data ?? []));
    url = page.next_page;
    if (url) await new Promise((resolve) => setTimeout(resolve, 120));
  }
  return cards;
}
const search = (query: string, signal?: AbortSignal) =>
  read<RawCard>(`/cards/search?${new URLSearchParams({ q: query, order: 'edhrec' })}`, signal);
const exactly = (name: string) => `!"${name.replaceAll('"', '')}"`;

/** El arte de un comandante del que solo se sabe el nombre. */
export const findCommander = async (name: string): Promise<Commander | undefined> =>
  (await searchLeaders(exactly(name)))[0];

export const searchCommanders = (query: string, signal?: AbortSignal) =>
  searchLeaders(`${query} is:commander`, signal);
/** En Oathbreaker, en vez de un comandante hay un planeswalker. */
export const searchOathbreakers = (query: string, signal?: AbortSignal) =>
  searchLeaders(`${query} is:oathbreaker`, signal);

async function searchLeaders(query: string, signal?: AbortSignal): Promise<Commander[]> {
  const found = await search(query, signal);
  return found.slice(0, 6).map((card) => {
    const face = card.image_uris ? card : card.card_faces?.[0];
    const artist = face?.artist ?? card.artist;
    return {
      name: card.name,
      ...(face?.image_uris?.art_crop ? { image: face.image_uris.art_crop } : {}),
      ...(artist ? { artist } : {}),
    };
  });
}

/** Las caras con texto propio; una carta normal es su única cara. */
export const facesOf = (card: RawCard): RawFace[] =>
  card.card_faces?.length ? card.card_faces : [card];

function printedName(card: RawCard) {
  const names = facesOf(card).map((face) => face.printed_name ?? '');
  return names.every(Boolean) ? names.join(' // ') : undefined;
}

function toCard(card: RawCard): Card {
  const printed = printedName(card);
  const thumb = (card.image_uris ?? card.card_faces?.[0]?.image_uris)?.small;
  return {
    id: card.id,
    name: card.name,
    ...(printed && printed !== card.name ? { printed } : {}),
    type: card.type_line ?? '',
    ...(thumb ? { thumb } : {}),
    faces: facesOf(card).map((face, index) => {
      // Las cartas partidas tienen una sola imagen para sus dos mitades.
      const image = face.image_uris?.normal ?? (index ? undefined : card.image_uris?.normal);
      const stats = face.power ? `${face.power}/${face.toughness}` : (face.loyalty ?? face.defense);
      return {
        name: face.name ?? card.name,
        cost: face.mana_cost ?? '',
        type: face.type_line ?? '',
        text: face.oracle_text ?? '',
        ...(stats ? { stats } : {}),
        ...(image ? { image } : {}),
      };
    }),
    legal: card.legalities?.commander === 'legal',
    banned: card.legalities?.commander === 'banned',
    gameChanger: card.game_changer === true,
  };
}

/** Busca cartas por nombre; en español acepta el nombre en los dos idiomas. */
export async function searchCards(
  query: string,
  spanish: boolean,
  signal?: AbortSignal,
): Promise<Card[]> {
  const found = await search(spanish ? `${query} (lang:en or lang:es)` : query, signal);
  // Primero la que se llama igual a lo escrito y luego las que empiezan así.
  const wanted = query.toLowerCase();
  const rank = ({ name, printed }: Card) => {
    const names = [name, printed ?? ''].map((value) => value.toLowerCase());
    if (names.includes(wanted)) return 0;
    return names.some((value) => value.startsWith(wanted)) ? 1 : 2;
  };
  return found
    .map(toCard)
    .sort((one, other) => rank(one) - rank(other))
    .slice(0, 12);
}

/** Aclaraciones oficiales y, en español, lo que dice la carta impresa. */
export async function loadCardDetails(
  { id, name }: Card,
  spanish: boolean,
  signal?: AbortSignal,
): Promise<CardDetails> {
  const [rulings, printed] = await Promise.allSettled([
    read<{ published_at: string; comment: string }>(`/cards/${id}/rulings`, signal),
    spanish ? search(`${exactly(name)} lang:es`, signal) : [],
  ]);
  const card =
    printed.status === 'fulfilled' ? printed.value.find((found) => found.name === name) : undefined;
  const translation = (card ? facesOf(card) : []).flatMap((face) =>
    face.printed_text
      ? [{ name: face.printed_name ?? face.name ?? name, text: face.printed_text }]
      : [],
  );
  return {
    ...(translation.length ? { translation } : {}),
    ...(rulings.status === 'fulfilled'
      ? {
          rulings: rulings.value.map(({ published_at, comment }) => ({
            date: published_at,
            text: comment,
          })),
        }
      : {}),
  };
}
