import { useEffect, useState } from 'react';

/** La hora, al día mientras `running`. Cambiar `key` (otro reloj) la vuelve a leer. */
export function useNow(running: boolean, key: unknown) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running, key]);
  return now;
}
