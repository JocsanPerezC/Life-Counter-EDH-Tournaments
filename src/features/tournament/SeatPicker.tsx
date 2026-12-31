import { useState, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import { pickSeat, type Picks } from '@/domain/joined';
import { layoutsFor, placeSeats, rowCount, type Layout } from '@/domain/layouts';
import type { Participant } from '@/domain/tournament';
import { MainButton } from '@/features/counter/MainButton';
import { SEAT_COLORS } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

/** Desde aquí los nombres no caben de dos en dos en un asiento acostado. */
const MANY = 5;

/** Inició la ronda: cada quien toca su asiento y elige su nombre entre los de la mesa. */
export function SeatPicker({
  people,
  me,
  layout,
  round,
  table,
  onSeat,
  onLeave,
}: {
  people: Participant[];
  me: string;
  layout: Layout;
  round: number;
  table: number;
  /** Quién va en cada asiento, en orden. */
  onSeat: (order: string[]) => void;
  onLeave: () => void;
}) {
  const t = useTexts();
  const ids = people.map(({ id }) => id);
  const [picks, setPicks] = useState<Picks>(() => ids.map(() => undefined));
  const [choosing, setChoosing] = useState<number>();
  const places = placeSeats(ids.length, layoutsFor(ids.length).includes(layout) ? layout : 'sides');
  const rows = rowCount(places);
  const barAfter = Math.ceil(rows / 2);
  const order = picks.filter((id) => id !== undefined);
  const label = (id: string) => {
    const index = ids.indexOf(id);
    const name = people[index].name || t.player(index + 1);
    return id === me ? t.you(name) : name;
  };
  return (
    <div
      className="board is-dealing"
      style={{
        gridTemplateRows: `repeat(${barAfter}, minmax(0, 1fr)) auto${
          rows > barAfter ? ` repeat(${rows - barAfter}, minmax(0, 1fr))` : ''
        }`,
      }}
    >
      {places.map(({ row, column, wide, rotation }, seat) => {
        const id = picks[seat];
        const open = choosing === seat;
        // En un asiento ocupado salen los demás: elegir a alguien ya sentado los cambia de lugar.
        const options = people.filter((person) =>
          id ? person.id !== id : !picks.includes(person.id),
        );
        const image = people.find((person) => person.id === id)?.commander?.image;
        const top = row <= barAfter;
        // Al elegir, un asiento bajito toma toda su columna para que quepan los nombres.
        const tall = top ? `1 / ${barAfter + 1}` : `${barAfter + 2} / ${rows + 2}`;
        return (
          <section
            key={seat}
            className={`seat${open ? ' is-highlighted is-choosing' : ''}`}
            style={
              {
                '--seat-color': SEAT_COLORS[seat],
                '--order': seat,
                gridRow: open && !wide ? tall : row + (top ? 0 : 1),
                gridColumn: wide ? '1 / -1' : column,
              } as CSSProperties
            }
            aria-label={t.seatNumber(seat + 1)}
          >
            <div
              className={`seat__face${rotation % 180 ? ' is-sideways' : ''}`}
              style={{ '--rotation': `${rotation}deg` } as CSSProperties}
            >
              {image && <img className="seat__art" src={image} alt="" draggable={false} />}
              {open ? (
                <div className="seat-pick">
                  <b>{t.seatSomeone}</b>
                  <div className={`seat-pick__names${options.length >= MANY ? ' is-many' : ''}`}>
                    {options.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          setPicks(pickSeat(picks, seat, person.id, ids));
                          setChoosing(undefined);
                        }}
                      >
                        {label(person.id)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <button type="button" className="seat-pick" onClick={() => setChoosing(seat)}>
                  {id ? (
                    <>
                      <span className="seat-pick__name">{label(id)}</span>
                      <small>{t.tapToChange}</small>
                    </>
                  ) : (
                    <>
                      <i>
                        <Plus aria-hidden="true" />
                      </i>
                      <b>{t.choosePlayer}</b>
                    </>
                  )}
                </button>
              )}
            </div>
          </section>
        );
      })}
      <nav className="center-bar is-passing is-picking" style={{ gridRow: barAfter + 1 }}>
        <button type="button" onClick={onLeave}>
          {t.leave}
        </button>
        <MainButton
          className="is-primary is-next"
          table={{ round, table }}
          disabled={order.length < ids.length}
          onClick={() => onSeat(order)}
        >
          {order.length < ids.length ? t.seatedCount(order.length, ids.length) : t.done}
        </MainButton>
        <button
          type="button"
          disabled={!order.length}
          onClick={() => {
            setPicks(ids.map(() => undefined));
            setChoosing(undefined);
          }}
        >
          {t.clearSeats}
        </button>
      </nav>
    </div>
  );
}
