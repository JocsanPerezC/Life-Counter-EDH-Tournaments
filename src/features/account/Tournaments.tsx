import { useEffect, useState } from 'react';
import { DoorOpen, Swords } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useTexts } from '@/i18n';
import { loadTournaments, type MyTournament } from '@/lib/edh';

/** El torneo que se juega. Casi siempre es uno; si hay más, sale una tarjeta por cada uno. */
export function Tournaments({
  ask,
  joined,
  onEnter,
}: {
  ask: boolean;
  joined?: string;
  onEnter: (tournament: MyTournament) => void;
}) {
  const t = useTexts();
  const [list, setList] = useState<MyTournament[] | 'failed'>();
  const [asking, setAsking] = useState<MyTournament>();
  useEffect(() => {
    let active = true;
    loadTournaments().then(
      (found) => active && setList(found),
      () => active && setList('failed'),
    );
    return () => {
      active = false;
    };
  }, []);
  if (!Array.isArray(list) || !list.length)
    return (
      <section className="my-tournament">
        <h3>{t.yourTournament}</h3>
        {!list && <p className="empty">{t.loading}</p>}
        {list === 'failed' && <p className="problem">{t.signInErrors.network}</p>}
        {Array.isArray(list) && <p className="empty">{t.tournamentsEmpty}</p>}
      </section>
    );
  return (
    <>
      {list.map((tournament) => (
        <section className="my-tournament" key={tournament.id}>
          <p>
            <Swords aria-hidden="true" />
            {t.yourTournament}
          </p>
          <h3>{tournament.name}</h3>
          <button
            type="button"
            className="button is-primary is-full"
            disabled={joined === tournament.id}
            onClick={() => (ask ? setAsking(tournament) : onEnter(tournament))}
          >
            <DoorOpen aria-hidden="true" />
            {joined === tournament.id ? t.entered : t.enterTournament}
          </button>
          <p className="hint">{t.enterHint}</p>
        </section>
      ))}
      {asking && (
        <ConfirmDialog
          title={t.enterTitle}
          text={t.enterText}
          action={t.enterConfirm}
          onCancel={() => setAsking(undefined)}
          onConfirm={() => onEnter(asking)}
        />
      )}
    </>
  );
}
