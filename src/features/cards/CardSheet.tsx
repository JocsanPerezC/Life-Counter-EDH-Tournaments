import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { CardDetail } from '@/features/cards/CardDetail';
import { useTexts } from '@/i18n';
import { searchCards, type Card } from '@/lib/scryfall';
import { useSearch } from '@/lib/useSearch';

/** Buscador de cartas para resolver dudas sin salir de la partida. */
export function CardSheet({ spanish, onClose }: { spanish: boolean; onClose: () => void }) {
  const t = useTexts();
  const [text, setText] = useState('');
  const [card, setCard] = useState<Card>();
  const input = useRef<HTMLInputElement>(null);
  const search = useCallback(
    (query: string, signal: AbortSignal) => searchCards(query, spanish, signal),
    [spanish],
  );
  const { found, failed, searching } = useSearch(text, search);
  // Al abrir se puede escribir de una vez; al volver de una carta, el teclado no tapa la lista.
  useEffect(() => {
    input.current?.focus();
  }, []);

  if (card)
    return (
      <Sheet
        key={card.id}
        title={card.printed ?? card.name}
        subtitle={card.printed && card.name}
        onClose={onClose}
        footer={
          <button type="button" className="button" onClick={() => setCard(undefined)}>
            <ArrowLeft aria-hidden="true" />
            {t.backToSearch}
          </button>
        }
      >
        <CardDetail card={card} spanish={spanish} />
      </Sheet>
    );
  return (
    <Sheet key="search" title={t.findCard} subtitle={t.findCardHint} onClose={onClose}>
      <section>
        <div className="field">
          <label>
            <span>{t.cardName}</span>
            <input
              ref={input}
              type="search"
              value={text}
              autoComplete="off"
              enterKeyHint="search"
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <p className="field__status" role="status">
            {searching && t.searching}
            {failed && t.searchFailed}
            {found?.length === 0 && t.cardsEmpty}
          </p>
        </div>
        {!!found?.length && (
          <ul className="results is-cards">
            {found.map((option) => (
              <li key={option.id}>
                <button type="button" onClick={() => setCard(option)}>
                  {option.thumb && <img src={option.thumb} alt="" loading="lazy" />}
                  <span>
                    <b>{option.printed ?? option.name}</b>
                    <small>{option.printed ? option.name : option.type}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Sheet>
  );
}
