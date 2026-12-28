import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Mode } from '@/domain/formats';
import { dealMode, playMode, type Game } from '@/domain/game';
import {
  claim,
  currentPlane,
  lastScheme,
  planarRoll,
  raiseBounty,
  reveal,
  walk,
} from '@/domain/modes';
import { random } from '@/features/counter/chance';
import { dealCards, isOngoing, loadModeCards, type ModeCard } from '@/lib/modeCards';

type Loaded = { mode: Mode; cards?: ModeCard[] };

/** Las cartas del formato que se juega y todo lo que se puede hacer con ellas. */
export function useMode(
  { setup, counter }: Game,
  setGame: (change: (game: Game) => Game) => void,
  spanish: boolean,
) {
  const kind = setup?.kind;
  const [loaded, setLoaded] = useState<Loaded>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!kind) return;
    let active = true;
    loadModeCards(kind, Date.now()).then(
      (cards) => active && setLoaded({ mode: kind, cards }),
      () => active && setLoaded({ mode: kind }),
    );
    return () => {
      active = false;
    };
  }, [kind, attempt]);
  const current = loaded?.mode === kind ? loaded : undefined;
  const cards = current?.cards;

  const missing = setup !== undefined && !setup.order.length;
  useEffect(() => {
    if (!kind || !cards || !missing) return;
    const order = dealCards(kind, cards, counter.players, random);
    setGame((game) => (game.setup?.kind === kind ? dealMode(game, order) : game));
  }, [kind, cards, missing, counter.players, setGame]);

  const byId = useMemo(() => new Map(cards?.map((card) => [card.id, card])), [cards]);
  const find = useCallback((id?: string) => (id === undefined ? undefined : byId.get(id)), [byId]);
  /** Como está impresa en el idioma de la app; sin la carta a mano, su nombre en inglés. */
  const nameOf = (id: string) => (spanish && find(id)?.spanish?.name) || id;

  return {
    ready: Boolean(cards) && !missing,
    failed: current !== undefined && !cards,
    retry: () => {
      setLoaded(undefined);
      setAttempt((value) => value + 1);
    },
    find,
    nameOf,
    spanish,
    roll: () => {
      const roll = planarRoll(random(6));
      const now = Date.now();
      setGame((game) =>
        playMode(game, (play) => ({ ...play, rolls: play.rolls + 1, roll }), now, {
          kind: 'roll',
          name: roll,
        }),
      );
    },
    travel: () => {
      const now = Date.now();
      setGame((game) => {
        if (!game.setup || !game.mode) return game;
        const name = currentPlane(game.setup, walk(game.mode));
        return playMode(game, walk, now, { kind: 'plane', name });
      });
    },
    addCounter: (delta: number) => {
      const now = Date.now();
      setGame((game) =>
        playMode(game, (play) => ({ ...play, counters: Math.max(0, play.counters + delta) }), now),
      );
    },
    reveal: () => {
      const now = Date.now();
      const stays = (id: string) => {
        const card = find(id);
        return card !== undefined && isOngoing(card);
      };
      setGame((game) => {
        if (!game.setup || !game.mode) return game;
        const next = reveal(game.setup, game.mode, stays);
        return playMode(game, () => next, now, {
          kind: 'scheme',
          name: lastScheme(game.setup, next),
        });
      });
    },
    abandon: (name: string) => {
      const now = Date.now();
      setGame((game) =>
        playMode(
          game,
          (play) => ({ ...play, ongoing: play.ongoing.filter((id) => id !== name) }),
          now,
          { kind: 'abandon', name },
        ),
      );
    },
    raise: () => {
      const now = Date.now();
      setGame((game) => playMode(game, raiseBounty, now));
    },
    collect: (seat: number, name: string) => {
      const now = Date.now();
      setGame((game) =>
        playMode(game, (play) => claim(play, seat), now, { kind: 'bounty', seat, name }),
      );
    },
  };
}
export type ModeTable = ReturnType<typeof useMode>;
