import type { ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { useTexts } from '@/i18n';

/** Fila con un número y sus botones − y +. */
export function Stepper({
  label,
  detail,
  icon,
  value,
  display = String(value),
  min = 0,
  max = Infinity,
  onChange,
  onRemove,
}: {
  label: string;
  detail?: string;
  icon?: ReactNode;
  value: number;
  display?: string;
  min?: number;
  max?: number;
  onChange: (delta: number) => void;
  /** Con esto, en el mínimo el botón de restar quita la fila. */
  onRemove?: () => void;
}) {
  const t = useTexts();
  const removes = onRemove && value <= min;
  const name = detail ? `${label}, ${detail}` : label;
  return (
    <div className="stepper">
      <span className="stepper__label">
        {icon}
        <span>
          {label}
          {detail && <small>{detail}</small>}
        </span>
      </span>
      <button
        type="button"
        aria-label={removes ? t.removeCounter(name) : t.decrease(name)}
        disabled={!removes && value <= min}
        onClick={() => (removes ? onRemove() : onChange(-1))}
      >
        {removes ? <Trash2 aria-hidden="true" /> : '−'}
      </button>
      <output aria-label={name}>{display}</output>
      <button
        type="button"
        aria-label={t.increase(name)}
        disabled={value >= max}
        onClick={() => onChange(1)}
      >
        +
      </button>
    </div>
  );
}
