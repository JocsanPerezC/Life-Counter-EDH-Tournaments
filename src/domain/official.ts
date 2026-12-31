/** La mesa oficial que se juega y lo que su torneo registra. */
import { WIN_METHODS, type WinMethod } from '@/domain/winMethods';

/** Lo que registra el torneo: solo eso se pregunta al terminar. */
export interface TournamentRules {
  format: string;
  tracksKills: boolean;
  tracksFirstBlood: boolean;
  /** Vacío si el torneo no lleva forma de victoria. */
  winMethods: WinMethod[];
}
/** Mesa oficial que se está jugando; va dentro de la partida guardada. */
export interface OfficialTable extends TournamentRules {
  /** Cuenta que la cargó: es la que puede enviar el resultado. */
  account: string;
  podId: string;
  name: string;
  /** 0 en un torneo de mesas libres. */
  round: number;
  table: number;
}

export type Row = Record<string, unknown>;
export const text = (value: unknown) => (typeof value === 'string' ? value : '');

export const readRules = (row: Row): TournamentRules => ({
  format: text(row.format),
  tracksKills: row.tracksKills === true,
  tracksFirstBlood: row.tracksFirstBlood === true,
  winMethods: WIN_METHODS.filter(
    (method) => Array.isArray(row.winMethods) && row.winMethods.includes(method),
  ),
});

/** Lee la mesa oficial de una partida guardada; si le falta algo, la partida sigue como casual. */
export function restoreOfficial(saved: unknown): OfficialTable | undefined {
  const row = (saved ?? {}) as Row;
  if (!text(row.account) || !text(row.podId)) return undefined;
  return {
    ...readRules(row),
    account: text(row.account),
    podId: text(row.podId),
    name: text(row.name),
    round: Number(row.round) || 0,
    table: Number(row.table) || 0,
  };
}
