import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Commander } from '@/domain/lifeCounter';
import { useTexts } from '@/i18n';
import { searchCommanders } from '@/lib/scryfall';

type Search = { query: string; found?: Commander[]; failed?: boolean };

/** Elige el comandante de un asiento; su arte queda de fondo. */
export function CommanderPicker({
  commander,
  onPick,
}: {
  commander?: Commander;
  onPick: (commander: Commander | undefined) => void;
}) {
  const t = useTexts();
  const [text, setText] = useState('');
  const [search, setSearch] = useState<Search>();
  const query = text.trim();
  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchCommanders(query, controller.signal).then(
        (found) => setSearch({ query, found }),
        () => {
          if (!controller.signal.aborted) setSearch({ query, failed: true });
        },
      );
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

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

  const current = query.length >= 2 && search?.query === query ? search : undefined;
  return (
    <div className="field">
      <label>
        <span>{t.commander}</span>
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
        {query.length >= 2 && !current && t.searching}
        {current?.failed && t.searchFailed}
        {current?.found?.length === 0 && t.searchEmpty}
      </p>
      {!!current?.found?.length && (
        <ul className="results">
          {current.found.map((option) => (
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
