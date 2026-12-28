import type { ReactNode } from 'react';
import { useTexts } from '@/i18n';

/** Fila con un número y sus botones − y +. */
export function Stepper({
  label,
  detail,
  icon,
  value,
  display = String(value),
  min = 0,
  onChange,
}: {
  label: string;
  detail?: string;
  icon?: ReactNode;
  value: number;
  display?: string;
  min?: number;
  onChange: (delta: number) => void;
}) {
  const t = useTexts();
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
        aria-label={t.decrease(name)}
        disabled={value <= min}
        onClick={() => onChange(-1)}
      >
        −
      </button>
      <output aria-label={name}>{display}</output>
      <button type="button" aria-label={t.increase(name)} onClick={() => onChange(1)}>
        +
      </button>
    </div>
  );
}
