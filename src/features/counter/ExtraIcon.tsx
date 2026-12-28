import type { ReactNode } from 'react';
import { Coins, Cookie, Droplet, PawPrint, Search } from 'lucide-react';

const ICONS: Record<string, ReactNode> = {
  treasure: <Coins aria-hidden="true" />,
  clue: <Search aria-hidden="true" />,
  food: <Cookie aria-hidden="true" />,
  blood: <Droplet aria-hidden="true" />,
  creature: <PawPrint aria-hidden="true" />,
};

/** Dibujo de un contador propio; los que inventa la mesa muestran sus primeras letras. */
export const ExtraIcon = ({ name }: { name: string }) =>
  ICONS[name] ?? (
    <abbr aria-hidden="true" className="extra-short">
      {name.slice(0, 3)}
    </abbr>
  );
