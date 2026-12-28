import { useEffect, useState } from 'react';

type Result<T> = { query: string; found?: T[]; failed?: boolean };

/** Busca cuando se deja de escribir. `search` tiene que ser siempre la misma función. */
export function useSearch<T>(
  text: string,
  search: (query: string, signal: AbortSignal) => Promise<T[]>,
) {
  const [result, setResult] = useState<Result<T>>();
  const query = text.trim();
  const enough = query.length >= 2;
  useEffect(() => {
    if (!enough) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      search(query, controller.signal).then(
        (found) => setResult({ query, found }),
        () => {
          if (!controller.signal.aborted) setResult({ query, failed: true });
        },
      );
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, enough, search]);
  const current = enough && result?.query === query ? result : undefined;
  return { found: current?.found, failed: current?.failed, searching: enough && !current };
}
