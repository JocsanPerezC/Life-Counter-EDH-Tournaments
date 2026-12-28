import { useState } from 'react';
import { CircleAlert, CircleCheck, RefreshCw, Send } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { winnerCounts } from '@/domain/formats';
import type { TableReport } from '@/domain/report';
import { isComplete, type ResultDraft } from '@/domain/tournament';
import { ResultFields } from '@/features/games/ResultFields';
import { useTexts } from '@/i18n';

/** Cómo va el resultado que se envió al torneo, con sus datos para corregirlo. */
export function ReportSheet({
  report,
  account,
  sending,
  onRetry,
  onCorrect,
  onClose,
}: {
  report: TableReport;
  /** Cuenta abierta: solo la que cargó la mesa puede enviarlo. */
  account?: string;
  sending: boolean;
  onRetry: () => void;
  onCorrect: (draft: ResultDraft) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const { table, seats, status } = report;
  const [draft, setDraft] = useState(report.draft);
  const waiting = status === 'waiting';
  const mine = account === table.account;
  const text = !waiting
    ? t.reportStatus[status]
    : !mine
      ? t.reportAccount
      : sending
        ? t.reportSending
        : t.reportStatus.waiting;
  // Con la ronda cerrada o la mesa cambiada, corregirlo aquí ya no sirve.
  const open = waiting || status === 'sent' || status === 'invalid';
  const changed = JSON.stringify(draft) !== JSON.stringify(report.draft);
  const Icon = status === 'sent' ? CircleCheck : waiting ? RefreshCw : CircleAlert;
  return (
    <Sheet
      title={t.reportTitle}
      subtitle={t.tableLabel(table.name, table.round, table.table)}
      onClose={onClose}
      footer={
        open &&
        mine && (
          <button
            type="button"
            className="button is-primary"
            disabled={
              sending ||
              (!changed && !waiting) ||
              !isComplete(draft, winnerCounts(table.format, seats.length))
            }
            onClick={() => (changed ? onCorrect(draft) : onRetry())}
          >
            <Send aria-hidden="true" />
            {waiting ? t.sendResult : t.sendCorrection}
          </button>
        )
      }
    >
      <section className="is-full">
        <p className={`report-status is-${status}`} role="status">
          <Icon aria-hidden="true" />
          {text}
        </p>
        {status === 'sent' && <p className="hint">{t.reportCorrect}</p>}
      </section>
      {open && (
        <ResultFields
          names={seats.map(({ name }) => name)}
          format={table.format}
          rules={table}
          draft={draft}
          onChange={setDraft}
        />
      )}
    </Sheet>
  );
}
