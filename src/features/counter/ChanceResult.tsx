import { useEffect, useRef, useState } from 'react';
import { Die } from '@/features/counter/Die';
import { useTexts } from '@/i18n';
import { motionOff } from '@/lib/device';

/** Un segundo en el aire; en motion.css la moneda dura lo mismo. */
const DURATION = 1000;

export type Throw = { id: number; sides: number; value: number } | { id: number; heads: boolean };

function Coin({
  heads,
  spinning,
  onLand,
}: {
  heads: boolean;
  spinning: boolean;
  onLand: () => void;
}) {
  const t = useTexts();
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(onLand, DURATION);
    return () => window.clearTimeout(timer);
  }, [spinning, onLand]);
  return (
    <div className="coin" aria-hidden="true">
      <div className={`coin__sides ${heads ? 'is-heads' : 'is-tails'}`}>
        <span>{t.heads}</span>
        <span>{t.tails}</span>
      </div>
    </div>
  );
}

/** Un dado o una moneda en el aire; al caer dice el resultado. */
export function ChanceResult({ result }: { result: Throw }) {
  const t = useTexts();
  const [still] = useState(motionOff);
  const [landed, setLanded] = useState(still);
  const [land] = useState(() => () => setLanded(true));
  // El menú es largo: que el lanzamiento no quede fuera de la vista.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Con llaves: en los navegadores nuevos devuelve una promesa y React la tomaría por la limpieza.
    void box.current?.scrollIntoView?.({ block: 'center' });
  }, []);
  const isDie = 'sides' in result;
  const label = isDie ? t.die(result.sides) : t.coin;
  const value = isDie ? String(result.value) : result.heads ? t.heads : t.tails;
  return (
    <div className="chance-result" ref={box}>
      {isDie ? (
        <Die
          sides={result.sides}
          value={result.value}
          duration={still ? 0 : DURATION}
          onLand={land}
        />
      ) : (
        <Coin heads={result.heads} spinning={!still} onLand={land} />
      )}
      <output>
        {label}
        {landed && (
          <>
            : <strong>{value}</strong>
          </>
        )}
      </output>
    </div>
  );
}
