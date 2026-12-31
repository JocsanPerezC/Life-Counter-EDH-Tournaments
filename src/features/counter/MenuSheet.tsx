import { useState, type FormEvent } from 'react';
import {
  ChevronRight,
  Coins,
  Crown,
  Dices,
  Gamepad2,
  Heart,
  HeartMinus,
  HeartPulse,
  History,
  Layers,
  LayoutGrid,
  LogOut,
  RotateCcw,
  Search,
  Send,
  Settings2,
  SunMoon,
  Swords,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { DICE } from '@/domain/dice';
import { FORMATS, type Format } from '@/domain/formats';
import { formatDefaults, hasStarted, teamOf, type Game } from '@/domain/game';
import { layoutsFor, placeSeats, rowCount, type Layout } from '@/domain/layouts';
import {
  LIFE_OPTIONS,
  MAX_STARTING_LIFE,
  PLAYER_OPTIONS,
  everyoneLoses,
  setDaytime,
  type CounterState,
} from '@/domain/lifeCounter';
import type { TableReport } from '@/domain/report';
import { ChanceResult, type Throw } from '@/features/counter/ChanceResult';
import { random } from '@/features/counter/chance';
import { seatName } from '@/features/counter/seats';
import { LANGUAGES, useTexts, type Language } from '@/i18n';
import type { Account } from '@/lib/edh';
import { TIMER_MAX, type Settings } from '@/lib/settings';

/** De 1 en 1 hasta 10 minutos y de 5 en 5 desde ahí. */
const nextMinutes = (minutes: number, delta: number) =>
  Math.max(
    1,
    Math.min(TIMER_MAX, minutes + delta * (minutes + delta > 10 || minutes > 10 ? 5 : 1)),
  );

function LayoutPreview({ players, layout }: { players: number; layout: Layout }) {
  const places = placeSeats(players, layout);
  const rows = rowCount(places);
  const height = (46 - (rows - 1) * 2) / rows;
  return (
    <svg viewBox="0 0 32 46" aria-hidden="true">
      {places.map(({ row, column, wide }, index) => (
        <rect
          key={index}
          x={column === 1 ? 0 : 17}
          y={(row - 1) * (height + 2)}
          width={wide ? 32 : 15}
          height={height}
          rx="2.5"
        />
      ))}
    </svg>
  );
}

export type Restart = { players: number; startingLife: number; format: Format };

export function MenuSheet({
  game,
  settings,
  account,
  report,
  onLeave,
  onPlay,
  onRestart,
  onLayout,
  onSettings,
  onChooseFirst,
  onOpen,
  onClose,
}: {
  game: Game;
  settings: Settings;
  account: Account | null;
  /** El último resultado de torneo, enviado o por enviar. */
  report?: TableReport;
  /** Deja de ser la mesa del torneo. */
  onLeave: () => void;
  onPlay: (change: (counter: CounterState) => CounterState) => void;
  onRestart: (next: Restart) => void;
  onLayout: (layout: Layout) => void;
  onSettings: (settings: Settings) => void;
  onChooseFirst: () => void;
  onOpen: (sheet: 'history' | 'finish' | 'games' | 'account' | 'cards' | 'report') => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const { players, startingLife } = game.counter;
  const { format } = game;
  const [amount, setAmount] = useState(1);
  const [result, setResult] = useState<Throw>();
  const [pending, setPending] = useState<Restart>();
  const customLife = !LIFE_OPTIONS.includes(startingLife as 20);
  const [otherLife, setOtherLife] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const { tournament } = game;

  const nextId = (result?.id ?? 0) + 1;
  // Reiniciar siempre avisa si hay algo que perder.
  const restart = (next: Restart) => {
    if (hasStarted(game)) setPending(next);
    else onRestart(next);
  };
  const useOtherLife = (event: FormEvent) => {
    event.preventDefault();
    const life = Number(otherLife);
    if (!Number.isInteger(life) || life < 1 || life > MAX_STARTING_LIFE) return;
    setOtherLife(undefined);
    restart({ players, startingLife: life, format });
  };
  const loseLife = (except?: number[]) => {
    onPlay((counter) => everyoneLoses(counter, amount, except));
    onClose();
  };

  const toggle = (key: 'turns' | 'clock' | 'freeMulligan' | 'vibration' | 'animations') => (
    <label className="switch">
      <span>{t[`${key}Setting`]}</span>
      <input
        type="checkbox"
        role="switch"
        checked={settings[key]}
        onChange={(event) => onSettings({ ...settings, [key]: event.target.checked })}
      />
    </label>
  );

  return (
    <Sheet
      title={t.menu}
      onClose={onClose}
      footer={
        <div className="grid-2">
          <button
            type="button"
            className="button is-primary"
            disabled={!hasStarted(game)}
            onClick={() => onOpen('finish')}
          >
            <Trophy aria-hidden="true" />
            {t.finishGame}
          </button>
          <button
            type="button"
            className="button is-danger"
            onClick={() => restart({ players, startingLife, format })}
          >
            <RotateCcw aria-hidden="true" />
            {t.newGame}
          </button>
        </div>
      }
    >
      <button type="button" className="edh-link" onClick={() => onOpen('account')}>
        <Swords aria-hidden="true" />
        <span>
          EDH-Tournaments
          <small>{account ? account.nickname : t.edhHint}</small>
        </span>
        <ChevronRight aria-hidden="true" />
      </button>
      <section>
        <h3>
          <Gamepad2 aria-hidden="true" />
          {t.gameSection}
        </h3>
        <div className="grid-2">
          <button type="button" className="button is-full" onClick={() => onOpen('cards')}>
            <Search aria-hidden="true" />
            {t.findCard}
          </button>
          <button type="button" className="button" onClick={() => onOpen('history')}>
            <History aria-hidden="true" />
            {t.history}
          </button>
          <button type="button" className="button" onClick={() => onOpen('games')}>
            <Trophy aria-hidden="true" />
            {t.games}
          </button>
        </div>
      </section>
      <section>
        <h3>
          <HeartPulse aria-hidden="true" />
          {t.everyone}
        </h3>
        <Stepper
          label={t.amount}
          value={amount}
          min={1}
          onChange={(delta) => setAmount((value) => Math.max(1, value + delta))}
        />
        <div className="grid-2">
          <button type="button" className="button" onClick={() => loseLife()}>
            <HeartMinus aria-hidden="true" />
            {t.allLose} {amount}
          </button>
          {game.active !== undefined && settings.turns && (
            <button
              type="button"
              className="button"
              onClick={() => loseLife(teamOf(game, game.active ?? 0))}
            >
              <span>
                {t.rivalsLose} {amount}
                <small>{t.rivalsOf(seatName(game.counter, game.active, t))}</small>
              </span>
            </button>
          )}
        </div>
      </section>
      <section>
        <h3>
          <Dices aria-hidden="true" />
          {t.chance}
        </h3>
        {result && <ChanceResult key={result.id} result={result} />}
        <div className="segments is-dice" role="group" aria-label={t.dice}>
          {DICE.map((sides) => (
            <button
              key={sides}
              type="button"
              aria-label={t.die(sides)}
              onClick={() => setResult({ id: nextId, sides, value: random(sides) })}
            >
              D{sides}
            </button>
          ))}
        </div>
        <div className="grid-2">
          <button
            type="button"
            className="button"
            onClick={() => setResult({ id: nextId, heads: random(2) === 1 })}
          >
            <Coins aria-hidden="true" />
            {t.coin}
          </button>
          <button type="button" className="button" onClick={onChooseFirst}>
            <Crown aria-hidden="true" />
            {t.start}
          </button>
        </div>
      </section>
      <section>
        <h3>
          <SunMoon aria-hidden="true" />
          {t.daytime}
        </h3>
        <div className="segments" role="group" aria-label={t.daytime}>
          {([undefined, 'day', 'night'] as const).map((daytime) => (
            <button
              key={daytime ?? 'none'}
              type="button"
              aria-pressed={daytime === game.counter.daytime}
              onClick={() => onPlay((counter) => setDaytime(counter, daytime))}
            >
              {t.daytimes[daytime ?? 'none']}
            </button>
          ))}
        </div>
        {game.counter.daytime && <p className="hint">{t.daytimeHints[game.counter.daytime]}</p>}
      </section>
      <section>
        <h3>
          <Layers aria-hidden="true" />
          {t.format}
        </h3>
        <div className="chips" role="group" aria-label={t.format}>
          {FORMATS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === format}
              onClick={() => option !== format && restart(formatDefaults(option, players))}
            >
              {option}
            </button>
          ))}
        </div>
        <p className="hint">{t.formatHints[format]}</p>
      </section>
      <section>
        <h3>
          <Users aria-hidden="true" />
          {t.players}
        </h3>
        <div className="segments" role="group" aria-label={t.players}>
          {PLAYER_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === players}
              onClick={() =>
                option !== players && restart({ players: option, startingLife, format })
              }
            >
              {option}
            </button>
          ))}
        </div>
        <h3>
          <Heart aria-hidden="true" />
          {t.startingLife}
        </h3>
        <div className="segments" role="group" aria-label={t.startingLife}>
          {LIFE_OPTIONS.map((life) => (
            <button
              key={life}
              type="button"
              aria-pressed={life === startingLife}
              onClick={() =>
                life !== startingLife && restart({ players, startingLife: life, format })
              }
            >
              {life}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={customLife}
            aria-expanded={otherLife !== undefined}
            onClick={() => setOtherLife((value) => (value === undefined ? '' : undefined))}
          >
            {customLife ? startingLife : t.other}
          </button>
        </div>
        {otherLife !== undefined && (
          <form className="field is-inline" onSubmit={useOtherLife}>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_STARTING_LIFE}
              required
              autoFocus
              aria-label={t.otherLife}
              value={otherLife}
              onChange={(event) => setOtherLife(event.target.value)}
            />
            <button type="submit" className="button is-primary">
              {t.apply}
            </button>
          </form>
        )}
        <h3>
          <LayoutGrid aria-hidden="true" />
          {t.layout}
        </h3>
        <div className="segments is-layouts" role="group" aria-label={t.layout}>
          {layoutsFor(players).map((layout) => (
            <button
              key={layout}
              type="button"
              aria-label={t.layouts[layout]}
              aria-pressed={layout === game.layout}
              onClick={() => onLayout(layout)}
            >
              <LayoutPreview players={players} layout={layout} />
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>
          <Timer aria-hidden="true" />
          {t.timeSection}
        </h3>
        {toggle('turns')}
        {toggle('clock')}
        {settings.clock && (
          <>
            <p className="hint">{settings.turns ? t.timeHint : t.tableTimeHint}</p>
            <div className="segments" role="group" aria-label={t.timeSection}>
              {(['up', 'down'] as const).map((timer) => (
                <button
                  key={timer}
                  type="button"
                  aria-pressed={timer === settings.timer}
                  onClick={() => onSettings({ ...settings, timer })}
                >
                  {t.timers[timer]}
                </button>
              ))}
            </div>
            {settings.turns && (
              <div className="segments is-second" role="group" aria-label={t.timerScope}>
                {(['game', 'turn'] as const).map((timerScope) => (
                  <button
                    key={timerScope}
                    type="button"
                    aria-pressed={timerScope === settings.timerScope}
                    onClick={() => onSettings({ ...settings, timerScope })}
                  >
                    {t.timerScopes[timerScope]}
                  </button>
                ))}
              </div>
            )}
            {settings.timer === 'down' && (
              <Stepper
                label={settings.turns ? t.timerMinutes : t.tableMinutes}
                value={settings.timerMinutes}
                min={1}
                onChange={(delta) =>
                  onSettings({
                    ...settings,
                    timerMinutes: nextMinutes(settings.timerMinutes, delta),
                  })
                }
              />
            )}
          </>
        )}
      </section>
      <section>
        <h3>
          <Settings2 aria-hidden="true" />
          {t.settings}
        </h3>
        {toggle('freeMulligan')}
        {toggle('vibration')}
        {toggle('animations')}
        <div className="segments" role="group" aria-label={t.language}>
          {(Object.keys(LANGUAGES) as Language[]).map((language) => (
            <button
              key={language}
              type="button"
              aria-pressed={language === settings.language}
              onClick={() => onSettings({ ...settings, language })}
            >
              {LANGUAGES[language].name}
            </button>
          ))}
        </div>
      </section>
      {(tournament || report) && (
        <section>
          <h3>
            <Trophy aria-hidden="true" />
            {t.tournamentSection}
          </h3>
          {tournament && (
            <>
              <b>{t.tableLabel(tournament.name, tournament.round, tournament.table)}</b>
              <p className="hint">{t.official}</p>
              <button type="button" className="button is-full" onClick={() => setLeaving(true)}>
                <LogOut aria-hidden="true" />
                {t.leaveTable}
              </button>
            </>
          )}
          {report && (
            <button type="button" className="button is-full" onClick={() => onOpen('report')}>
              <Send aria-hidden="true" />
              <span>
                {t.reportTitle}
                <small>
                  {t.roundTable(report.table.round, report.table.table)} ·{' '}
                  {
                    t.reportShort[
                      report.status === 'waiting' || report.status === 'sent'
                        ? report.status
                        : 'problem'
                    ]
                  }
                </small>
              </span>
            </button>
          )}
        </section>
      )}
      {leaving && (
        <ConfirmDialog
          title={t.leaveTableTitle}
          text={t.leaveTableText}
          action={t.leaveTableConfirm}
          onCancel={() => setLeaving(false)}
          onConfirm={() => {
            setLeaving(false);
            onLeave();
          }}
        />
      )}
      {pending && (
        <ConfirmDialog
          title={t.newGameTitle}
          text={t.newGameText}
          action={t.newGameConfirm}
          onCancel={() => setPending(undefined)}
          onConfirm={() => onRestart(pending)}
        />
      )}
    </Sheet>
  );
}
