import { useState } from 'react';
import { Dices, ScrollText } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import { hasStarted, type Game } from '@/domain/game';
import { lastScheme, type ModePlay, type ModeSetup } from '@/domain/modes';
import { random } from '@/features/counter/chance';
import { SeatDot } from '@/features/counter/SeatDot';
import { seatName } from '@/features/counter/seats';
import { CardRules } from '@/features/modes/CardRules';
import type { ModeTable } from '@/features/modes/useMode';
import { useTexts } from '@/i18n';

/** Archenemy: quién es el villano, el plan que reveló y los que siguen en juego. */
export function SchemeSheet({
  game,
  setup,
  play,
  table,
  turns,
  rotation,
  onVillain,
  onClose,
}: {
  game: Game;
  setup: ModeSetup;
  play: ModePlay;
  table: ModeTable;
  turns: boolean;
  rotation: number;
  /** Pone las vidas del principio: si la partida ya empezó, empieza de nuevo. */
  onVillain: (villain: number | undefined, shared: boolean) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const [pending, setPending] = useState<{ villain?: number; shared: boolean }>();
  const { counter } = game;
  const { villain, shared } = setup;
  const started = hasStarted(game);
  const id = lastScheme(setup, play);
  const card = table.find(id);
  const due = turns ? game.active === villain && !play.revealed : true;
  const set = (next: { villain?: number; shared: boolean }) => {
    if (started) setPending(next);
    else onVillain(next.villain, next.shared);
  };
  return (
    <Sheet
      title={id === undefined ? t.schemes : table.nameOf(id)}
      subtitle={
        villain === undefined ? undefined : `${t.villain}: ${seatName(counter, villain, t)}`
      }
      rotation={rotation}
      onClose={onClose}
      footer={
        villain !== undefined && (
          <div className="grid-2">
            <button
              type="button"
              className={`button${due ? ' is-primary' : ''}`}
              disabled={!table.ready}
              onClick={table.reveal}
            >
              <ScrollText aria-hidden="true" />
              {due ? t.revealScheme : t.revealOther}
            </button>
            <button type="button" className={`button${due ? '' : ' is-primary'}`} onClick={onClose}>
              {t.done}
            </button>
          </div>
        )
      }
    >
      {(villain === undefined || !started) && (
        <section>
          <h3>{t.whoIsVillain}</h3>
          <div className="chips" role="group" aria-label={t.whoIsVillain}>
            {counter.seats.map((_, seat) => (
              <button
                key={seat}
                type="button"
                aria-pressed={seat === villain}
                onClick={() => set({ villain: seat, shared })}
              >
                <SeatDot index={seat} />
                {seatName(counter, seat, t)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => set({ villain: random(counter.players) - 1, shared })}
            >
              <Dices aria-hidden="true" />
              {t.atRandom}
            </button>
          </div>
          <p className="hint">{t.villainHint}</p>
          <label className="switch">
            <span>{t.sharedTeam}</span>
            <input
              type="checkbox"
              role="switch"
              checked={shared}
              onChange={(event) =>
                set({
                  ...(villain === undefined ? {} : { villain }),
                  shared: event.target.checked,
                })
              }
            />
          </label>
        </section>
      )}
      {villain !== undefined && (
        <section className="mode-card" key={id}>
          {card ? (
            <CardRules card={card} spanish={table.spanish} />
          ) : (
            <p className="hint">{t.schemeHint}</p>
          )}
        </section>
      )}
      {play.ongoing.length > 0 && (
        <section>
          <h3>{t.ongoing}</h3>
          <ul className="mode-list">
            {play.ongoing.map((scheme) => {
              const found = table.find(scheme);
              return (
                <li key={scheme}>
                  {found?.image && <img src={found.image} alt="" />}
                  <div>
                    <b>{table.nameOf(scheme)}</b>
                    {scheme !== id && found && (
                      <p>{(table.spanish && found.spanish?.text) || found.text}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="button"
                    aria-label={t.abandonScheme(table.nameOf(scheme))}
                    onClick={() => table.abandon(scheme)}
                  >
                    {t.abandon}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {pending && (
        <ConfirmDialog
          title={t.newGameTitle}
          text={t.newGameText}
          action={t.newGameConfirm}
          onCancel={() => setPending(undefined)}
          onConfirm={() => {
            onVillain(pending.villain, pending.shared);
            setPending(undefined);
          }}
        />
      )}
    </Sheet>
  );
}
