import { useEffect, type CSSProperties } from 'react';
import { Trophy } from 'lucide-react';
import { SEAT_COLORS } from '@/features/counter/seats';
import { useTexts } from '@/i18n';
import { motionOff } from '@/lib/device';

const PIECES = 40;
const DURATION = 3000;
const COLORS = ['#f5c84c', '#21b876', '#fffdf7', ...SEAT_COLORS];

/** Confeti y el nombre de quien ganó; se quita solo y no estorba para tocar la mesa. */
export function Celebration({ text, onEnd }: { text: string; onEnd: () => void }) {
  const t = useTexts();
  const pieces = motionOff() ? 0 : PIECES;
  useEffect(() => {
    const timer = window.setTimeout(onEnd, DURATION);
    return () => window.clearTimeout(timer);
  }, [onEnd]);
  return (
    <div className="celebration" role="status">
      {Array.from({ length: pieces }, (_, piece) => {
        // Reparte las piezas con el ángulo áureo: parece azar sin serlo.
        const angle = piece * 2.39996;
        const reach = 24 + ((piece * 37) % 46);
        return (
          <i
            key={piece}
            aria-hidden="true"
            style={
              {
                '--x': `${Math.cos(angle) * reach}vmin`,
                '--y': `${Math.sin(angle) * reach}vmax`,
                '--spin': `${(piece % 2 ? 1 : -1) * (260 + piece * 14)}deg`,
                background: COLORS[piece % COLORS.length],
              } as CSSProperties
            }
          />
        );
      })}
      <div>
        <Trophy aria-hidden="true" />
        <strong>{text}</strong>
        <span>{t.gameSaved}</span>
      </div>
    </div>
  );
}
