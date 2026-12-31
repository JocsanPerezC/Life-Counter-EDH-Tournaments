import { useState } from 'react';
import { LogOut, Send, Trophy } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { OfficialTable } from '@/domain/official';
import type { TableReport } from '@/domain/report';
import { useTexts } from '@/i18n';

/** La mesa de torneo que se está jugando y el último resultado, enviado o por enviar. */
export function TournamentGame({
  table,
  report,
  onReport,
  onLeave,
}: {
  table?: OfficialTable;
  report?: TableReport;
  onReport: () => void;
  /** Deja de ser la mesa del torneo. */
  onLeave: () => void;
}) {
  const t = useTexts();
  const [leaving, setLeaving] = useState(false);
  if (!table && !report) return null;
  return (
    <section>
      <h3>
        <Trophy aria-hidden="true" />
        {t.tournamentSection}
      </h3>
      {table && (
        <>
          <b>{t.tableLabel(table.name, table.round, table.table)}</b>
          <p className="hint">{t.official}</p>
          <button type="button" className="button is-full" onClick={() => setLeaving(true)}>
            <LogOut aria-hidden="true" />
            {t.leaveTable}
          </button>
        </>
      )}
      {report && (
        <button type="button" className="button is-full" onClick={onReport}>
          <Send aria-hidden="true" />
          <span>
            {t.reportTitle}
            <small>
              {t.roundTable(report.table.round, report.table.table)} ·{' '}
              {
                t.reportShort[
                  report.status === 'waiting' || report.status === 'sent'
                    ? report.status
                    : 'problem'
                ]
              }
            </small>
          </span>
        </button>
      )}
      {leaving && (
        <ConfirmDialog
          title={t.leaveTableTitle}
          text={t.leaveTableText}
          action={t.leaveTableConfirm}
          onCancel={() => setLeaving(false)}
          onConfirm={() => {
            setLeaving(false);
            onLeave();
          }}
        />
      )}
    </section>
  );
}
