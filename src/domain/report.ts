/**
 * Resultados de mesas de torneo por enviar o ya enviados. Se guardan en el celular antes de
 * mandarlos: sin conexión esperan y salen después.
 */
import { restoreOfficial, type OfficialTable } from '@/domain/official';
import type { buildSummary, ResultDraft } from '@/domain/tournament';

/** Lo que contesta la base cuando un resultado no se puede enviar; reintentar no sirve. */
export const REPORT_PROBLEMS = ['not_yours', 'closed', 'table_changed', 'invalid'] as const;
export type ReportProblem = (typeof REPORT_PROBLEMS)[number];
export type ReportAnswer = 'sent' | 'updated' | ReportProblem;

export interface TableReport {
  table: OfficialTable;
  /** Quién jugó en cada asiento. */
  seats: { player: string; name: string }[];
  draft: ResultDraft;
  summary: ReturnType<typeof buildSummary>;
  finishedAt: number;
  /** Sube con cada corrección: una respuesta vieja no marca como enviada la nueva. */
  revision: number;
  status: 'waiting' | 'sent' | ReportProblem;
}

const REPORT_LIMIT = 6;
const same = (one: TableReport, other: TableReport) => one.table.podId === other.table.podId;

/** Pone el resultado de una mesa por enviar; otro de la misma mesa lo reemplaza. */
export function queueReport(
  reports: TableReport[],
  report: Omit<TableReport, 'revision' | 'status'>,
): TableReport[] {
  const old = reports.find(({ table }) => table.podId === report.table.podId);
  const next: TableReport = { ...report, revision: (old?.revision ?? 0) + 1, status: 'waiting' };
  return [next, ...reports.filter((item) => !same(item, next))].slice(0, REPORT_LIMIT);
}

/** El que lleva más tiempo esperando, de los que puede enviar esta cuenta. */
export const nextReport = (reports: TableReport[], account: string) =>
  reports.findLast(({ status, table }) => status === 'waiting' && table.account === account);

/** Anota lo que contestó la base. */
export const settleReport = (
  reports: TableReport[],
  report: TableReport,
  answer: ReportAnswer,
): TableReport[] =>
  reports.map((item) =>
    same(item, report) && item.revision === report.revision
      ? { ...item, status: answer === 'updated' ? 'sent' : answer }
      : item,
  );

const STATUSES: unknown[] = ['waiting', 'sent', ...REPORT_PROBLEMS];

export function restoreReports(saved: unknown): TableReport[] {
  if (!Array.isArray(saved)) return [];
  return (saved as Partial<TableReport>[]).flatMap((report) => {
    const table = restoreOfficial(report?.table);
    const { seats, draft, summary, finishedAt, revision, status } = report ?? {};
    return table &&
      Array.isArray(seats) &&
      seats.every((seat) => seat?.player && typeof seat.name === 'string') &&
      (draft?.winners === 'draw' || Array.isArray(draft?.winners)) &&
      draft.points?.length === seats.length &&
      draft.kills?.length === seats.length &&
      summary &&
      Number.isFinite(finishedAt) &&
      Number.isFinite(revision) &&
      STATUSES.includes(status)
      ? [{ ...(report as TableReport), table }]
      : [];
  });
}
