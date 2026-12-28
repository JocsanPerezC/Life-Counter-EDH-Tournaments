import { useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { currentPlane, type ModePlay, type ModeSetup, type PlanarRoll } from '@/domain/modes';
import { Die } from '@/features/counter/Die';
import { CardRules } from '@/features/modes/CardRules';
import { PlanarSymbol } from '@/features/modes/PlanarSymbol';
import type { ModeTable } from '@/features/modes/useMode';
import { useTexts } from '@/i18n';
import { motionOff } from '@/lib/device';
import { hasCounters, isPhenomenon } from '@/lib/modeCards';

const DURATION = 1000;
const ROLLS: PlanarRoll[] = ['chaos', 'walk', 'blank'];
/** Cara del dado que muestra cada resultado; las vacías se turnan para que no caiga igual. */
const faceOf = (roll: PlanarRoll, rolls: number) =>
  roll === 'walk' ? 1 : roll === 'chaos' ? 6 : 2 + (rolls % 4);
const symbolOf = (face: number): PlanarRoll =>
  face === 1 ? 'walk' : face === 6 ? 'chaos' : 'blank';

/** El plano a la vista, el dado planar y viajar al siguiente. */
export function PlaneSheet({
  setup,
  play,
  table,
  turns,
  fresh,
  rotation,
  onRoll,
  onClose,
}: {
  setup: ModeSetup;
  play: ModePlay;
  table: ModeTable;
  turns: boolean;
  /** Se abrió tirando el dado: hay que verlo caer. */
  fresh: boolean;
  rotation: number;
  onRoll: () => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const [rolling, setRolling] = useState(() => fresh && !motionOff());
  const [land] = useState(() => () => setRolling(false));
  const id = currentPlane(setup, play);
  const card = table.find(id);
  const { roll } = play;
  const passing = card !== undefined && isPhenomenon(card);
  const again = () => {
    setRolling(!motionOff());
    onRoll();
  };
  const travel = () => {
    setRolling(false);
    table.travel();
  };
  return (
    <Sheet
      title={table.nameOf(id ?? '')}
      subtitle={(table.spanish && card?.spanish?.type) || card?.type}
      rotation={rotation}
      onClose={onClose}
      footer={
        <div className="grid-2">
          <button
            type="button"
            className={`button${passing || (roll === 'walk' && !rolling) ? ' is-primary' : ''}`}
            disabled={rolling}
            onClick={travel}
          >
            <PlanarSymbol roll="walk" />
            {t.walk}
          </button>
          {!passing && (
            <button
              type="button"
              className={`button${roll === 'walk' && !rolling ? '' : ' is-primary'}`}
              disabled={rolling}
              onClick={again}
            >
              <span>
                {roll ? t.rollAgain : t.rollPlanar}
                {turns && <small>{t.rollCost(play.rolls)}</small>}
              </span>
            </button>
          )}
        </div>
      }
    >
      {roll && !passing && (
        <section>
          <div className="planar-roll">
            <Die
              key={play.rolls}
              sides={6}
              value={faceOf(roll, play.rolls)}
              duration={rolling ? DURATION : 0}
              symbolOf={symbolOf}
              onLand={land}
            />
            <p role="status">
              <strong>{rolling ? t.planarDie : t.planarRolls[roll]}</strong>
              {!rolling && t.planarResults[roll]}
            </p>
          </div>
          <ul className="planar-faces">
            {ROLLS.map((option) => (
              <li key={option} className={!rolling && option === roll ? 'is-on' : undefined}>
                <PlanarSymbol roll={option} />
                {t.planarRolls[option]}
                <small>{t.planarFaces[option]}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mode-card" key={id}>
        {card && (
          <CardRules card={card} spanish={table.spanish} chaos={roll === 'chaos' && !rolling} />
        )}
        {passing && <p className="hint">{t.phenomenonHint}</p>}
        {card && hasCounters(card) && (
          <Stepper label={t.planeCounters} value={play.counters} onChange={table.addCounter} />
        )}
      </section>
    </Sheet>
  );
}
