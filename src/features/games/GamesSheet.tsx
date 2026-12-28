import { useState } from 'react';
import { ChevronDown, Handshake, Trash2, Trophy } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import { firstPlayerWins, tally, winnersOf, type ArchivedGame } from '@/domain/archive';
import { SeatDot } from '@/features/counter/SeatDot';
import { formatClock } from '@/features/counter/seats';
import { LifeChart } from '@/features/games/LifeChart';
import { useTexts } from '@/i18n';

type Tab = 'games' | 'people' | 'commanders';

function GameCard({ game, onDelete }: { game: ArchivedGame; onDelete: () => void }) {
  const t = useTexts();
  const [open, setOpen] = useState(false);
  const names = game.players.map((player, index) => player.name ?? t.player(index + 1));
  const winners = winnersOf(game);
  const date = new Intl.DateTimeFormat(document.documentElement.lang, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(game.endedAt);
  const facts = [
    game.method && t.methods[game.method],
    game.turns > 0 && t.turn(game.turns),
    game.duration > 0 && formatClock(game.duration),
  ].filter(Boolean);
  return (
    <li className="card">
      <button
        type="button"
        className="card__head"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {game.winner === undefined ? (
          <Handshake aria-hidden="true" />
        ) : (
          <Trophy aria-hidden="true" />
        )}
        <span>
          <b>{winners.length ? t.won(winners.map((seat) => names[seat])) : t.draw}</b>
          <small>{[date, ...facts].join(' · ')}</small>
          {game.event && <small>{game.event}</small>}
        </span>
        <ChevronDown aria-hidden="true" className="card__arrow" />
      </button>
      {open && (
        <div className="card__body">
          <ul className="results">
            {game.players.map((player, index) => (
              <li className="results__row" key={index}>
                <SeatDot index={index} />
                <span>
                  {names[index]}
                  {(player.commander ||
                    game.first === index ||
                    player.mulligans ||
                    player.time !== undefined) && (
                    <small>
                      {[
                        player.commander?.name,
                        game.first === index && t.wentFirst,
                        player.mulligans && t.mulliganCount(player.mulligans),
                        player.time !== undefined && formatClock(player.time),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  )}
                </span>
                <b>{player.life}</b>
              </li>
            ))}
          </ul>
          <LifeChart lives={game.lives} names={names} />
          <button type="button" className="button is-danger is-full" onClick={onDelete}>
            <Trash2 aria-hidden="true" />
            {t.deleteGame}
          </button>
        </div>
      )}
    </li>
  );
}

/** Partidas guardadas y quién gana más, por persona y por comandante. */
export function GamesSheet({
  archive,
  onDelete,
  onClose,
}: {
  archive: ArchivedGame[];
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const [tab, setTab] = useState<Tab>('games');
  const [target, setTarget] = useState<string>();
  const tabs: Record<Tab, string> = {
    games: t.gamesTab,
    people: t.peopleTab,
    commanders: t.commandersTab,
  };
  const ranking = tab === 'games' ? [] : tally(archive, tab === 'people' ? 'name' : 'commander');
  const first = firstPlayerWins(archive);
  return (
    <Sheet title={t.games} onClose={onClose}>
      <div className="segments is-tabs" role="group" aria-label={t.games}>
        {(Object.keys(tabs) as Tab[]).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={tab === option}
            onClick={() => setTab(option)}
          >
            {tabs[option]}
          </button>
        ))}
      </div>
      {tab === 'games' && (
        <section className="is-full">
          {!archive.length && <p className="empty">{t.gamesEmpty}</p>}
          <ul className="cards">
            {archive.map((game) => (
              <GameCard key={game.id} game={game} onDelete={() => setTarget(game.id)} />
            ))}
          </ul>
        </section>
      )}
      {tab !== 'games' && (
        <section className="is-full">
          {tab === 'people' && first.games > 0 && (
            <p className="hint">{t.firstWins(first.wins, first.games)}</p>
          )}
          {!ranking.length && (
            <p className="empty">{tab === 'people' ? t.peopleEmpty : t.commandersEmpty}</p>
          )}
          <ol className="results">
            {ranking.map((row) => (
              <li className="results__row" key={row.key}>
                {row.commander?.image && <img src={row.commander.image} alt="" loading="lazy" />}
                <span>
                  {row.key}
                  <small>{t.winsOf(row.wins, row.games)}</small>
                </span>
                <b>{Math.round((row.wins / row.games) * 100)} %</b>
              </li>
            ))}
          </ol>
        </section>
      )}
      {target !== undefined && (
        <ConfirmDialog
          title={t.deleteGameTitle}
          text={t.deleteGameText}
          action={t.delete}
          onCancel={() => setTarget(undefined)}
          onConfirm={() => {
            onDelete(target);
            setTarget(undefined);
          }}
        />
      )}
    </Sheet>
  );
}
