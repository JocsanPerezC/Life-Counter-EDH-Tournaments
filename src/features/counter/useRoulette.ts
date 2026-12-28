import { useCallback, useEffect, useRef, useState } from 'react';
import { spinDelays } from '@/features/counter/chance';

/** Resalta los asientos por turnos, cada vez más lento, hasta caer en el elegido. */
export function useRoulette() {
  const [highlighted, setHighlighted] = useState<number>();
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const spin = useCallback((order: number[], chosen: number, done: () => void) => {
    window.clearTimeout(timer.current);
    const finish = () => {
      setHighlighted(undefined);
      done();
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    // Dos vueltas completas y el último paso cae justo en el asiento elegido.
    const steps = order.length * 2 + order.indexOf(chosen) + 1;
    const delays = spinDelays(steps);
    const tick = (step: number) => {
      if (step === steps) {
        finish();
        return;
      }
      setHighlighted(order[step % order.length]);
      timer.current = window.setTimeout(() => tick(step + 1), delays[step]);
    };
    tick(0);
  }, []);
  return { highlighted, spinning: highlighted !== undefined, spin };
}
