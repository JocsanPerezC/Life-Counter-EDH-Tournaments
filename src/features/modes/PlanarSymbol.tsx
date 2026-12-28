import type { PlanarRoll } from '@/domain/modes';
import { PLANAR_PATHS } from '@/features/modes/planarPaths';

export function PlanarSymbol({ roll }: { roll: PlanarRoll }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {roll === 'blank' ? <path d="M7 12h10" /> : <path d={PLANAR_PATHS[roll]} />}
    </svg>
  );
}
