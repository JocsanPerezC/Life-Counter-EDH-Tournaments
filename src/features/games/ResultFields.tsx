import { Droplet, Handshake } from 'lucide-react';
import { Stepper } from '@/components/Stepper';
import { winnerCounts } from '@/domain/formats';
import type { TournamentRules } from '@/domain/official';
import { maxKills, toggleWinner, type ResultDraft } from '@/domain/tournament';
import { WIN_METHODS } from '@/domain/winMethods';
import { SeatDot } from '@/features/counter/SeatDot';
import { useTexts } from '@/i18n';

/** Quién ganó y cómo. En una mesa de torneo pide además lo que ese torneo registra. */
export function ResultFields({
  names,
  format,
  rules,
  draft,
  onChange,
}: {
  names: string[];
  format: string;
  rules?: TournamentRules;
  draft: ResultDraft;
  onChange: (draft: ResultDraft) => void;
}) {
  const t = useTexts();
  const counts = winnerCounts(format, names.length);
  const { winners } = draft;
  const chosen = winners === 'draw' ? [] : winners;
  const methods = rules ? rules.winMethods : WIN_METHODS;
  const title =
    counts.length > 1
      ? t.whoWonSide(counts[1])
      : counts[0] > 1
        ? t.whoWonMany(counts[0])
        : t.whoWon;
  const add = (key: 'points' | 'kills', seat: number, delta: number) =>
    onChange({
      ...draft,
      [key]: draft[key].map((value, index) =>
        index === seat ? Math.max(0, value + delta) : value,
      ),
    });
  return (
    <>
      <section>
        <h3>{title}</h3>
        <div className="grid-2" role="group" aria-label={title}>
          {names.map((name, index) => (
            <button
              key={index}
              type="button"
              className="button"
              aria-pressed={chosen.includes(index)}
              onClick={() => onChange({ ...draft, winners: toggleWinner(chosen, index, counts) })}
            >
              <SeatDot index={index} />
              <span>{name}</span>
            </button>
          ))}
          <button
            type="button"
            className="button"
            aria-pressed={winners === 'draw'}
            onClick={() => onChange({ ...draft, winners: 'draw' })}
          >
            <Handshake aria-hidden="true" />
            {t.draw}
          </button>
        </div>
        {chosen.length > 0 && methods.length > 0 && (
          <>
            <h3>
              {t.howWon} <small>({t.optional})</small>
            </h3>
            <div className="chips" role="group" aria-label={t.howWon}>
              {methods.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={draft.method === option}
                  onClick={() =>
                    onChange({ ...draft, method: draft.method === option ? undefined : option })
                  }
                >
                  {t.methods[option]}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      {rules && (
        <section className="result-numbers">
          <h3>{t.points}</h3>
          <p className="hint">{t.pointsHint}</p>
          {names.map((name, index) => (
            <Stepper
              key={index}
              label={name}
              detail={t.points}
              icon={<SeatDot index={index} />}
              value={draft.points[index]}
              max={999}
              onChange={(delta) => add('points', index, delta)}
            />
          ))}
          {rules.tracksKills && (
            <>
              <h3>{t.kills}</h3>
              {names.map((name, index) => (
                <Stepper
                  key={index}
                  label={name}
                  detail={t.kills}
                  icon={<SeatDot index={index} />}
                  value={draft.kills[index]}
                  max={maxKills(names.length)}
                  onChange={(delta) => add('kills', index, delta)}
                />
              ))}
            </>
          )}
          {rules.tracksFirstBlood && (
            <>
              <h3>
                <Droplet aria-hidden="true" />
                {t.firstBlood}
              </h3>
              <div className="chips" role="group" aria-label={t.firstBlood}>
                {names.map((name, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-pressed={draft.firstBlood === index}
                    onClick={() =>
                      onChange({
                        ...draft,
                        firstBlood: draft.firstBlood === index ? undefined : index,
                      })
                    }
                  >
                    <SeatDot index={index} />
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
