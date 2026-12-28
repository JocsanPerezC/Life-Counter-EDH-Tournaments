// Búsqueda de comandantes en Scryfall (API pública, sin clave). Pide no superar ~10 solicitudes
// por segundo: quien la use debe esperar a que se deje de escribir.
import type { Commander } from '@/domain/lifeCounter';

type Face = { image_uris?: { art_crop?: string }; artist?: string };
type Card = Face & { name: string; card_faces?: Face[] };

/** El arte de un comandante del que solo se sabe el nombre. */
export const findCommander = async (name: string): Promise<Commander | undefined> =>
  (await searchCommanders(`!"${name.replaceAll('"', '')}"`))[0];

export async function searchCommanders(query: string, signal?: AbortSignal): Promise<Commander[]> {
  const params = new URLSearchParams({ q: `${query} is:commander`, order: 'edhrec' });
  const response = await fetch(`https://api.scryfall.com/cards/search?${params}`, { signal });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error('scryfall');
  const body = (await response.json()) as { data?: Card[] };
  return (body.data ?? []).slice(0, 6).map((card) => {
    const face = card.image_uris ? card : card.card_faces?.[0];
    const artist = face?.artist ?? card.artist;
    return {
      name: card.name,
      ...(face?.image_uris?.art_crop ? { image: face.image_uris.art_crop } : {}),
      ...(artist ? { artist } : {}),
    };
  });
}
