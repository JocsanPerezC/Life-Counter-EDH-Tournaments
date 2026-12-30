import { Dices } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import type { CounterState } from '@/domain/lifeCounter';
import { SeatDot } from '@/features/counter/SeatDot';
import { seatName } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

/** Quién empieza: lo decide el sorteo o lo dice la mesa. */
export function StartSheet({
  counter,
  rotation,
  onRandom,
  onPick,
  onClose,
}: {
  counter: CounterState;
  rotation: number;
  onRandom: () => void;
  onPick: (seat: number) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  return (
    <Sheet title={t.start} rotation={rotation} onClose={onClose}>
      <section>
        <button type="button" className="button is-primary is-full" onClick={onRandom}>
          <Dices aria-hidden="true" />
          {t.atRandom}
        </button>
        <h3>{t.orPickFirst}</h3>
        <div className="grid-2" role="group" aria-label={t.orPickFirst}>
          {counter.seats.map((_, seat) => (
            <button key={seat} type="button" className="button" onClick={() => onPick(seat)}>
              <SeatDot index={seat} />
              {seatName(counter, seat, t)}
            </button>
          ))}
        </div>
      </section>
    </Sheet>
  );
}
