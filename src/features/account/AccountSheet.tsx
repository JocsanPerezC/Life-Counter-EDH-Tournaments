import { useState, type FormEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { ExternalLink, LogOut, RefreshCw } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import type { TournamentDetail } from '@/domain/tournament';
import { Tournaments } from '@/features/account/Tournaments';
import type { AccountStore } from '@/features/account/useAccount';
import { useTexts } from '@/i18n';
import { openSite, signIn, signInWithGoogle, type SignInError } from '@/lib/edh';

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

/** Entrar con la cuenta de EDH-Tournaments, o lo que trae esa cuenta. */
export function AccountSheet({
  store: { account, failed, refresh, leave },
  started,
  onSeat,
  onClose,
}: {
  store: AccountStore;
  started: boolean;
  onSeat: (detail: TournamentDetail, chosen: string[]) => void;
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
      <Tournaments ask={started} onSeat={onSeat} />
    </Sheet>
  );
}
