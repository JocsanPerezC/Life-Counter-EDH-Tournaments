import { useState } from 'react';
import type { Person } from '@/domain/archive';
import { useTexts } from '@/i18n';
import type { Account } from '@/lib/edh';

const PEOPLE_LIMIT = 12;

/** Sienta a alguien conocido: tu cuenta con uno de tus mazos, tus amigos o con quien ya jugaste. */
export function PeoplePicker({
  account,
  known,
  seated,
  onPick,
}: {
  account: Account | null;
  known: Person[];
  /** Nombres que ya están en la mesa. */
  seated: string[];
  onPick: (person: Person) => void;
}) {
  const t = useTexts();
  const [decksOpen, setDecksOpen] = useState(false);
  const people = new Map<string, Person>();
  // Lo último que jugó cada quien en esta mesa pesa más que el dato de la cuenta.
  for (const person of [...known, ...(account?.friends ?? [])])
    if (person.name !== account?.nickname && !people.has(person.name))
      people.set(person.name, person);
  const options = [...people.values()].filter(({ name }) => !seated.includes(name));
  const me = account && !seated.includes(account.nickname) ? account : undefined;
  if (!options.length && !me) return null;
  return (
    <>
      <h3>{t.seatSomeone}</h3>
      <div className="chips">
        {me && (
          <button
            type="button"
            className="is-me"
            aria-expanded={me.decks.length ? decksOpen : undefined}
            onClick={() =>
              me.decks.length ? setDecksOpen((value) => !value) : onPick({ name: me.nickname })
            }
          >
            {t.you(me.nickname)}
          </button>
        )}
        {options.slice(0, PEOPLE_LIMIT).map((person) => (
          <button key={person.name} type="button" onClick={() => onPick(person)}>
            {person.name}
          </button>
        ))}
      </div>
      {me && decksOpen && (
        <ul className="results is-decks" aria-label={t.yourDecks}>
          {me.decks.map((deck) => (
            <li key={deck.id}>
              <button
                type="button"
                onClick={() =>
                  onPick({
                    name: me.nickname,
                    ...(deck.commander ? { commander: deck.commander } : {}),
                  })
                }
              >
                {deck.commander?.image && <img src={deck.commander.image} alt="" loading="lazy" />}
                <span>
                  {deck.name}
                  {deck.commander && <small>{deck.commander.name}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
