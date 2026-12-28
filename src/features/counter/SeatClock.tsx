import { useEffect, useRef } from 'react';
import { seatTime, type Game } from '@/domain/game';
import { formatClock } from '@/features/counter/seats';
import { useNow } from '@/features/counter/useNow';
import type { Settings } from '@/lib/settings';

/** Últimos segundos en que el temporizador avisa. */
const WARNING = 30_000;

/** Tiempo de un jugador: cronómetro o temporizador, según los ajustes de la mesa. */
export function SeatClock({
  game,
  index,
  settings: { timer, timerScope, timerMinutes },
  onExpire,
}: {
  game: Game;
  index: number;
  settings: Settings;
  onExpire: () => void;
}) {
  const active = game.active === index;
  const running = active && game.clock.since !== undefined;
  const now = useNow(running, game.clock);
  const used = seatTime(game, index, now)[timerScope];
  const left = timerMinutes * 60_000 - used;
  const over = timer === 'down' && left <= 0;

  // Avisa una sola vez, justo cuando se acaba; no al abrir la app con el tiempo ya vencido.
  const wasOver = useRef(over);
  useEffect(() => {
    if (over && !wasOver.current && running) onExpire();
    wasOver.current = over;
  });

  // Por turno, solo tiene sentido el de quien está jugando.
  if (timerScope === 'turn' && !active) return null;
  if (timer === 'up') return <time>{formatClock(used)}</time>;
  const state = over ? 'is-over' : left <= WARNING ? 'is-ending' : undefined;
  // Vencido sigue contando: se ve cuánto se pasó.
  return (
    <time className={state}>
      {over ? `−${formatClock(-left)}` : formatClock(Math.ceil(left / 1000) * 1000)}
    </time>
  );
}
