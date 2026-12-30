import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  Biohazard,
  Castle,
  ChevronDown,
  Crown,
  Gem,
  Landmark,
  Radiation,
  Skull,
  Sparkles,
  Swords,
  VenetianMask,
  Zap,
} from 'lucide-react';
import type { SeatPlace } from '@/domain/layouts';
import { TAX_STEP, highestCommanderDamage, outReason, type SeatState } from '@/domain/lifeCounter';
import { ExtraIcon } from '@/features/counter/ExtraIcon';
import { SEAT_COLORS, extraName, shortCommander } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

const HOLD_DELAY = 450;
const HOLD_REPEAT = 600;
/** Desde aquí el golpe sacude el asiento, y con esta vida o menos el número late. */
const HARD_HIT = 5;
const LOW_LIFE = 5;
const LONG_NAME = 12;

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
  villain,
  active,
  highlighted,
  clock,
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
  /** Archenemy: juega contra todos los demás. */
  villain: boolean;
  active: boolean;
  highlighted: boolean;
  /** El tiempo de este jugador (SeatClock). */
  clock?: ReactNode;
  onChange: (delta: number) => void;
  onOpen: () => void;
}) {
  const t = useTexts();
  const [recent, setRecent] = useState(0);
  // El arte que no se pudo bajar (sin conexión): en su lugar se lee el nombre del comandante.
  const [missingArt, setMissingArt] = useState<string>();
  // El último cambio de vida, venga de aquí o de otra hoja, para animarlo hacia arriba o abajo.
  const [shown, setShown] = useState({ life: seat.life, step: 0 });
  if (shown.life !== seat.life) setShown({ life: seat.life, step: seat.life - shown.life });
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
  const art = seat.commander?.image;
  const hasArt = art !== undefined && art !== missingArt;
  const damage = highestCommanderDamage(seat);
  const tax = (seat.casts[0] + seat.casts[1]) * TAX_STEP;
  // Solo lo que está en juego.
  const marks = [
    { on: villain, icon: <VenetianMask />, label: '', value: t.villain, tone: 'is-villain' },
    { on: monarch, icon: <Crown />, label: t.monarch, value: '' },
    { on: initiative, icon: <Castle />, label: t.initiative, value: '' },
    { on: seat.blessing, icon: <Landmark />, label: t.blessing, value: '' },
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
    { on: seat.rad > 0, icon: <Radiation />, label: t.rad, value: String(seat.rad) },
    ...seat.extras.map(({ name: extra, value }) => ({
      on: value > 0,
      icon: <ExtraIcon name={extra} />,
      label: extraName(extra, t),
      value: String(value),
    })),
  ]
    // La clave lleva el lugar: un contador propio puede llamarse igual que otro de la lista.
    .map((mark, position) => ({ ...mark, key: `${position}-${mark.value}` }))
    .filter((mark) => mark.on);

  const classes = [
    'seat',
    active && 'is-active',
    highlighted && 'is-highlighted',
    out && 'is-out',
    compact && 'is-compact',
    !out && seat.life <= LOW_LIFE && 'is-low',
  ];
  return (
    <section
      className={classes.filter(Boolean).join(' ')}
      style={
        {
          '--seat-color': SEAT_COLORS[index],
          '--order': index,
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
        {hasArt && (
          <img
            className="seat__art"
            src={art}
            alt=""
            draggable={false}
            onError={() => setMissingArt(art)}
          />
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
        {shown.step !== 0 && (
          <span
            key={shown.life}
            className={`seat__flash ${shown.step > 0 ? 'is-up' : 'is-down'}`}
            aria-hidden="true"
          />
        )}
        <div
          key={shown.step <= -HARD_HIT ? `hit-${shown.life}` : 'calm'}
          className={`seat__center${shown.step <= -HARD_HIT ? ' is-hit' : ''}`}
        >
          <button
            type="button"
            className={`seat__name${name.length > LONG_NAME ? ' is-long' : ''}`}
            aria-label={t.openSeat(name)}
            onClick={onOpen}
          >
            <span>{name}</span>
            <ChevronDown aria-hidden="true" />
          </button>
          {seat.commander && (
            <span className={hasArt ? 'sr-only' : 'seat__commander'}>
              {shortCommander(seat.commander.name)}
            </span>
          )}
          {/* Claves con prefijo: la vida y el cambio reciente pueden valer lo mismo (−1 y −1). */}
          <div className="seat__life" aria-live="polite">
            <strong
              key={`life-${seat.life}`}
              className={shown.step ? (shown.step > 0 ? 'is-up' : 'is-down') : undefined}
            >
              {seat.life}
            </strong>
            {recent !== 0 && (
              <em key={`recent-${recent}`} aria-hidden="true">
                {recent > 0 ? `+${recent}` : `−${-recent}`}
              </em>
            )}
          </div>
          <ul className="seat__marks">
            {out && (
              <li className="seat__out">
                <Skull aria-hidden="true" />
                {t.out[out]}
              </li>
            )}
            {!out &&
              marks.map((mark) => (
                <li
                  key={mark.key}
                  className={'tone' in mark ? mark.tone : undefined}
                  aria-label={`${mark.label} ${mark.value}`.trim()}
                >
                  {mark.icon}
                  {mark.value}
                </li>
              ))}
          </ul>
        </div>
        {(active || (clock && !out)) && (
          <div className={`seat__turn${active ? '' : ' is-waiting'}`}>
            {active && <span>{t.yourTurn}</span>}
            {clock}
          </div>
        )}
      </div>
    </section>
  );
}
