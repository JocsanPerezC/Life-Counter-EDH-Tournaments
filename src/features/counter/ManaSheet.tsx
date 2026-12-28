import { Diamond, Droplet, Flame, RotateCcw, Skull, Sun, TreePine } from 'lucide-react';
import type { ReactNode } from 'react';
import { Sheet } from '@/components/Sheet';
import {
  EMPTY_POOL,
  MANA,
  changePool,
  emptyMana,
  totalMana,
  type Mana,
  type Pool,
} from '@/domain/mana';
import { useTexts } from '@/i18n';

const ICONS: Record<Mana, ReactNode> = {
  white: <Sun />,
  blue: <Droplet />,
  black: <Skull />,
  red: <Flame />,
  green: <TreePine />,
  colorless: <Diamond />,
};

/** Maná por color y storm: tocar suma, el botón pequeño resta. */
export function ManaSheet({
  pool,
  rotation,
  clearsAlone,
  onChange,
  onClose,
}: {
  pool: Pool;
  rotation: number;
  /** Con los turnos encendidos se vacía al pasar el turno. */
  clearsAlone: boolean;
  onChange: (change: (pool: Pool) => Pool) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const total = totalMana(pool);
  const tile = (kind: Mana | 'storm', label: string, icon?: ReactNode) => (
    <div className={`mana is-${kind}`} key={kind}>
      <button
        type="button"
        aria-label={t.increase(label)}
        onClick={() => onChange((current) => changePool(current, kind, 1))}
      >
        <span>
          {icon}
          {label}
        </span>
        <output key={pool[kind]} aria-label={label}>
          {pool[kind]}
        </output>
      </button>
      <button
        type="button"
        aria-label={t.decrease(label)}
        disabled={!pool[kind]}
        onClick={() => onChange((current) => changePool(current, kind, -1))}
      >
        −
      </button>
    </div>
  );
  return (
    <Sheet
      title={t.manaStorm}
      subtitle={clearsAlone ? t.manaClears : undefined}
      rotation={rotation}
      onClose={onClose}
      footer={
        <div className="grid-2">
          <button
            type="button"
            className="button"
            disabled={!total}
            onClick={() => onChange(emptyMana)}
          >
            {t.emptyMana(total)}
          </button>
          <button
            type="button"
            className="button is-danger"
            disabled={!total && !pool.storm}
            onClick={() => onChange(() => EMPTY_POOL)}
          >
            <RotateCcw aria-hidden="true" />
            {t.allToZero}
          </button>
        </div>
      }
    >
      <div className="mana-grid">
        {MANA.map((kind) => tile(kind, t.mana[kind], ICONS[kind]))}
        {tile('storm', t.storm)}
      </div>
    </Sheet>
  );
}
