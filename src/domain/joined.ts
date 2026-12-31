/**
 * El torneo al que se entró: entre una mesa y la siguiente el contador espera, y al iniciar la
 * ronda cada quien elige su asiento.
 */
import { PLAYER_OPTIONS } from '@/domain/lifeCounter';
import type { TournamentDetail } from '@/domain/tournament';

export interface Joined {
  id: string;
  name: string;
  /** Cuenta con la que se entró. */
  account: string;
  /** Última mesa que se terminó en este celular. */
  sent?: string;
  /** Ya se cerró el aviso de cómo va ese resultado. */
  seen?: boolean;
}

export function restoreJoined(saved: unknown): Joined | undefined {
  const { id, name, account, sent, seen } = (saved ?? {}) as Partial<Joined>;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof account !== 'string')
    return undefined;
  return {
    id,
    name,
    account,
    ...(typeof sent === 'string' ? { sent } : {}),
    ...(seen === true ? { seen } : {}),
  };
}

/**
 * Qué se muestra mientras no se juega: esperar la primera mesa (`wait`) o la próxima (`next`), cómo
 * va el resultado (`sent`), que otro celular ya lo envió (`reported`) o elegir asientos (`ready`).
 */
export type TableStage = 'wait' | 'next' | 'sent' | 'reported' | 'ready';

export function tableStage(
  table: TournamentDetail['table'],
  { sent, seen }: Pick<Joined, 'sent' | 'seen'>,
  {
    failed = false,
    again,
  }: {
    /** El último resultado no se pudo enviar: se avisa antes de pasar a otra mesa. */
    failed?: boolean;
    /** Mesa ya enviada por otro celular que se quiere jugar aquí de todos modos. */
    again?: string;
  } = {},
): TableStage {
  if (sent && !seen && (failed || !table || table.podId === sent)) return 'sent';
  if (!table || table.saved || table.podId === sent || !canSeat(table.playerIds.length))
    return sent || table?.saved ? 'next' : 'wait';
  return table.reported && again !== table.podId ? 'reported' : 'ready';
}

const canSeat = (count: number) => PLAYER_OPTIONS.includes(count as 2);

/** Quién va en cada asiento; vacío mientras nadie lo elige. */
export type Picks = (string | undefined)[];

/** Sienta a alguien; si ya estaba en otro asiento, se cambian. Quien queda solo ocupa el último. */
export function pickSeat(picks: Picks, seat: number, player: string, people: string[]): Picks {
  const next = picks.map((id, index) =>
    index === seat ? player : id === player ? picks[seat] : id,
  );
  const left = people.filter((id) => !next.includes(id));
  return left.length === 1 ? next.map((id) => id ?? left[0]) : next;
}
