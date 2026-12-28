import { useEffect, useState } from 'react';
import { motionOff } from '@/lib/device';

const TICKS = 9;
const TICK = 55;

/** Un dado o una moneda: rueda un momento y cae en el resultado, que ya estaba decidido. */
export function ChanceResult({
  label,
  value,
  faces,
}: {
  label: string;
  value: string;
  /** Lo que puede salir; se ve pasar mientras rueda. */
  faces: string[];
}) {
  const [left, setLeft] = useState(() => (motionOff() ? 0 : TICKS));
  useEffect(() => {
    if (!left) return;
    const timer = window.setTimeout(() => setLeft((ticks) => ticks - 1), TICK);
    return () => window.clearTimeout(timer);
  }, [left]);
  const rolling = left > 0;
  return (
    <output className={`chance-result${rolling ? ' is-rolling' : ''}`}>
      <span>{label}</span>
      <strong aria-hidden={rolling}>{rolling ? faces[(left * 7) % faces.length] : value}</strong>
    </output>
  );
}
