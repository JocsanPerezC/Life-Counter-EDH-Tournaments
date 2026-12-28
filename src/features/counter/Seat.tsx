import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Biohazard, Castle, Crown, Gem, Skull, Sparkles, Swords, Zap } from 'lucide-react';
import type { SeatPlace } from '@/domain/layouts';
import { TAX_STEP, highestCommanderDamage, outReason, type SeatState } from '@/domain/lifeCounter';
import { SEAT_COLORS, shortCommander } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

const HOLD_DELAY = 450;
const HOLD_REPEAT = 600;

/** Un asiento: vida, marcas y las mitades − y + (mantener presionado va de 10 en 10). */
export function Seat({
  index,
  name,
  seat,
  place,
  gridRow,
  compact,
  monarch,
  initiative,
  active,
  highlighted,
  onChange,
  onOpen,
}: {
  index: number;
  name: string;
  seat: SeatState;
  place: SeatPlace;
  gridRow: number;
  /** Asiento bajito: el nombre y las marcas van en una sola línea. */
  compact: boolean;
  monarch: boolean;
  initiative: boolean;
  active: boolean;
  highlighted: boolean;
  onChange: (delta: number) => void;
  onOpen: () => void;
}) {
  const t = useTexts();
  const [recent, setRecent] = useState(0);
  const recentTimer = useRef<number>(undefined);
  const holdTimer = useRef<number>(undefined);
  const held = useRef(false);
  // El temporizador de mantener presionado siempre llama a la versión más reciente.
  const latestChange = useRef(onChange);
  useEffect(() => {
    latestChange.current = onChange;
  });
  const stopHold = () => window.clearTimeout(holdTimer.current);
  useEffect(
    () => () => {
      window.clearTimeout(recentTimer.current);
      window.clearTimeout(holdTimer.current);
    },
    [],
  );

  const apply = (delta: number) => {
    latestChange.current(delta);
    setRecent((value) => value + delta);
    window.clearTimeout(recentTimer.current);
    recentTimer.current = window.setTimeout(() => setRecent(0), 1600);
  };
  const press = (sign: 1 | -1) => ({
    onPointerDown: () => {
      held.current = false;
      stopHold();
      const repeat = () => {
        held.current = true;
        apply(sign * 10);
        holdTimer.current = window.setTimeout(repeat, HOLD_REPEAT);
      };
      holdTimer.current = window.setTimeout(repeat, HOLD_DELAY);
    },
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onClick: () => {
      stopHold();
      if (!held.current) apply(sign);
      held.current = false;
    },
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  });

  const out = outReason(seat);
  const damage = highestCommanderDamage(seat);
  const tax = (seat.casts[0] + seat.casts[1]) * TAX_STEP;
  // Solo lo que está en juego.
  const marks = [
    { on: monarch, icon: <Crown />, label: t.monarch, value: '' },
    { on: initiative, icon: <Castle />, label: t.initiative, value: '' },
    { on: damage > 0, icon: <Swords />, label: t.highestDamage, value: String(damage) },
    { on: seat.poison > 0, icon: <Biohazard />, label: t.poison, value: String(seat.poison) },
    { on: tax > 0, icon: <Gem />, label: t.tax, value: `+${tax}` },
    { on: seat.energy > 0, icon: <Zap />, label: t.energy, value: String(seat.energy) },
    {
      on: seat.experience > 0,
      icon: <Sparkles />,
      label: t.experience,
      value: String(seat.experience),
    },
  ].filter((mark) => mark.on);

  const classes = [
    'seat',
    active && 'is-active',
    highlighted && 'is-highlighted',
    out && 'is-out',
    compact && 'is-compact',
  ];
  return (
    <section
      className={classes.filter(Boolean).join(' ')}
      style={
        {
          '--seat-color': SEAT_COLORS[index],
          gridRow,
          gridColumn: place.wide ? '1 / -1' : place.column,
        } as CSSProperties
      }
      aria-label={name}
    >
      <div
        className={`seat__face${place.rotation % 180 ? ' is-sideways' : ''}`}
        style={{ '--rotation': `${place.rotation}deg` } as CSSProperties}
      >
        {seat.commander?.image && (
          <img className="seat__art" src={seat.commander.image} alt="" draggable={false} />
        )}
        <button type="button" className="seat__half" aria-label={t.lose(name)} {...press(-1)}>
          <span aria-hidden="true">−</span>
        </button>
        <button
          type="button"
          className="seat__half is-plus"
          aria-label={t.gain(name)}
          {...press(1)}
        >
          <span aria-hidden="true">+</span>
        </button>
        <div className="seat__center">
          <button
            type="button"
            className="seat__name"
            aria-label={t.openSeat(name)}
            onClick={onOpen}
          >
            {name}
          </button>
          {seat.commander && (
            <span className="seat__commander">{shortCommander(seat.commander.name)}</span>
          )}
          <div className="seat__life">
            <strong aria-live="polite">{seat.life}</strong>
            {recent !== 0 && (
              <em aria-hidden="true">{recent > 0 ? `+${recent}` : `−${-recent}`}</em>
            )}
          </div>
          <ul className="seat__marks">
            {out && (
              <li>
                <Skull aria-hidden="true" />
                {t.out[out]}
              </li>
            )}
            {!out &&
              marks.map((mark) => (
                <li key={mark.label} aria-label={`${mark.label} ${mark.value}`.trim()}>
                  {mark.icon}
                  {mark.value}
                </li>
              ))}
          </ul>
        </div>
        {active && <span className="seat__turn">{t.yourTurn}</span>}
      </div>
    </section>
  );
}
