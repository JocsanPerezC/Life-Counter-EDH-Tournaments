import { useCallback, useState } from 'react';
import { restoreJoined, type Joined } from '@/domain/joined';
import { readStored, writeStored } from '@/lib/storage';

const JOINED_KEY = 'life-counter.tournament';

/** El torneo al que se entró. Se recuerda al cerrar la app, y es solo de la cuenta que entró. */
export function useJoined(account: string | undefined) {
  const [joined, setJoined] = useState(() => restoreJoined(readStored(JOINED_KEY)));
  const update = useCallback((next: Joined | undefined) => {
    setJoined(next);
    writeStored(JOINED_KEY, next ?? null);
  }, []);
  return { joined: joined?.account === account ? joined : undefined, setJoined: update };
}
