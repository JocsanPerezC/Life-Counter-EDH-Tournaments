import { ChevronsUp, Coins } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import type { Game } from '@/domain/game';
import {
  BOUNTY_TURN,
  MAX_REWARD,
  currentBounty,
  type ModePlay,
  type ModeSetup,
} from '@/domain/modes';
import { SeatDot } from '@/features/counter/SeatDot';
import { seatName } from '@/features/counter/seats';
import type { ModeTable } from '@/features/modes/useMode';
import { useTexts } from '@/i18n';

/** La recompensa a la vista: qué pide, cuánto paga y quién la cobró. */
export function BountySheet({
  game,
  setup,
  play,
  table,
  turns,
  rotation,
  onCollect,
  onClose,
}: {
  game: Game;
  setup: ModeSetup;
  play: ModePlay;
  table: ModeTable;
  turns: boolean;
  rotation: number;
  onCollect: (seat: number, name: string) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const { counter } = game;
  const id = currentBounty(setup, play);
  const card = table.find(id);
  // Solo la puede cobrar quien juega el turno; sin turnos, lo dice la mesa.
  const active = turns ? game.active : undefined;
  const condition = (t.bounties as Record<string, string | undefined>)[id ?? ''];
  const claimed = play.claims.flatMap((count, seat) => (count ? [{ seat, count }] : []));
  return (
    <Sheet
      title={id === undefined ? t.noBounty : table.nameOf(id)}
      subtitle={id === undefined ? undefined : t.wanted}
      rotation={rotation}
      onClose={onClose}
      footer={
        id !== undefined && active !== undefined ? (
          <button type="button" className="button is-primary" onClick={() => onCollect(active, id)}>
            <Coins aria-hidden="true" />
            {t.collected(seatName(counter, active, t))}
          </button>
        ) : (
          !turns &&
          table.ready &&
          play.level < MAX_REWARD && (
            <button type="button" className="button is-primary" onClick={table.raise}>
              {id === undefined ? <Coins aria-hidden="true" /> : <ChevronsUp aria-hidden="true" />}
              {id === undefined ? t.showBounty : t.raiseBounty}
            </button>
          )
        )
      }
    >
      {id === undefined ? (
        <section>
          <p className="hint">
            {!turns ? t.bountyByHand : game.turn < BOUNTY_TURN ? t.firstBounty : t.nextBounty}
          </p>
        </section>
      ) : (
        <section className="mode-card" key={id}>
          {card?.image && (
            <div className="mode-art">
              <img src={card.image} alt="" />
            </div>
          )}
          {condition ? (
            <p className="mode-rule">
              <span>
                {t.bountyWhen} <b>{condition}</b>
              </span>
            </p>
          ) : (
            <p className="mode-rule">{card?.text}</p>
          )}
          {card?.artist && <p className="hint">{t.artBy(card.artist)}</p>}
        </section>
      )}
      {id !== undefined && active === undefined && (
        <section>
          <h3>{t.whoCollected}</h3>
          <div className="chips" role="group" aria-label={t.whoCollected}>
            {counter.seats.map((_, seat) => (
              <button key={seat} type="button" onClick={() => onCollect(seat, id)}>
                <SeatDot index={seat} />
                {seatName(counter, seat, t)}
              </button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3>{t.reward}</h3>
        <ol className="mode-rewards">
          {t.rewards.map((reward, index) => (
            <li
              key={reward}
              className={
                index + 1 === play.level ? 'is-on' : index + 1 < play.level ? 'is-past' : undefined
              }
            >
              <i aria-hidden="true">{index + 1}</i>
              {reward}
              {index + 1 === play.level && <em>{t.rewardNow}</em>}
            </li>
          ))}
        </ol>
        <p className="hint">{t.rewardHint}</p>
      </section>
      {claimed.length > 0 && (
        <section>
          <h3>{t.collectedSoFar}</h3>
          <ul className="mode-claims">
            {claimed.map(({ seat, count }) => (
              <li key={seat}>
                <SeatDot index={seat} />
                {seatName(counter, seat, t)}
                <b>{count}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Sheet>
  );
}
