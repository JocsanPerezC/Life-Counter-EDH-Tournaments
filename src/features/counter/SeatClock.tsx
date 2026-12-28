import { useEffect, useRef } from 'react';
import { activeSeats, elapsedAt, seatTime, type Game } from '@/domain/game';
import { formatClock } from '@/features/counter/seats';
import { useNow } from '@/features/counter/useNow';
import type { Settings } from '@/lib/settings';

/** Últimos segundos en que el temporizador avisa. */
const WARNING = 30_000;

/** Un tiempo en pantalla: cronómetro que sube o temporizador que baja, según los ajustes. */
function Time({
  used,
  running,
  settings: { timer, timerMinutes },
  onExpire,
}: {
  used: number;
  running: boolean;
  settings: Settings;
  onExpire: () => void;
}) {
  const left = timerMinutes * 60_000 - used;
  const over = timer === 'down' && left <= 0;
  // Avisa una sola vez, justo cuando se acaba; no al abrir la app con el tiempo ya vencido.
  const wasOver = useRef(over);
  useEffect(() => {
    if (over && !wasOver.current && running) onExpire();
    wasOver.current = over;
  });
  if (timer === 'up') return <time>{formatClock(used)}</time>;
  const state = over ? 'is-over' : left <= WARNING ? 'is-ending' : undefined;
  // Vencido sigue contando: se ve cuánto se pasó.
  return (
    <time className={state}>
      {over ? `−${formatClock(-left)}` : formatClock(Math.ceil(left / 1000) * 1000)}
    </time>
  );
}

type Props = { game: Game; settings: Settings; onExpire: () => void };

/** Tiempo de un jugador. */
export function SeatClock({ game, index, settings, onExpire }: Props & { index: number }) {
  const active = activeSeats(game).includes(index);
  const running = active && game.clock.since !== undefined;
  const now = useNow(running, game.clock);
  // Por turno, solo tiene sentido el de quien está jugando.
  if (settings.timerScope === 'turn' && !active) return null;
  const used = seatTime(game, index, now)[settings.timerScope];
  return <Time used={used} running={running} settings={settings} onExpire={onExpire} />;
}

/** Sin turnos no se sabe de quién es el tiempo: hay uno solo para toda la mesa. */
export function TableClock({ game, settings, onExpire }: Props) {
  const running = game.clock.since !== undefined;
  const now = useNow(running, game.clock);
  const used = elapsedAt(game.clock, now);
  return <Time used={used} running={running} settings={settings} onExpire={onExpire} />;
}
