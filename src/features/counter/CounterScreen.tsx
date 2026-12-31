import { useCallback, useEffect, useState } from 'react';
import { archiveGame, knownPeople, outcome } from '@/domain/archive';
import {
  activeSeats,
  giveTurn,
  hasStarted,
  leaveTournament,
  newGame,
  passTurn,
  pause,
  play,
  rematch,
  restartGame,
  restoreGame,
  rewindTo,
  setArchenemy,
  swapSeats,
  toggleClock,
  undo,
  type Game,
} from '@/domain/game';
import { placeSeats, rowCount, turnOrder } from '@/domain/layouts';
import { EMPTY_POOL } from '@/domain/mana';
import { changeLife, freshCounter, type CounterState } from '@/domain/lifeCounter';
import {
  buildSummary,
  gameResult,
  seatTournament,
  type ResultDraft,
  type TournamentDetail,
} from '@/domain/tournament';
import { AccountSheet } from '@/features/account/AccountSheet';
import { TournamentGame } from '@/features/account/TournamentGame';
import { useAccount } from '@/features/account/useAccount';
import { CardSheet } from '@/features/cards/CardSheet';
import { CenterBar } from '@/features/counter/CenterBar';
import { random } from '@/features/counter/chance';
import { HistorySheet } from '@/features/counter/HistorySheet';
import { ManaSheet } from '@/features/counter/ManaSheet';
import { MenuSheet } from '@/features/counter/MenuSheet';
import { Seat } from '@/features/counter/Seat';
import { SeatSheet } from '@/features/counter/SeatSheet';
import { seatName } from '@/features/counter/seats';
import { SeatClock } from '@/features/counter/SeatClock';
import { StartSheet } from '@/features/counter/StartSheet';
import { useRoulette } from '@/features/counter/useRoulette';
import { useSheet } from '@/features/counter/useSheet';
import { Celebration } from '@/features/games/Celebration';
import { FinishSheet } from '@/features/games/FinishSheet';
import { GamesSheet } from '@/features/games/GamesSheet';
import { ReportSheet } from '@/features/games/ReportSheet';
import { useArchive } from '@/features/games/useArchive';
import { useReports } from '@/features/games/useReports';
import { BountySheet } from '@/features/modes/BountySheet';
import { ModeStrip } from '@/features/modes/ModeStrip';
import { PlaneSheet } from '@/features/modes/PlaneSheet';
import { SchemeSheet } from '@/features/modes/SchemeSheet';
import { useMode } from '@/features/modes/useMode';
import { TournamentTable } from '@/features/tournament/TournamentTable';
import { useJoined } from '@/features/tournament/useJoined';
import { useTexts } from '@/i18n';
import type { MyTournament } from '@/lib/edh';
import { useFacing, useWakeLock, vibrate } from '@/lib/device';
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
  // Los asientos entran repartidos al empezar una partida, pero no al deshacer.
  const [dealing, setDealing] = useState(true);
  const [celebrating, setCelebrating] = useState<string>();
  const { archive, save, remove } = useArchive();
  const accountStore = useAccount();
  const accountId = accountStore.account?.id;
  const { reports, sending, retry, send } = useReports(accountId);
  const { joined, setJoined } = useJoined(accountId);
  // Al terminar la mesa de un torneo, después de celebrar se ve cómo va su resultado.
  const [showReport, setShowReport] = useState(false);
  const endCelebration = useCallback(() => {
    setCelebrating(undefined);
    if (showReport && !history.state?.sheet) open({ kind: 'report' });
    setShowReport(false);
  }, [showReport, open]);
  useWakeLock();
  const facing = useFacing();
  const [pool, setPool] = useState(EMPTY_POOL);
  useEffect(() => writeStored(GAME_KEY, game), [game]);

  const { counter, layout, setup, mode } = game;
  // En un torneo el contador solo se usa con la mesa que toca.
  const waiting = game.tournament ? undefined : joined;
  const table = useMode(game, setGame, settings.language === 'es');
  const places = placeSeats(counter.players, layout);
  const rows = rowCount(places);
  const barAfter = Math.ceil(rows / 2);
  // La franja del formato va justo antes de la barra del centro.
  const strip = setup && mode ? 1 : 0;
  const playing = activeSeats(game);
  const ending = outcome(game);
  const villain = setup?.villain;
  const tap = (milliseconds: number | number[] = 8) => {
    if (settings.vibration) vibrate(milliseconds);
  };
  const change = (next: (state: CounterState) => CounterState) => {
    const now = Date.now();
    setGame((current) => play(current, next, now));
  };
  const jump = (next: (current: Game) => Game, deal = false) => {
    setGame(next);
    setDealing(deal);
    if (deal) setPool(EMPTY_POOL);
    setRound((value) => value + 1);
  };
  const finish = (draft: ResultDraft) => {
    const now = Date.now();
    const result = gameResult(draft);
    const { tournament } = game;
    const archived = archiveGame(
      game,
      result,
      now,
      tournament && t.tableLabel(tournament.name, tournament.round, tournament.table),
    );
    save(archived);
    if (tournament) {
      const seats = counter.seats.map(({ player = '' }, index) => ({
        player,
        name: seatName(counter, index, t),
      }));
      const players = seats.map(({ player }) => player);
      const summary = buildSummary(archived, players);
      send({ table: tournament, seats, draft, summary, finishedAt: now });
      // Quien entró al torneo ve cómo va su resultado mientras espera la próxima mesa.
      if (joined) setJoined({ ...joined, sent: tournament.podId, seen: false });
      else setShowReport(true);
    }
    setCelebrating(
      result.winners.length
        ? t.won(result.winners.map((winner) => seatName(counter, winner, t)))
        : t.draw,
    );
    tap(80);
    jump(rematch, true);
    close();
  };
  /** Entrar al torneo deja quieta la partida abierta hasta que la reemplaza la de la mesa. */
  const enter = ({ id, name }: MyTournament) => {
    if (!accountId) return;
    const now = Date.now();
    setGame((current) => ({
      ...(current.tournament ? leaveTournament(current) : current),
      clock: pause(current.clock, now),
    }));
    setJoined({ id, name, account: accountId });
    close();
  };
  const seatTable = (
    detail: TournamentDetail,
    table: NonNullable<TournamentDetail['table']>,
    order: string[],
  ) => {
    if (!accountId) return;
    const next = seatTournament(detail, table, order, accountId, layout);
    jump(() => next, true);
    // Lo primero es quién empieza; en Archenemy, quién es el villano.
    if (next.setup?.kind === 'archenemy') open({ kind: 'mode', rotation: 0 });
    else if (settings.turns) open({ kind: 'start', rotation: facing() ?? 0 });
  };
  const turnTo = (seat: number) => {
    setPool(EMPTY_POOL);
    const now = Date.now();
    setGame((current) => giveTurn(current, seat, now));
  };
  /** Las hojas de la mesa miran a quien juega el turno, o a quien tiene el teléfono. */
  const tableRotation = () =>
    facing() ?? (game.active === undefined ? 0 : places[game.active].rotation);
  const openMode = (fresh?: boolean) =>
    open({ kind: 'mode', rotation: tableRotation(), ...(fresh ? { fresh } : {}) });
  const rollPlanar = () => {
    tap(20);
    table.roll();
  };
  const begin = (seat: number) => {
    turnTo(seat);
    setAnnouncement(t.starts(seatName(counter, seat, t)));
  };
  const startWith = (seat: number) => {
    close();
    begin(seat);
  };
  const startAtRandom = () => {
    close();
    setAnnouncement('');
    const chosen = random(counter.players) - 1;
    spin(turnOrder(counter.players, layout), chosen, () => {
      begin(chosen);
      tap(60);
    });
  };
  const chooseFirst = () => {
    // En Archenemy empieza el villano; si falta elegirlo, primero eso.
    if (setup?.kind === 'archenemy') {
      if (villain === undefined) openMode();
      else startWith(villain);
      return;
    }
    // Sin turnos no hay a quién marcar: solo sirve el sorteo.
    if (settings.turns) open({ kind: 'start', rotation: tableRotation() });
    else startAtRandom();
  };

  return (
    <main className={`counter${counter.daytime ? ` is-${counter.daytime}` : ''}`}>
      <h1 className="sr-only">Life Counter EDH Tournaments</h1>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {waiting ? (
        <TournamentTable
          key={waiting.id}
          joined={waiting}
          layout={layout}
          report={reports.find(({ table }) => table.podId === waiting.sent)}
          sending={sending}
          onReady={() => tap([200, 120, 200])}
          onSeat={seatTable}
          onSeen={() => setJoined({ ...waiting, seen: true })}
          onReport={() => open({ kind: 'report' })}
          onLeave={() => setJoined(undefined)}
        />
      ) : (
        <div
          className={`board${dealing ? ' is-dealing' : ''}${strip ? ' has-mode' : ''}${strip && rows > 2 ? ' is-tight' : ''}`}
          style={{
            gridTemplateRows: `repeat(${barAfter}, minmax(0, 1fr))${strip ? ' auto' : ''} auto${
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
              gridRow={places[index].row + (places[index].row > barAfter ? 1 + strip : 0)}
              compact={places[index].wide && rows >= 4}
              monarch={counter.monarch === index}
              initiative={counter.initiative === index}
              villain={villain === index}
              active={settings.turns && !spinning && playing.includes(index)}
              highlighted={highlighted === index}
              clock={
                settings.turns &&
                settings.clock &&
                game.active !== undefined && (
                  <SeatClock
                    game={game}
                    index={index}
                    settings={settings}
                    onExpire={() => {
                      // Un equipo tiene un solo tiempo: que avise una vez.
                      if (playing[0] !== index) return;
                      if (settings.vibration) vibrate([250, 120, 250]);
                      setAnnouncement(t.timeUp(seatName(counter, index, t)));
                    }}
                  />
                )
              }
              onChange={(delta) => {
                tap(Math.abs(delta) > 1 ? 25 : 8);
                change((state) => changeLife(state, index, delta));
              }}
              onOpen={() =>
                open({ kind: 'seat', index, rotation: facing() ?? places[index].rotation })
              }
            />
          ))}
          {setup && mode && (
            <ModeStrip
              game={game}
              setup={setup}
              play={mode}
              table={table}
              turns={settings.turns}
              gridRow={barAfter + 1}
              thin={rows > 2}
              busy={spinning}
              onOpen={() => openMode()}
              onRoll={() => {
                rollPlanar();
                openMode(true);
              }}
              onReveal={() => {
                tap(20);
                table.reveal();
                openMode();
              }}
            />
          )}
          <CenterBar
            game={game}
            settings={settings}
            onExpire={() => {
              if (settings.vibration) vibrate([250, 120, 250]);
              setAnnouncement(t.tableTimeUp);
            }}
            gridRow={barAfter + 1 + strip}
            busy={spinning}
            ended={ending && (ending === 'draw' ? 'draw' : 'win')}
            starter={villain === undefined ? undefined : seatName(counter, villain, t)}
            onFinish={() => open({ kind: 'finish' })}
            onUndo={() => {
              tap();
              const now = Date.now();
              jump((current) => undo(current, now));
            }}
            onClock={() => {
              const now = Date.now();
              setGame((current) => ({ ...current, clock: toggleClock(current.clock, now) }));
            }}
            onNext={() => {
              tap(20);
              setPool(EMPTY_POOL);
              const now = Date.now();
              setGame((current) => passTurn(current, now));
            }}
            onStart={chooseFirst}
            onHistory={() => open({ kind: 'history' })}
            onMenu={() => open({ kind: 'menu' })}
            pool={pool}
            onMana={() => open({ kind: 'mana', rotation: tableRotation() })}
          />
        </div>
      )}
      {celebrating !== undefined && <Celebration text={celebrating} onEnd={endCelebration} />}

      {sheet?.kind === 'seat' && counter.seats[sheet.index] && (
        <SeatSheet
          index={sheet.index}
          counter={counter}
          format={game.format}
          rotation={sheet.rotation}
          freeMulligan={settings.freeMulligan}
          account={accountStore.account}
          known={knownPeople(archive)}
          onSwap={
            hasStarted(game)
              ? undefined
              : (other) => {
                  jump((current) => swapSeats(current, sheet.index, other));
                  close();
                }
          }
          onPlay={change}
          onGiveTurn={
            settings.turns && !playing.includes(sheet.index)
              ? () => {
                  turnTo(sheet.index);
                  close();
                }
              : undefined
          }
          onClose={close}
        />
      )}
      {sheet?.kind === 'start' && (
        <StartSheet
          counter={counter}
          rotation={sheet.rotation}
          onRandom={startAtRandom}
          onPick={startWith}
          onClose={close}
        />
      )}
      {sheet?.kind === 'mana' && (
        <ManaSheet
          pool={pool}
          rotation={sheet.rotation}
          clearsAlone={settings.turns}
          onChange={(next) => {
            tap();
            setPool(next);
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === 'mode' && setup?.kind === 'planechase' && mode && (
        <PlaneSheet
          setup={setup}
          play={mode}
          table={table}
          turns={settings.turns}
          fresh={sheet.fresh === true}
          rotation={sheet.rotation}
          onRoll={rollPlanar}
          onClose={close}
        />
      )}
      {sheet?.kind === 'mode' && setup?.kind === 'archenemy' && mode && (
        <SchemeSheet
          game={game}
          setup={setup}
          play={mode}
          table={table}
          turns={settings.turns}
          rotation={sheet.rotation}
          onVillain={(next, shared) =>
            jump((current) =>
              setArchenemy(hasStarted(current) ? restartGame(current) : current, next, shared),
            )
          }
          onClose={close}
        />
      )}
      {sheet?.kind === 'mode' && setup?.kind === 'bounty' && mode && (
        <BountySheet
          game={game}
          setup={setup}
          play={mode}
          table={table}
          turns={settings.turns}
          rotation={sheet.rotation}
          onCollect={(seat, name) => {
            tap(60);
            table.collect(seat, name);
            close();
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === 'menu' && (
        <MenuSheet
          game={game}
          settings={settings}
          onPlay={change}
          onRestart={({ players, startingLife, format }) => {
            const next = restartGame(game, players, startingLife, format);
            // Con otra gente u otro formato ya no es la mesa del torneo.
            if (game.tournament && !next.tournament) setJoined(undefined);
            jump(() => next, true);
            close();
          }}
          onLayout={(next) => setGame((current) => ({ ...current, layout: next }))}
          onSettings={onSettings}
          onChooseFirst={chooseFirst}
          account={accountStore.account}
          unsent={reports[0] !== undefined && reports[0].status !== 'sent'}
          onOpen={(kind) => open({ kind })}
          onClose={close}
        />
      )}
      {sheet?.kind === 'history' && (
        <HistorySheet
          game={game}
          cardName={table.nameOf}
          onUndo={() => {
            const now = Date.now();
            jump((current) => undo(current, now));
          }}
          onRewind={(id) => {
            const now = Date.now();
            jump((current) => rewindTo(current, id, now));
          }}
          onClose={close}
        />
      )}
      {sheet?.kind === 'cards' && (
        <CardSheet spanish={settings.language === 'es'} onClose={close} />
      )}
      {sheet?.kind === 'finish' && <FinishSheet game={game} onSave={finish} onClose={close} />}
      {sheet?.kind === 'report' && reports[0] && (
        <ReportSheet
          key={reports[0].table.podId}
          report={reports[0]}
          account={accountId}
          sending={sending}
          onRetry={retry}
          onCorrect={(draft) => send({ ...reports[0], draft })}
          onClose={close}
        />
      )}
      {sheet?.kind === 'games' && (
        <GamesSheet archive={archive} onDelete={remove} onClose={close} />
      )}
      {sheet?.kind === 'account' && (
        <AccountSheet
          store={accountStore}
          started={hasStarted(game)}
          joined={joined?.id}
          game={
            <TournamentGame
              table={game.tournament}
              report={reports[0]}
              onReport={() => open({ kind: 'report' })}
              onLeave={() => {
                setJoined(undefined);
                setGame(leaveTournament);
              }}
            />
          }
          onEnter={enter}
          onClose={close}
        />
      )}
    </main>
  );
}
