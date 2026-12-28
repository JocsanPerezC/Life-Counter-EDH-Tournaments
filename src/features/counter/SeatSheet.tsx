import { useState } from 'react';
import {
  Biohazard,
  Castle,
  Crown,
  Gem,
  Landmark,
  Radiation,
  ArrowRight,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import type { Person } from '@/domain/archive';
import { hasCommanderDamage, type Format } from '@/domain/formats';
import {
  COMMANDER_DAMAGE_LIMIT,
  SEAT_NAME_LIMIT,
  TAX_STEP,
  changeCasts,
  changeCommanderDamage,
  changeCount,
  openingHand,
  outReason,
  renameSeat,
  setCommander,
  setPartner,
  toggleBlessing,
  toggleHolder,
  type CounterState,
} from '@/domain/lifeCounter';
import { CommanderPicker } from '@/features/counter/CommanderPicker';
import { ExtraCounters } from '@/features/counter/ExtraCounters';
import { PeoplePicker } from '@/features/counter/PeoplePicker';
import { SeatDot } from '@/features/counter/SeatDot';
import { seatName } from '@/features/counter/seats';
import { useTexts } from '@/i18n';
import type { Account } from '@/lib/edh';
import { findCommander } from '@/lib/scryfall';

const COMMANDERS = [0, 1] as const;

/** Ficha de un asiento: daño de comandante, contadores, nombre y comandante. */
export function SeatSheet({
  index,
  counter,
  format,
  rotation,
  freeMulligan,
  account,
  known,
  onPlay,
  onSwap,
  onGiveTurn,
  onClose,
}: {
  index: number;
  counter: CounterState;
  format: Format;
  rotation: number;
  /** El primer mulligan no quita carta. */
  freeMulligan: boolean;
  account: Account | null;
  /** Con quién ya se jugó en este celular. */
  known: Person[];
  onPlay: (change: (counter: CounterState) => CounterState) => void;
  /** Sin definir si la partida ya empezó. */
  onSwap?: (other: number) => void;
  /** Sin definir si ya es su turno o si los turnos están apagados. */
  onGiveTurn?: () => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const seat = counter.seats[index];
  // Borrador propio: el nombre se guarda sin espacios al final, pero se pueden escribir.
  const [draft, setDraft] = useState(seat.name ?? '');
  // Los mulligans van arriba al empezar y bajan cuando ya hubo golpes; no se mueven con la hoja abierta.
  const [opening] = useState(() =>
    counter.seats.every(({ life }) => life === counter.startingLife),
  );
  const out = outReason(seat);
  // En Oathbreaker, el planeswalker y su hechizo insignia llevan cada uno su impuesto.
  const oathbreaker = format === 'Oathbreaker';
  const rivals = counter.seats.map((_, rival) => rival).filter((rival) => rival !== index);
  const seatPerson = ({ name, commander }: Person) => {
    setDraft(name);
    onPlay((state) => setCommander(renameSeat(state, index, name), index, commander));
    // Los amigos llegan sin arte: se busca aparte y, si no hay conexión, queda el nombre.
    if (commander && !commander.image)
      void findCommander(commander.name).then(
        (found) =>
          found &&
          onPlay((state) =>
            state.seats[index]?.commander?.name === commander.name
              ? setCommander(state, index, found)
              : state,
          ),
        () => undefined,
      );
  };
  const mulligans = (
    <section>
      <Stepper
        label={t.mulligans}
        detail={t.openingHand(openingHand(seat.mulligans, freeMulligan))}
        icon={<RefreshCw aria-hidden="true" />}
        value={seat.mulligans}
        onChange={(delta) => onPlay((state) => changeCount(state, index, 'mulligans', delta))}
      />
    </section>
  );
  return (
    <Sheet
      title={seatName(counter, index, t)}
      subtitle={out ? t.out[out] : t.lifeTotal(seat.life)}
      rotation={rotation}
      onClose={onClose}
      footer={
        onGiveTurn && (
          <button type="button" className="button is-primary" onClick={onGiveTurn}>
            <ArrowRight aria-hidden="true" />
            {t.giveTurn}
          </button>
        )
      }
    >
      {opening && mulligans}
      {hasCommanderDamage(format) && (
        <section>
          <h3>{t.damageTaken}</h3>
          {rivals.map((rival) =>
            COMMANDERS.filter((number) => number === 0 || counter.seats[rival].partner).map(
              (number) => {
                const value = seat.damage[rival][number];
                return (
                  <div key={`${rival}-${number}`}>
                    <Stepper
                      label={seatName(counter, rival, t)}
                      detail={
                        counter.seats[rival].partner ? t.commanderNumber(number + 1) : undefined
                      }
                      icon={<SeatDot index={rival} />}
                      value={value}
                      onChange={(delta) =>
                        onPlay((state) => changeCommanderDamage(state, index, rival, number, delta))
                      }
                    />
                    {value > 0 && (
                      <p className="damage-left">
                        <span
                          style={{
                            width: `${Math.min(100, (value / COMMANDER_DAMAGE_LIMIT) * 100)}%`,
                          }}
                        />
                        {t.damageLeft(COMMANDER_DAMAGE_LIMIT - value)}
                      </p>
                    )}
                  </div>
                );
              },
            ),
          )}
        </section>
      )}
      <section>
        <h3>{t.counters}</h3>
        <Stepper
          label={t.poison}
          icon={<Biohazard aria-hidden="true" />}
          value={seat.poison}
          onChange={(delta) => onPlay((state) => changeCount(state, index, 'poison', delta))}
        />
        {COMMANDERS.filter((number) => number === 0 || seat.partner || oathbreaker).map(
          (number) => (
            <Stepper
              key={number}
              label={t.tax}
              detail={
                oathbreaker
                  ? [t.oathbreaker, t.signatureSpell][number]
                  : seat.partner
                    ? t.commanderNumber(number + 1)
                    : undefined
              }
              icon={<Gem aria-hidden="true" />}
              value={seat.casts[number]}
              display={seat.casts[number] ? `+${seat.casts[number] * TAX_STEP}` : '0'}
              onChange={(delta) => onPlay((state) => changeCasts(state, index, number, delta))}
            />
          ),
        )}
        <Stepper
          label={t.energy}
          icon={<Zap aria-hidden="true" />}
          value={seat.energy}
          onChange={(delta) => onPlay((state) => changeCount(state, index, 'energy', delta))}
        />
        <Stepper
          label={t.experience}
          icon={<Sparkles aria-hidden="true" />}
          value={seat.experience}
          onChange={(delta) => onPlay((state) => changeCount(state, index, 'experience', delta))}
        />
        <Stepper
          label={t.rad}
          icon={<Radiation aria-hidden="true" />}
          value={seat.rad}
          onChange={(delta) => onPlay((state) => changeCount(state, index, 'rad', delta))}
        />
        <div className="grid-2">
          {(['monarch', 'initiative'] as const).map((token) => (
            <button
              key={token}
              type="button"
              className="button"
              aria-pressed={counter[token] === index}
              onClick={() => onPlay((state) => toggleHolder(state, token, index))}
            >
              {token === 'monarch' ? <Crown aria-hidden="true" /> : <Castle aria-hidden="true" />}
              {t[token]}
            </button>
          ))}
          <button
            type="button"
            className="button is-full"
            aria-pressed={seat.blessing}
            onClick={() => onPlay((state) => toggleBlessing(state, index))}
          >
            <Landmark aria-hidden="true" />
            {t.blessing}
          </button>
        </div>
      </section>
      <ExtraCounters index={index} counter={counter} onPlay={onPlay} />
      {!opening && mulligans}
      <section>
        {!seat.player && (
          <PeoplePicker
            account={account}
            known={known}
            seated={counter.seats.flatMap(({ name }) => (name ? [name] : []))}
            onPick={seatPerson}
          />
        )}
        {onSwap && (
          <>
            <h3>{t.swapWith}</h3>
            <div className="chips">
              {rivals.map((rival) => (
                <button key={rival} type="button" onClick={() => onSwap(rival)}>
                  <SeatDot index={rival} />
                  {seatName(counter, rival, t)}
                </button>
              ))}
            </div>
          </>
        )}
        <h3>{oathbreaker ? t.oathbreaker : t.commander}</h3>
        {/* En la mesa oficial, el nombre es el de la inscripción. */}
        {seat.player ? (
          <p className="hint">{t.officialSeat}</p>
        ) : (
          <div className="field">
            <label>
              <span>{t.name}</span>
              <input
                value={draft}
                maxLength={SEAT_NAME_LIMIT}
                placeholder={t.player(index + 1)}
                autoComplete="off"
                onChange={(event) => {
                  const { value } = event.target;
                  setDraft(value);
                  onPlay((state) => renameSeat(state, index, value));
                }}
              />
            </label>
          </div>
        )}
        <CommanderPicker
          commander={seat.commander}
          oathbreaker={oathbreaker}
          onPick={(commander) => onPlay((state) => setCommander(state, index, commander))}
        />
        {!oathbreaker && (
          <label className="switch">
            <span>{t.partner}</span>
            <input
              type="checkbox"
              role="switch"
              checked={seat.partner}
              onChange={(event) => {
                const { checked } = event.target;
                onPlay((state) => setPartner(state, index, checked));
              }}
            />
          </label>
        )}
      </section>
    </Sheet>
  );
}
