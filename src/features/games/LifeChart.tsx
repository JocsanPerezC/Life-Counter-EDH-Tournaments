import { useState } from 'react';
import { CHART_COLORS } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

const WIDTH = 320;
const HEIGHT = 150;
const LEFT = 26;
const PAD = 8;

/** Vida de cada asiento en cada momento. El control muestra los valores de ese momento. */
export function LifeChart({ lives, names }: { lives: number[][]; names: string[] }) {
  const t = useTexts();
  const last = lives.length - 1;
  const [moment, setMoment] = useState(last);
  const [focus, setFocus] = useState<number>();
  if (last < 1) return null;
  // Bajo 0 no aporta nada: la persona ya salió.
  const top = Math.max(20, Math.ceil(Math.max(...lives.flat()) / 20) * 20);
  const step = top > 100 ? Math.ceil(top / 100) * 20 : 20;
  const x = (index: number) => LEFT + PAD + (index / last) * (WIDTH - LEFT - PAD * 2);
  const y = (life: number) =>
    HEIGHT - PAD - (Math.max(0, Math.min(top, life)) / top) * (HEIGHT - PAD * 2);
  const at = Math.min(moment, last);
  return (
    <figure className="chart">
      <figcaption>{t.lifeChart}</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        {Array.from({ length: Math.floor(top / step) + 1 }, (_, line) => line * step).map(
          (value) => (
            <g key={value} className="chart__grid">
              <line x1={LEFT} x2={WIDTH} y1={y(value)} y2={y(value)} />
              <text x={LEFT - 5} y={y(value)}>
                {value}
              </text>
            </g>
          ),
        )}
        <line className="chart__cursor" x1={x(at)} x2={x(at)} y1={PAD} y2={HEIGHT - PAD} />
        {names.map((name, seat) => (
          <g
            key={`${seat}-${name}`}
            className={`chart__line${focus !== undefined && focus !== seat ? ' is-faded' : ''}`}
          >
            <polyline
              pathLength={1}
              points={lives.map((row, index) => `${x(index)},${y(row[seat])}`).join(' ')}
              stroke={CHART_COLORS[seat]}
            />
            <circle cx={x(at)} cy={y(lives[at][seat])} r="4.5" fill={CHART_COLORS[seat]} />
          </g>
        ))}
      </svg>
      <input
        type="range"
        min={0}
        max={last}
        value={at}
        aria-label={t.chartMoment}
        aria-valuetext={names.map((name, seat) => `${name}: ${lives[at][seat]}`).join(', ')}
        onChange={(event) => setMoment(Number(event.target.value))}
      />
      <ul className="chart__legend">
        {names.map((name, seat) => (
          <li key={`${seat}-${name}`}>
            <button
              type="button"
              aria-pressed={focus === seat}
              onClick={() => setFocus((value) => (value === seat ? undefined : seat))}
            >
              <i style={{ background: CHART_COLORS[seat] }} aria-hidden="true" />
              <span>{name}</span>
              <b>{lives[at][seat]}</b>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{t.chartHint}</p>
    </figure>
  );
}
