import { useState, type FormEvent } from 'react';
import { Stepper } from '@/components/Stepper';
import {
  EXTRA_LIMIT,
  EXTRA_NAME_LIMIT,
  EXTRA_PRESETS,
  changeExtra,
  removeExtra,
  type CounterState,
} from '@/domain/lifeCounter';
import { ExtraIcon } from '@/features/counter/ExtraIcon';
import { extraName } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

/** Contadores que cada jugador agrega: tesoros, fichas o lo que necesite. */
export function ExtraCounters({
  index,
  counter,
  onPlay,
}: {
  index: number;
  counter: CounterState;
  onPlay: (change: (counter: CounterState) => CounterState) => void;
}) {
  const t = useTexts();
  const [draft, setDraft] = useState('');
  const { extras } = counter.seats[index];
  const add = (name: string) => onPlay((state) => changeExtra(state, index, name, 1));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    add(draft);
    setDraft('');
  };
  const missing = EXTRA_PRESETS.filter((preset) => !extras.some(({ name }) => name === preset));
  return (
    <section>
      <h3>{t.extraCounters}</h3>
      {extras.map(({ name, value }) => (
        <Stepper
          key={name}
          label={extraName(name, t)}
          icon={<ExtraIcon name={name} />}
          value={value}
          onChange={(delta) => onPlay((state) => changeExtra(state, index, name, delta))}
          onRemove={() => onPlay((state) => removeExtra(state, index, name))}
        />
      ))}
      {extras.length < EXTRA_LIMIT && (
        <>
          <div className="chips">
            {missing.map((preset) => (
              <button key={preset} type="button" onClick={() => add(preset)}>
                <ExtraIcon name={preset} />
                {t.extras[preset]}
              </button>
            ))}
          </div>
          <form className="field is-inline" onSubmit={submit}>
            <input
              value={draft}
              maxLength={EXTRA_NAME_LIMIT}
              placeholder={t.extraHint}
              aria-label={t.extraNew}
              autoComplete="off"
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" className="button">
              {t.add}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
