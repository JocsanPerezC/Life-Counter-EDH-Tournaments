import { useEffect, useState } from 'react';
import { Armchair, Swords } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  canSeat,
  candidates,
  unofficialReason,
  type Participant,
  type TournamentDetail,
} from '@/domain/tournament';
import { useTexts } from '@/i18n';
import { loadTournament, loadTournaments, type MyTournament } from '@/lib/edh';

/** Elige quiénes juegan: la mesa que toca viene marcada y se pueden sumar otros inscritos. */
function TablePicker({
  detail,
  ask,
  onSeat,
}: {
  detail: TournamentDetail;
  /** Hay una partida empezada: sentar la mesa la reemplaza. */
  ask: boolean;
  onSeat: (detail: TournamentDetail, chosen: string[]) => void;
}) {
  const t = useTexts();
  const people = candidates(detail);
  const [chosen, setChosen] = useState(() => people.table.map(({ id }) => id));
  const [asking, setAsking] = useState(false);
  const { table } = detail;
  const reason = unofficialReason(detail, chosen);
  const group = (title: string, list: Participant[]) =>
    list.length > 0 && (
      <>
        <h3>{title}</h3>
        <div className="chips" role="group" aria-label={title}>
          {list.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={chosen.includes(id)}
              onClick={() =>
                setChosen((current) =>
                  current.includes(id) ? current.filter((other) => other !== id) : [...current, id],
                )
              }
            >
              {id === detail.me ? t.you(name) : name}
            </button>
          ))}
        </div>
      </>
    );
  return (
    <>
      {group(table ? t.yourTable(table.round, table.number) : t.yourSeat, people.table)}
      {group(t.otherPlayers, people.others)}
      <p className="hint" role="status">
        {reason ? t.unofficial[reason] : table?.reported ? t.officialAgain : t.official}
      </p>
      <button
        type="button"
        className="button is-primary is-full"
        disabled={!canSeat(chosen.length)}
        onClick={() => (ask ? setAsking(true) : onSeat(detail, chosen))}
      >
        <Armchair aria-hidden="true" />
        {t.seatThem(chosen.length)}
      </button>
      {asking && (
        <ConfirmDialog
          title={t.loadTableTitle}
          text={t.loadTableText}
          action={t.loadTableConfirm}
          onCancel={() => setAsking(false)}
          onConfirm={() => onSeat(detail, chosen)}
        />
      )}
    </>
  );
}

/** Los torneos activos de la cuenta y quiénes se pueden sentar de cada uno. */
export function Tournaments({
  ask,
  onSeat,
}: {
  ask: boolean;
  onSeat: (detail: TournamentDetail, chosen: string[]) => void;
}) {
  const t = useTexts();
  const [list, setList] = useState<MyTournament[] | 'failed'>();
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<{ id: string; text: string }>();
  const [detail, setDetail] = useState<TournamentDetail>();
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
  const load = async (id: string) => {
    setBusy(id);
    setProblem(undefined);
    setDetail(undefined);
    try {
      const found = await loadTournament(id);
      if (found) setDetail(found);
      else setProblem({ id, text: t.tournamentClosed });
    } catch {
      setProblem({ id, text: t.signInErrors.network });
    }
    setBusy(undefined);
  };
  return (
    <section>
      <h3>{t.tournaments}</h3>
      {!list && <p className="empty">{t.loading}</p>}
      {list === 'failed' && <p className="problem">{t.signInErrors.network}</p>}
      {Array.isArray(list) && !list.length && <p className="empty">{t.tournamentsEmpty}</p>}
      {Array.isArray(list) &&
        list.map(({ id, name }) => (
          <div className="card" key={id}>
            <b>{name}</b>
            {detail?.id === id ? (
              <TablePicker detail={detail} ask={ask} onSeat={onSeat} />
            ) : (
              <button
                type="button"
                className="button is-full"
                disabled={busy !== undefined}
                onClick={() => void load(id)}
              >
                <Swords aria-hidden="true" />
                {busy === id ? t.loading : t.choosePlayers}
              </button>
            )}
            {problem?.id === id && (
              <p className="problem" role="alert">
                {problem.text}
              </p>
            )}
          </div>
        ))}
    </section>
  );
}
