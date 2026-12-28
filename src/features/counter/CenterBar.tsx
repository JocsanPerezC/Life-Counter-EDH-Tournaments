import { useEffect, useState } from 'react';
import { Crown, History, Menu, SkipForward, Trophy, Undo2 } from 'lucide-react';
import { elapsedAt, type Game } from '@/domain/game';
import { formatClock } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

/** Franja del centro: deshacer, turno y reloj, pasar turno y menú. */
export function CenterBar({
  game,
  turns,
  gridRow,
  busy,
  ended,
  onUndo,
  onClock,
  onNext,
  onStart,
  onHistory,
  onMenu,
  onFinish,
}: {
  game: Game;
  turns: boolean;
  gridRow: number;
  busy: boolean;
  /** Queda una sola persona: en vez de turnos ofrece cerrar la partida. */
  ended: boolean;
  onUndo: () => void;
  onClock: () => void;
  onNext: () => void;
  onStart: () => void;
  onHistory: () => void;
  onMenu: () => void;
  onFinish: () => void;
}) {
  const t = useTexts();
  const running = turns && game.clock.since !== undefined;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [running, game.clock]);
  const time = formatClock(elapsedAt(game.clock, now));
  return (
    <nav className="center-bar" style={{ gridRow }}>
      <button
        type="button"
        aria-label={t.undo}
        disabled={busy || !game.log.length}
        onClick={onUndo}
      >
        <Undo2 aria-hidden="true" />
      </button>
      {ended && (
        <button type="button" className="is-wide is-winner" onClick={onFinish}>
          <Trophy aria-hidden="true" />
          {t.finishGame}
        </button>
      )}
      {!ended && !turns && (
        <button type="button" className="is-wide" onClick={onHistory}>
          <History aria-hidden="true" />
          {t.history}
        </button>
      )}
      {!ended && turns && game.active === undefined && (
        <button type="button" className="is-wide is-primary" disabled={busy} onClick={onStart}>
          <Crown aria-hidden="true" />
          {t.start}
        </button>
      )}
      {!ended && turns && game.active !== undefined && (
        <>
          <button
            type="button"
            className="is-wide"
            aria-label={`${t.turn(game.turn)}, ${time}. ${running ? t.pauseClock : t.resumeClock}`}
            onClick={onClock}
          >
            <b key={game.turn}>{t.turn(game.turn)}</b>
            <span className={running ? '' : 'is-paused'}>{time}</span>
          </button>
          <button type="button" className="is-primary" aria-label={t.nextTurn} onClick={onNext}>
            <SkipForward aria-hidden="true" />
          </button>
        </>
      )}
      <button type="button" aria-label={t.menu} disabled={busy} onClick={onMenu}>
        <Menu aria-hidden="true" />
      </button>
    </nav>
  );
}
