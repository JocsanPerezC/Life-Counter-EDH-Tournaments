import { useEffect, useState } from 'react';
import {
  giveTurn,
  newGame,
  passTurn,
  play,
  restartGame,
  restoreGame,
  rewindTo,
  toggleClock,
  undo,
  type Game,
} from '@/domain/game';
import { placeSeats, rowCount, turnOrder } from '@/domain/layouts';
import { changeLife, freshCounter, type CounterState } from '@/domain/lifeCounter';
import { CenterBar } from '@/features/counter/CenterBar';
import { random } from '@/features/counter/chance';
import { HistorySheet } from '@/features/counter/HistorySheet';
import { MenuSheet } from '@/features/counter/MenuSheet';
import { Seat } from '@/features/counter/Seat';
import { SeatSheet } from '@/features/counter/SeatSheet';
import { seatName } from '@/features/counter/seats';
import { useRoulette } from '@/features/counter/useRoulette';
import { useSheet } from '@/features/counter/useSheet';
import { useTexts } from '@/i18n';
import { useWakeLock, vibrate } from '@/lib/device';
import type { Settings } from '@/lib/settings';
import { readStored, writeStored } from '@/lib/storage';

const GAME_KEY = 'life-counter.game';

const loadGame = (): Game =>
  restoreGame(readStored(GAME_KEY), Date.now()) ?? newGame(freshCounter(4, 40));

export function CounterScreen({
  settings,
  onSettings,
}: {
  settings: Settings;
  onSettings: (settings: Settings) => void;
}) {
  const t = useTexts();
  const [game, setGame] = useState(loadGame);
  const { sheet, open, close } = useSheet();
  const { highlighted, spinning, spin } = useRoulette();
  const [announcement, setAnnouncement] = useState('');
  // Cambia al deshacer o reiniciar: los asientos olvidan el «−3» que estaban mostrando.
  const [round, setRound] = useState(0);
  useWakeLock();
  useEffect(() => writeStored(GAME_KEY, game), [game]);

  const { counter, layout } = game;
  const places = placeSeats(counter.players, layout);
  const rows = rowCount(places);
  const barAfter = Math.ceil(rows / 2);
  const tap = (milliseconds = 8) => {
    if (settings.vibration) vibrate(milliseconds);
  };
  const change = (next: (state: CounterState) => CounterState) => {
    const now = Date.now();
    setGame((current) => play(current, next, now));
  };
  const jump = (next: (current: Game) => Game) => {
    setGame(next);
    setRound((value) => value + 1);
  };
  const turnTo = (seat: number) => {
    const now = Date.now();
    setGame((current) => giveTurn(current, seat, now));
  };
  const chooseFirst = () => {
    close();
    setAnnouncement('');
    const order = turnOrder(counter.players, layout);
    const chosen = random(counter.players) - 1;
    spin(order, chosen, () => {
      turnTo(chosen);
      tap(60);
      setAnnouncement(t.starts(seatName(counter, chosen, t)));
    });
  };

  return (
    <main className="counter">
      <h1 className="sr-only">Life Counter EDH Tournaments</h1>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <div
        className="board"
        style={{
          gridTemplateRows: `repeat(${barAfter}, minmax(0, 1fr)) auto${
            rows > barAfter ? ` repeat(${rows - barAfter}, minmax(0, 1fr))` : ''
          }`,
        }}
      >
        {counter.seats.map((seat, index) => (
          <Seat
            key={`${round}-${index}`}
            index={index}
            name={seatName(counter, index, t)}
            seat={seat}
            place={places[index]}
            gridRow={places[index].row + (places[index].row > barAfter ? 1 : 0)}
            compact={places[index].wide && rows >= 4}
            monarch={counter.monarch === index}
            initiative={counter.initiative === index}
            active={settings.turns && !spinning && game.active === index}
            highlighted={highlighted === index}
            onChange={(delta) => {
              tap(Math.abs(delta) > 1 ? 25 : 8);
              change((state) => changeLife(state, index, delta));
            }}
            onOpen={() => open({ kind: 'seat', index })}
          />
        ))}
        <CenterBar
          game={game}
          turns={settings.turns}
          gridRow={barAfter + 1}
          busy={spinning}
          onUndo={() => {
            tap();
            jump(undo);
          }}
          onClock={() => {
            const now = Date.now();
            setGame((current) => ({ ...current, clock: toggleClock(current.clock, now) }));
          }}
          onNext={() => {
            tap(20);
            const now = Date.now();
            setGame((current) => passTurn(current, now));
          }}
          onStart={chooseFirst}
          onHistory={() => open({ kind: 'history' })}
          onMenu={() => open({ kind: 'menu' })}
        />
      </div>

      {sheet?.kind === 'seat' && counter.seats[sheet.index] && (
        <SeatSheet
          index={sheet.index}
          counter={counter}
          rotation={places[sheet.index].rotation}
          onPlay={change}
          onGiveTurn={
            settings.turns && game.active !== sheet.index
              ? () => {
                  turnTo(sheet.index);
                  close();
                }
              : undefined
          }
          onClose={close}
        />
      )}
      {sheet?.kind === 'menu' && (
        <MenuSheet
          game={game}
          settings={settings}
          onPlay={change}
          onRestart={(players, startingLife) => {
            jump((current) => restartGame(current, players, startingLife));
            close();
          }}
          onLayout={(next) => setGame((current) => ({ ...current, layout: next }))}
          onSettings={onSettings}
          onChooseFirst={chooseFirst}
          onHistory={() => open({ kind: 'history' })}
          onClose={close}
        />
      )}
      {sheet?.kind === 'history' && (
        <HistorySheet
          game={game}
          onUndo={() => jump(undo)}
          onRewind={(id) => jump((current) => rewindTo(current, id))}
          onClose={close}
        />
      )}
    </main>
  );
}
