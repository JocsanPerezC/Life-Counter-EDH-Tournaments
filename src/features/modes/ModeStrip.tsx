import type { ReactNode } from 'react';
import { Coins, RefreshCw, ScrollText, VenetianMask } from 'lucide-react';
import type { Game } from '@/domain/game';
import {
  currentBounty,
  currentPlane,
  lastScheme,
  type ModePlay,
  type ModeSetup,
} from '@/domain/modes';
import { PlanarSymbol } from '@/features/modes/PlanarSymbol';
import type { ModeTable } from '@/features/modes/useMode';
import { useTexts } from '@/i18n';
import { isPhenomenon } from '@/lib/modeCards';

type Action = { text: string; detail?: string; tone?: string; icon: ReactNode; run: () => void };
type Content = { label: string; title: string; card?: string; action?: Action };

/** Franja del formato, sobre la barra del centro: la carta a la vista y lo que toca hacer. */
export function ModeStrip({
  game,
  setup,
  play,
  table,
  turns,
  gridRow,
  thin,
  busy,
  onOpen,
  onRoll,
  onReveal,
}: {
  game: Game;
  setup: ModeSetup;
  play: ModePlay;
  table: ModeTable;
  /** Los turnos se llevan en la app; si no, la mesa decide cuándo toca cada cosa. */
  turns: boolean;
  gridRow: number;
  /** Con muchos asientos, más bajita. */
  thin: boolean;
  busy: boolean;
  onOpen: () => void;
  onRoll: () => void;
  onReveal: () => void;
}) {
  const t = useTexts();
  const content = (): Content => {
    if (setup.kind === 'archenemy' && setup.villain === undefined)
      return {
        label: game.format,
        title: t.whoIsVillain,
        action: { text: t.choose, icon: <VenetianMask />, run: onOpen },
      };
    if (!table.ready)
      return {
        label: game.format,
        title: table.failed ? t.modeFailed : t.modeLoading,
        ...(table.failed
          ? { action: { text: t.retry, icon: <RefreshCw />, run: table.retry } }
          : {}),
      };
    if (setup.kind === 'planechase') {
      const card = currentPlane(setup, play);
      const found = table.find(card);
      const passing = found !== undefined && isPhenomenon(found);
      return {
        label: passing ? t.phenomenon : t.plane,
        title: table.nameOf(card ?? ''),
        card,
        action: passing
          ? { text: t.walk, tone: 'is-go', icon: <PlanarSymbol roll="walk" />, run: table.travel }
          : {
              text: t.rollPlanar,
              ...(turns ? { detail: t.rollCost(play.rolls) } : {}),
              tone: 'is-go',
              icon: <PlanarSymbol roll="chaos" />,
              run: onRoll,
            },
      };
    }
    if (setup.kind === 'archenemy') {
      const card = lastScheme(setup, play);
      const due = turns ? game.active === setup.villain && !play.revealed : true;
      const inPlay = card !== undefined && (play.revealed || play.ongoing.includes(card));
      return {
        label: card === undefined ? game.format : inPlay ? t.scheme : t.lastScheme,
        title: card === undefined ? t.noScheme : table.nameOf(card),
        card,
        ...(due
          ? {
              action: {
                text: t.revealScheme,
                tone: 'is-bad',
                icon: <ScrollText />,
                run: onReveal,
              },
            }
          : {}),
      };
    }
    const card = currentBounty(setup, play);
    return {
      label:
        card === undefined ? game.format : `${t.wanted} · ${t.pays(t.rewards[play.level - 1])}`,
      title: card === undefined ? t.noBounty : table.nameOf(card),
      card,
      ...(card !== undefined
        ? { action: { text: t.collect, tone: 'is-go', icon: <Coins />, run: onOpen } }
        : turns
          ? {}
          : { action: { text: t.showBounty, icon: <Coins />, run: table.raise } }),
    };
  };
  const { label, title, card, action } = content();
  const image = table.find(card)?.image;
  return (
    <section
      className={`mode${thin ? ' is-thin' : ''}`}
      style={{ gridRow }}
      aria-label={game.format}
    >
      {image && <img key={image} src={image} alt="" draggable={false} />}
      <button type="button" className="mode__card" disabled={busy} onClick={onOpen}>
        <small>{label}</small>
        <b key={title}>{title}</b>
      </button>
      {action && (
        <button
          type="button"
          className={`mode__action${action.tone ? ` ${action.tone}` : ''}`}
          disabled={busy}
          onClick={action.run}
        >
          {action.icon}
          <span>
            {action.text}
            {action.detail && <small>{action.detail}</small>}
          </span>
        </button>
      )}
    </section>
  );
}
