import { useState } from 'react';
import { Handshake, Trophy } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { WIN_METHODS, lifeSeries, suggestMethod, survivor, type WinMethod } from '@/domain/archive';
import { elapsedAt, type Game } from '@/domain/game';
import { SeatDot } from '@/features/counter/SeatDot';
import { formatClock, seatName } from '@/features/counter/seats';
import { LifeChart } from '@/features/games/LifeChart';
import { useTexts } from '@/i18n';

/** Cierra la partida: quién ganó, cómo, y la gráfica. */
export function FinishSheet({
  game,
  onSave,
  onClose,
}: {
  game: Game;
  onSave: (result: { winner?: number; method?: WinMethod }) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const [winner, setWinner] = useState<number | 'draw' | undefined>(() => survivor(game));
  const [method, setMethod] = useState<WinMethod | undefined>(() => suggestMethod(game));
  const [duration] = useState(() => elapsedAt(game.clock, Date.now()));
  const [lives] = useState(() => lifeSeries(game));
  const names = game.counter.seats.map((_, index) => seatName(game.counter, index, t));
  const facts = [
    game.event,
    game.turn > 0 && t.turn(game.turn),
    duration > 0 && formatClock(duration),
  ].filter(Boolean);
  return (
    <Sheet
      title={t.finishGame}
      subtitle={facts.join(' · ')}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="button is-primary"
          disabled={winner === undefined}
          onClick={() => onSave(winner === 'draw' ? {} : { winner, method })}
        >
          <Trophy aria-hidden="true" />
          {t.saveRematch}
        </button>
      }
    >
      <section>
        <h3>{t.whoWon}</h3>
        <div className="grid-2" role="group" aria-label={t.whoWon}>
          {names.map((name, index) => (
            <button
              key={index}
              type="button"
              className="button"
              aria-pressed={winner === index}
              onClick={() => setWinner(index)}
            >
              <SeatDot index={index} />
              <span>{name}</span>
            </button>
          ))}
          <button
            type="button"
            className="button"
            aria-pressed={winner === 'draw'}
            onClick={() => setWinner('draw')}
          >
            <Handshake aria-hidden="true" />
            {t.draw}
          </button>
        </div>
        {typeof winner === 'number' && (
          <>
            <h3>
              {t.howWon} <small>({t.optional})</small>
            </h3>
            <div className="chips" role="group" aria-label={t.howWon}>
              {WIN_METHODS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={method === option}
                  onClick={() => setMethod((value) => (value === option ? undefined : option))}
                >
                  {t.methods[option]}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <LifeChart lives={lives} names={names} />
      </section>
    </Sheet>
  );
}
