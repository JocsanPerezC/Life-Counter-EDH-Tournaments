import { useEffect, useState } from 'react';
import { ManaText } from '@/features/cards/ManaText';
import { useTexts } from '@/i18n';
import { loadCardDetails, type Card, type CardDetails } from '@/lib/scryfall';

/** Una carta: imagen, texto oficial, texto en español y aclaraciones de reglas. */
export function CardDetail({ card, spanish }: { card: Card; spanish: boolean }) {
  const t = useTexts();
  const [details, setDetails] = useState<CardDetails>();
  useEffect(() => {
    const controller = new AbortController();
    void loadCardDetails(card, spanish, controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setDetails(loaded);
    });
    return () => controller.abort();
  }, [card, spanish]);
  const rulings = details?.rulings;
  return (
    <>
      <section>
        <div className="card-images">
          {card.faces.map(
            (face) =>
              face.image && <img key={face.name} src={face.image} alt={t.cardImage(face.name)} />,
          )}
        </div>
        <p className="card-tags">
          {card.legal && <span className="is-good">{t.legal}</span>}
          {card.banned && <span className="is-bad">{t.banned}</span>}
          {!card.legal && !card.banned && <span className="is-bad">{t.notLegal}</span>}
          {card.gameChanger && <span>Game Changer</span>}
        </p>
      </section>
      <section>
        {details?.translation && (
          <>
            <h3>{t.printedText}</h3>
            {details.translation.map((face) => (
              <p key={face.name} className="card-text">
                <b>{face.name}</b>
                {'\n'}
                <ManaText text={face.text} />
              </p>
            ))}
          </>
        )}
        <h3>{t.officialText}</h3>
        {card.faces.map((face) => (
          <div key={face.name} className="card-text">
            <p>
              <b>{face.name}</b> <ManaText text={face.cost} />
              <small>
                {face.type}
                {face.stats && ` · ${face.stats}`}
              </small>
            </p>
            {face.text && (
              <p>
                <ManaText text={face.text} />
              </p>
            )}
          </div>
        ))}
      </section>
      <section>
        <h3>{t.rulings}</h3>
        {!details && <p className="hint">{t.loading}</p>}
        {details && !rulings && <p className="hint">{t.searchFailed}</p>}
        {rulings?.length === 0 && <p className="hint">{t.noRulings}</p>}
        {!!rulings?.length && (
          <ul className="rulings">
            {rulings.map((ruling, index) => (
              <li key={index}>
                <ManaText text={ruling.text} />
                <small>{ruling.date}</small>
              </li>
            ))}
          </ul>
        )}
        <p className="hint">{t.cardSource}</p>
      </section>
    </>
  );
}
