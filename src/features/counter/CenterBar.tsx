import {
  Crown,
  Droplets,
  Handshake,
  History,
  Menu,
  Moon,
  Pause,
  Play,
  Sun,
  Trophy,
  Undo2,
} from 'lucide-react';
import { elapsedAt, type Game } from '@/domain/game';
import { totalMana, type Pool } from '@/domain/mana';
import { MainButton } from '@/features/counter/MainButton';
import { formatClock } from '@/features/counter/seats';
import { TableClock } from '@/features/counter/SeatClock';
import { useNow } from '@/features/counter/useNow';
import { useTexts } from '@/i18n';
import type { Settings } from '@/lib/settings';

/** Franja del centro: deshacer, turno y reloj, pasar turno y menú. */
export function CenterBar({
  game,
  settings,
  gridRow,
  busy,
  ended,
  starter,
  onUndo,
  onClock,
  onExpire,
  onNext,
  onStart,
  onHistory,
  onMenu,
  onFinish,
  pool,
  onMana,
}: {
  game: Game;
  settings: Settings;
  gridRow: number;
  busy: boolean;
  /** Ya no queda duda de cómo terminó: en vez de turnos ofrece cerrar la partida. */
  ended?: 'win' | 'draw';
  /** Quien empieza, si el formato ya lo dice. */
  starter?: string;
  onUndo: () => void;
  onClock: () => void;
  /** Se acabó el tiempo de la mesa. */
  onExpire: () => void;
  onNext: () => void;
  onStart: () => void;
  onHistory: () => void;
  onMenu: () => void;
  onFinish: () => void;
  pool: Pool;
  onMana: () => void;
}) {
  const t = useTexts();
  const { turns, clock } = settings;
  const running = clock && game.clock.since !== undefined;
  const now = useNow(running, game.clock);
  const time = formatClock(elapsedAt(game.clock, now));
  const mana = totalMana(pool);
  const { daytime } = game.counter;
  const passing = !ended && turns && game.active !== undefined;
  return (
    <nav className={`center-bar${passing ? ' is-passing' : ''}`} style={{ gridRow }}>
      <button
        type="button"
        className="is-undo"
        aria-label={t.undo}
        disabled={busy || !game.log.length}
        onClick={onUndo}
      >
        <Undo2 aria-hidden="true" />
      </button>
      {ended && (
        <MainButton table={game.tournament} className="is-wide is-winner" onClick={onFinish}>
          {ended === 'draw' ? <Handshake aria-hidden="true" /> : <Trophy aria-hidden="true" />}
          {ended === 'draw' ? t.finishDraw : t.finishGame}
        </MainButton>
      )}
      {!ended && !turns && clock && (
        <MainButton
          table={game.tournament}
          className="is-wide is-turn"
          disabled={busy}
          onClick={onClock}
        >
          <span className={running ? undefined : 'is-paused'}>
            {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            <TableClock game={game} settings={settings} onExpire={onExpire} />
          </span>
          <b key={String(running)}>
            {running ? t.pause : game.clock.elapsed > 0 ? t.resume : t.startClock}
          </b>
        </MainButton>
      )}
      {!ended && !turns && !clock && (
        <MainButton table={game.tournament} className="is-wide" onClick={onHistory}>
          <History aria-hidden="true" />
          {t.history}
        </MainButton>
      )}
      {!ended && turns && game.active === undefined && (
        <MainButton
          table={game.tournament}
          className="is-wide is-primary"
          disabled={busy}
          onClick={onStart}
        >
          <Crown aria-hidden="true" />
          {starter === undefined ? t.start : t.starts(starter)}
        </MainButton>
      )}
      {passing && (
        <>
          {clock ? (
            <button
              type="button"
              className={`is-wide is-turn${time.length > 5 ? ' is-long' : ''}`}
              aria-label={`${t.turn(game.turn)}, ${time}. ${running ? t.pauseClock : t.resumeClock}`}
              onClick={onClock}
            >
              <b key={game.turn}>{t.turn(game.turn)}</b>
              <span className={running ? undefined : 'is-paused'}>
                {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                {time}
              </span>
            </button>
          ) : (
            <p className="is-turn">
              <b key={game.turn}>{t.turn(game.turn)}</b>
            </p>
          )}
          <MainButton table={game.tournament} className="is-primary is-next" onClick={onNext}>
            {t.nextTurn}
          </MainButton>
        </>
      )}
      <button
        type="button"
        className="has-badge"
        aria-label={t.manaButton(mana, pool.storm)}
        disabled={busy}
        onClick={onMana}
      >
        <Droplets aria-hidden="true" />
        {mana + pool.storm > 0 && (
          <small key={`${mana}-${pool.storm}`}>
            {[mana > 0 && mana, pool.storm > 0 && `S${pool.storm}`].filter(Boolean).join(' · ')}
          </small>
        )}
      </button>
      <button
        type="button"
        className="has-badge"
        aria-label={daytime ? `${t.menu}. ${t.daytimes[daytime]}` : t.menu}
        disabled={busy}
        onClick={onMenu}
      >
        <Menu aria-hidden="true" />
        {daytime && (
          <small key={daytime}>
            {daytime === 'night' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </small>
        )}
      </button>
    </nav>
  );
}
