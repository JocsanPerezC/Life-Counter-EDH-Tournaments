import { useCallback, useEffect, useRef, useState } from 'react';
import type { TournamentDetail } from '@/domain/tournament';
import { loadTournament } from '@/lib/edh';

/** Cada cuánto se pregunta si ya inició la ronda. */
const EVERY = 20_000;

/** Pregunta por la mesa que toca mientras la app está a la vista. */
export function useTournamentTable(id: string) {
  const [detail, setDetail] = useState<TournamentDetail>();
  const [problem, setProblem] = useState<'offline' | 'closed'>();
  const [checking, setChecking] = useState(false);
  const busy = useRef(false);
  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      const found = await loadTournament(id);
      setDetail(found);
      setProblem(found ? undefined : 'closed');
    } catch {
      // Lo último que se supo de la mesa sigue sirviendo.
      setProblem('offline');
    }
    busy.current = false;
    setChecking(false);
  }, [id]);
  useEffect(() => {
    const look = () => {
      if (!document.hidden) void check();
    };
    const first = window.setTimeout(look);
    const timer = window.setInterval(look, EVERY);
    window.addEventListener('online', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener('online', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, [check]);
  return { detail, problem, checking, check: () => void check() };
}
