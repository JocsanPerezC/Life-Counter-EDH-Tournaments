import { useEffect, useState, type FormEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { ExternalLink, LogOut, RefreshCw, Swords } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import type { TournamentTable } from '@/domain/tournament';
import type { AccountStore } from '@/features/account/useAccount';
import { useTexts } from '@/i18n';
import {
  loadTable,
  loadTournaments,
  openSite,
  signIn,
  signInWithGoogle,
  type MyTournament,
  type SignInError,
} from '@/lib/edh';

function SignIn({ onEntered }: { onEntered: () => Promise<boolean> }) {
  const t = useTexts();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SignInError>();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    const problem = await signIn(email.trim(), password);
    if (problem) setError(problem);
    else if (!(await onEntered())) setError('network');
    setBusy(false);
  };
  const enterWithGoogle = async () => {
    setBusy(true);
    setError(undefined);
    try {
      if ((await signInWithGoogle()) && !(await onEntered())) setError('network');
    } catch {
      setError('google');
    }
    setBusy(false);
  };
  return (
    <section>
      <p className="hint">{t.signInHint}</p>
      {Capacitor.isNativePlatform() && (
        <button
          type="button"
          className="button is-full"
          disabled={busy}
          onClick={() => void enterWithGoogle()}
        >
          {t.withGoogle}
        </button>
      )}
      <form onSubmit={(event) => void submit(event)}>
        <div className="field">
          <label>
            <span>{t.email}</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
        </div>
        <div className="field">
          <label>
            <span>{t.password}</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        </div>
        {error && (
          <p className="problem" role="alert">
            {t.signInErrors[error]}
          </p>
        )}
        <button type="submit" className="button is-primary is-full" disabled={busy}>
          {busy ? t.signingIn : t.signIn}
        </button>
      </form>
      <button type="button" className="button is-full is-quiet" onClick={openSite}>
        <ExternalLink aria-hidden="true" />
        {t.noAccount}
      </button>
    </section>
  );
}

type Loaded = { tournament: MyTournament; table: TournamentTable };

function Tournaments({
  ask,
  onTable,
}: {
  /** Hay una partida empezada: cargar la mesa la reemplaza. */
  ask: boolean;
  onTable: (table: TournamentTable, event: string) => void;
}) {
  const t = useTexts();
  const [list, setList] = useState<MyTournament[] | 'failed'>();
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<{ id: string; text: string }>();
  const [pending, setPending] = useState<Loaded>();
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
  const place = ({ tournament, table }: Loaded) =>
    onTable(table, t.tableLabel(tournament.name, table.round, table.table));
  const load = async (tournament: MyTournament) => {
    setBusy(tournament.id);
    setProblem(undefined);
    const fail = (text: string) => setProblem({ id: tournament.id, text });
    try {
      const table = await loadTable(tournament);
      if (table === 'missing') fail(t.tableMissing);
      else if (table === 'private') fail(t.tablePrivate);
      else if (ask) setPending({ tournament, table });
      else place({ tournament, table });
    } catch {
      fail(t.signInErrors.network);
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
        list.map((tournament) => (
          <div className="card" key={tournament.id}>
            <b>{tournament.name}</b>
            <button
              type="button"
              className="button is-full"
              disabled={busy !== undefined}
              onClick={() => void load(tournament)}
            >
              <Swords aria-hidden="true" />
              {busy === tournament.id ? t.loading : t.loadTable}
            </button>
            {problem?.id === tournament.id && (
              <p className="problem" role="alert">
                {problem.text}
              </p>
            )}
          </div>
        ))}
      {Array.isArray(list) && list.length > 0 && <p className="hint">{t.tableNote}</p>}
      {pending && (
        <ConfirmDialog
          title={t.loadTableTitle}
          text={t.loadTableText}
          action={t.loadTable}
          onCancel={() => setPending(undefined)}
          onConfirm={() => place(pending)}
        />
      )}
    </section>
  );
}

/** Entrar con la cuenta de EDH-Tournaments, o lo que trae esa cuenta. */
export function AccountSheet({
  store: { account, failed, refresh, leave },
  started,
  onTable,
  onClose,
}: {
  store: AccountStore;
  started: boolean;
  onTable: (table: TournamentTable, event: string) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const [busy, setBusy] = useState(false);
  if (!account)
    return (
      <Sheet title="EDH-Tournaments" subtitle={t.edhHint} onClose={onClose}>
        <SignIn onEntered={refresh} />
      </Sheet>
    );
  return (
    <Sheet
      title="EDH-Tournaments"
      subtitle={`${account.nickname} · ${t.accountCounts(account.decks.length, account.friends.length)}`}
      onClose={onClose}
      footer={
        <div className="grid-2">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void refresh().then(() => setBusy(false));
            }}
          >
            <RefreshCw aria-hidden="true" />
            {t.refresh}
          </button>
          <button type="button" className="button is-danger" onClick={() => void leave()}>
            <LogOut aria-hidden="true" />
            {t.signOut}
          </button>
        </div>
      }
    >
      <section>
        {failed && (
          <p className="problem" role="status">
            {t.refreshFailed}
          </p>
        )}
        <p className="hint">{t.accountUse}</p>
        <h3>{t.yourDecks}</h3>
        {!account.decks.length && <p className="empty">{t.noDecks}</p>}
        <ul className="results">
          {account.decks.map((deck) => (
            <li className="results__row" key={deck.id}>
              {deck.commander?.image && <img src={deck.commander.image} alt="" loading="lazy" />}
              <span>
                {deck.name}
                {deck.commander && <small>{deck.commander.name}</small>}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <Tournaments ask={started} onTable={onTable} />
    </Sheet>
  );
}
