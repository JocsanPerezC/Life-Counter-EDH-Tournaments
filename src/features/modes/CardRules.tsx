import { ManaText } from '@/features/cards/ManaText';
import { PlanarSymbol } from '@/features/modes/PlanarSymbol';
import { useTexts } from '@/i18n';
import type { ModeCard } from '@/lib/modeCards';

/** La línea que se cumple con la cara de caos, en los dos idiomas. */
const isChaos = (line: string) => /chaos|caos/i.test(line);

/** El arte y el texto de una carta del centro; `chaos` resalta la línea que se acaba de cumplir. */
export function CardRules({
  card,
  spanish,
  chaos = false,
}: {
  card: ModeCard;
  spanish: boolean;
  chaos?: boolean;
}) {
  const t = useTexts();
  const text = (spanish && card.spanish?.text) || card.text;
  return (
    <>
      {card.image && (
        <div className="mode-art">
          <img src={card.image} alt="" />
        </div>
      )}
      {text.split('\n').map((line, index) => (
        <p
          key={index}
          className={`mode-rule${isChaos(line) ? ' is-chaos' : ''}${isChaos(line) && chaos ? ' is-hit' : ''}`}
        >
          {isChaos(line) && <PlanarSymbol roll="chaos" />}
          <span>
            <ManaText text={line} />
          </span>
        </p>
      ))}
      <p className="hint">
        {spanish && !card.spanish && `${t.englishOnly} `}
        {card.artist && t.artBy(card.artist)}
      </p>
    </>
  );
}
