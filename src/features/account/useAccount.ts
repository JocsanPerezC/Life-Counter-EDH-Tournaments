import { useCallback, useEffect, useState } from 'react';
import { loadAccount, signOut, type Account } from '@/lib/edh';
import { readStored, writeStored } from '@/lib/storage';

/** Copia del perfil, los mazos y los amigos: así sirven también sin conexión. */
const ACCOUNT_KEY = 'life-counter.account';

function restoreAccount(): Account | null {
  const saved = readStored(ACCOUNT_KEY) as Account | null;
  return saved?.id && saved.nickname && Array.isArray(saved.decks) && Array.isArray(saved.friends)
    ? saved
    : null;
}

/** La cuenta de EDH-Tournaments, si alguien entró. Nada de la app depende de ella. */
export function useAccount() {
  const [account, setAccount] = useState(restoreAccount);
  const [failed, setFailed] = useState(false);
  const keep = useCallback((next: Account | null) => {
    setAccount(next);
    writeStored(ACCOUNT_KEY, next);
  }, []);
  const refresh = useCallback(async () => {
    try {
      keep(await loadAccount());
      setFailed(false);
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }, [keep]);
  const leave = useCallback(async () => {
    keep(null);
    await signOut().catch(() => undefined);
  }, [keep]);

  // Quien nunca entró no hace ninguna solicitud.
  useEffect(() => {
    if (!restoreAccount()) return;
    const timer = window.setTimeout(() => void refresh(), 1500);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  return { account, failed, refresh, leave };
}
export type AccountStore = ReturnType<typeof useAccount>;
