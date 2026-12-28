import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  dealCards,
  hasCounters,
  isOngoing,
  isPhenomenon,
  loadModeCards,
  type ModeCard,
} from '@/lib/modeCards';

const stored = new Map<string, string>();
const answer = (data: unknown, next?: string) => ({
  ok: true,
  json: async () => ({ data, ...(next ? { next_page: next } : {}) }),
});
const plane = (name: string, text: string, extra = {}) => ({
  id: name,
  name,
  type_line: 'Plane — Prueba',
  oracle_text: text,
  image_uris: { art_crop: `https://cards.scryfall.io/art_crop/${name}.jpg` },
  artist: 'Alguien',
  ...extra,
});

beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('cartas de los modos', () => {
  it('junta las páginas y el español, deja fuera las que no se pueden jugar y las guarda', async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url === 'https://pagina-2')
        return answer([
          plane('Reveal', 'Reveal the top card of your planar deck.'),
          plane('Aether', 'Each blank roll of the planar die is chaos.', {
            type_line: 'Phenomenon',
          }),
          plane('Mutual', 'Each player draws four cards.', { type_line: 'Phenomenon' }),
        ]);
      if (url.includes('lang%3Aes'))
        return answer([
          plane('Akoum', '', {
            printed_name: 'Akoum',
            printed_type_line: 'Plano — Zendikar',
            printed_text: 'Texto',
          }),
        ]);
      return answer([plane('Akoum', 'Text')], 'https://pagina-2');
    });
    vi.stubGlobal('fetch', fetch);
    const cards = await loadModeCards('planechase', 0);
    expect(cards.map(({ id }) => id)).toEqual(['Akoum', 'Mutual']);
    expect(cards[0]).toEqual({
      id: 'Akoum',
      type: 'Plane — Prueba',
      text: 'Text',
      image: 'https://cards.scryfall.io/art_crop/Akoum.jpg',
      artist: 'Alguien',
      spanish: { name: 'Akoum', type: 'Plano — Zendikar', text: 'Texto' },
    });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(await loadModeCards('planechase', 1000)).toEqual(cards);
    expect(fetch).toHaveBeenCalledTimes(3);
    // Pasado un tiempo se actualizan, y sin conexión siguen sirviendo las guardadas.
    const later = 100 * 24 * 60 * 60 * 1000;
    fetch.mockRejectedValueOnce(new TypeError('network'));
    expect(await loadModeCards('planechase', later)).toEqual(cards);
    await loadModeCards('planechase', later);
    expect(fetch).toHaveBeenCalledTimes(7);
    expect(dealCards('planechase', cards, 4, (max) => max)).toEqual(['Akoum', 'Mutual']);
    expect(dealCards('bounty', cards, 4, () => 1)).toHaveLength(2);
  });

  it('las recompensas son una cara de una ficha, sin versión en español', async () => {
    const fetch = vi.fn(async (_url: string) =>
      answer([
        {
          id: 'b',
          name: 'Bounty: Lord Fajjal // Wanted!',
          card_faces: [
            {
              name: 'Bounty: Lord Fajjal',
              type_line: 'Card',
              oracle_text: 'At the beginning…',
              image_uris: { art_crop: 'https://cards.scryfall.io/art_crop/b.jpg' },
            },
            { name: 'Wanted!', oracle_text: 'Rewards' },
          ],
        },
      ]),
    );
    vi.stubGlobal('fetch', fetch);
    const [card] = await loadModeCards('bounty', 0);
    expect(card).toMatchObject({ id: 'Lord Fajjal', image: expect.stringContaining('/b.jpg') });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sin conexión falla y no guarda nada', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network');
    });
    await expect(loadModeCards('archenemy', 0)).rejects.toThrow();
    expect(stored.size).toBe(0);
  });

  it('reconoce fenómenos, planes continuos y planos con contadores', () => {
    const card = (type: string, text = '', id = 'Aretopolis'): ModeCard => ({ id, type, text });
    expect(isPhenomenon(card('Phenomenon'))).toBe(true);
    expect([card('Ongoing Scheme'), card('Scheme')].map(isOngoing)).toEqual([true, false]);
    expect(hasCounters(card('Plane', 'put a scroll counter on Aretopolis, then…'))).toBe(true);
    expect(hasCounters(card('Plane', 'put a +1/+1 counter on target creature'))).toBe(false);
  });
});
