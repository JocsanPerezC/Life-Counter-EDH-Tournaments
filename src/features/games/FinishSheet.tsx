import { useState } from 'react';
import { Send, Trophy } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { lifeSeries, outcome, suggestMethod } from '@/domain/archive';
import { winnerCounts } from '@/domain/formats';
import { elapsedAt, type Game } from '@/domain/game';
import { emptyDraft, isComplete, type ResultDraft } from '@/domain/tournament';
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
    const winners = outcome(game);
    const method = winners === 'draw' ? undefined : suggestMethod(game);
    return {
      ...emptyDraft(counter.players),
      ...(winners ? { winners } : {}),
      ...(method ? { method } : {}),
    };
  });
  const [duration] = useState(() => elapsedAt(game.clock, Date.now()));
  const [lives] = useState(() => lifeSeries(game));
  // El torneo guarda el formato como lo escribió quien organiza.
  const format = tournament?.format ?? game.format;
  const names = counter.seats.map((_, index) => seatName(counter, index, t));
  const facts = [
    tournament ? t.tableLabel(tournament.name, tournament.round, tournament.table) : game.event,
    !tournament && game.format !== 'Commander' && game.format,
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
          disabled={!isComplete(draft, winnerCounts(format, counter.players))}
          onClick={() => onSave(draft)}
        >
          {tournament ? <Send aria-hidden="true" /> : <Trophy aria-hidden="true" />}
          {tournament ? t.sendResult : t.saveRematch}
        </button>
      }
    >
      <ResultFields
        names={names}
        format={format}
        rules={tournament}
        draft={draft}
        onChange={setDraft}
      />
      <section>
        <LifeChart lives={lives} names={names} />
      </section>
    </Sheet>
  );
}
