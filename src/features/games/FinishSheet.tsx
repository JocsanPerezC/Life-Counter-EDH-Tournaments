import { useState } from 'react';
import { Send, Trophy } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { lifeSeries, suggestMethod, survivor } from '@/domain/archive';
import { elapsedAt, type Game } from '@/domain/game';
import { emptyDraft, isComplete, winnerCounts, type ResultDraft } from '@/domain/tournament';
import { formatClock, seatName } from '@/features/counter/seats';
import { LifeChart } from '@/features/games/LifeChart';
import { ResultFields } from '@/features/games/ResultFields';
import { useTexts } from '@/i18n';

/** Cierra la partida: quién ganó, cómo, y la gráfica. La del torneo se envía al guardarla. */
export function FinishSheet({
  game,
  onSave,
  onClose,
}: {
  game: Game;
  onSave: (draft: ResultDraft) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const { tournament, counter } = game;
  const [draft, setDraft] = useState<ResultDraft>(() => {
    const winner = survivor(game);
    const method = suggestMethod(game);
    return {
      ...emptyDraft(counter.players),
      ...(winner === undefined ? {} : { winners: [winner] }),
      ...(method ? { method } : {}),
    };
  });
  const [duration] = useState(() => elapsedAt(game.clock, Date.now()));
  const [lives] = useState(() => lifeSeries(game));
  const names = counter.seats.map((_, index) => seatName(counter, index, t));
  const facts = [
    tournament ? t.tableLabel(tournament.name, tournament.round, tournament.table) : game.event,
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
          disabled={!isComplete(draft, winnerCounts(tournament?.format, counter.players))}
          onClick={() => onSave(draft)}
        >
          {tournament ? <Send aria-hidden="true" /> : <Trophy aria-hidden="true" />}
          {tournament ? t.sendResult : t.saveRematch}
        </button>
      }
    >
      <ResultFields names={names} rules={tournament} draft={draft} onChange={setDraft} />
      <section>
        <LifeChart lives={lives} names={names} />
      </section>
    </Sheet>
  );
}
