import type { PlanarRoll } from '@/domain/modes';

/** Símbolos propios del dado planar, en un cuadro de 24: un remolino y una estrella de viaje. */
export const PLANAR_PATHS: Record<Exclude<PlanarRoll, 'blank'>, string> = {
  chaos: 'M12 12a2 2 0 1 1 2 2a4.2 4.2 0 0 1-6-4a6.2 6.2 0 0 1 10.6-2.6a8.2 8.2 0 0 1-3.4 12.8',
  walk: 'M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6-2.6 6.9-2.6-6.9L2.5 12l6.9-2.6z',
};
