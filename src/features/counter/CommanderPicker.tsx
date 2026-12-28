import { useState } from 'react';
import { X } from 'lucide-react';
import type { Commander } from '@/domain/lifeCounter';
import { useTexts } from '@/i18n';
import { searchCommanders, searchOathbreakers } from '@/lib/scryfall';
import { useSearch } from '@/lib/useSearch';

/** Elige el comandante de un asiento; su arte queda de fondo. */
export function CommanderPicker({
  commander,
  oathbreaker,
  onPick,
}: {
  commander?: Commander;
  /** En ese formato, en vez de un comandante se busca un planeswalker. */
  oathbreaker: boolean;
  onPick: (commander: Commander | undefined) => void;
}) {
  const t = useTexts();
  const [text, setText] = useState('');
  const { found, failed, searching } = useSearch(
    text,
    oathbreaker ? searchOathbreakers : searchCommanders,
  );

  if (commander)
    return (
      <div className="picked">
        {commander.image && <img src={commander.image} alt="" />}
        <div>
          <b>{commander.name}</b>
          {commander.artist && <small>{t.artBy(commander.artist)}</small>}
        </div>
        <button
          type="button"
          className="round-button"
          aria-label={t.removeCommander}
          onClick={() => onPick(undefined)}
        >
          <X aria-hidden="true" />
        </button>
      </div>
    );

  return (
    <div className="field">
      <label>
        <span>{oathbreaker ? t.oathbreaker : t.commander}</span>
        <input
          type="search"
          value={text}
          placeholder={t.commanderHint}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <p className="field__status" role="status">
        {searching && t.searching}
        {failed && t.searchFailed}
        {found?.length === 0 && t.searchEmpty}
      </p>
      {!!found?.length && (
        <ul className="results">
          {found.map((option) => (
            <li key={option.name}>
              <button
                type="button"
                onClick={() => {
                  setText('');
                  onPick(option);
                }}
              >
                {option.image && <img src={option.image} alt="" loading="lazy" />}
                {option.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
