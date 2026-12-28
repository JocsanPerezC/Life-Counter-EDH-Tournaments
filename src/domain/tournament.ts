/** Encuentra la mesa de un jugador en la página pública de un torneo de EDH-Tournaments. */
import type { Person } from '@/domain/archive';
import { PLAYER_OPTIONS } from '@/domain/lifeCounter';

export interface TournamentTable {
  round: number;
  table: number;
  people: Person[];
}

type Deck = { commander?: string | null; commanderImage?: string | null };
interface Snapshot {
  players: { id: string; name: string; deck?: Deck | null }[];
  rounds: {
    number: number;
    pods: { number: number; finishedAt?: string | null; playerIds: string[] }[];
  }[];
}

/**
 * La mesa de la última ronda donde está `participant`, con esa persona de primera. Sin mesa por
 * jugar (sin rondas, libre o ya terminada) no devuelve nada.
 */
export function findTable(snapshot: unknown, participant: string): TournamentTable | undefined {
  const { players = [], rounds = [] } = (snapshot ?? {}) as Partial<Snapshot>;
  const me = players.find((player) => player.name === participant);
  const round = [...rounds].sort((a, b) => b.number - a.number)[0];
  const pod = me && round?.pods.find((option) => option.playerIds.includes(me.id));
  if (!me || !pod || pod.finishedAt) return undefined;
  if (!PLAYER_OPTIONS.includes(pod.playerIds.length as 2)) return undefined;
  const seats = [me.id, ...pod.playerIds.filter((id) => id !== me.id)];
  return {
    round: round.number,
    table: pod.number,
    people: seats.map((id) => {
      const player = players.find((option) => option.id === id);
      const { commander, commanderImage } = player?.deck ?? {};
      return {
        name: player?.name ?? '',
        ...(commander
          ? {
              commander: {
                name: commander,
                ...(commanderImage?.startsWith('https://') ? { image: commanderImage } : {}),
              },
            }
          : {}),
      };
    }),
  };
}
