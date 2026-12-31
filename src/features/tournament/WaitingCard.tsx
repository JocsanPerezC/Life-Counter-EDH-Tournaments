import type { CSSProperties } from 'react';
import { LogOut, Pencil, RefreshCw, Swords, X } from 'lucide-react';
import type { TableStage } from '@/domain/joined';
import type { TableReport } from '@/domain/report';
import type { TournamentDetail } from '@/domain/tournament';
import { SEAT_COLORS } from '@/features/counter/seats';
import { useTexts } from '@/i18n';

/** La mesa apagada con un aviso encima: por qué todavía no se puede usar el contador. */
export function WaitingCard({
  name,
  stage,
  loaded,
  freeTables,
  problem,
  checking,
  table,
  report,
  sending,
  onCheck,
  onAgain,
  onSeen,
  onReport,
  onLeave,
}: {
  name: string;
  stage: TableStage;
  /** Ya se supo algo del torneo desde que se abrió. */
  loaded: boolean;
  /** Torneo sin rondas: se espera una mesa, no la ronda. */
  freeTables: boolean;
  problem?: 'offline' | 'closed';
  checking: boolean;
  table: TournamentDetail['table'];
  report?: TableReport;
  sending: boolean;
  onCheck: () => void;
  onAgain: () => void;
  onSeen: () => void;
  onReport: () => void;
  onLeave: () => void;
}) {
  const t = useTexts();
  const status = report?.status ?? 'sent';
  const sent = stage === 'sent';
  const reported = stage === 'reported' && table !== undefined;
  const [title, text] = sent
    ? [
        t.reportTitles[status === 'sent' || status === 'waiting' ? status : 'problem'],
        status === 'waiting' && sending ? t.reportSending : t.reportStatus[status],
      ]
    : problem === 'closed'
      ? [t.noTournament, t.tournamentClosed]
      : problem === 'offline'
        ? [t.offline, t.offlineHint]
        : reported
          ? [t.reportedTitle, t.reportedHint(t.roundTable(table.round, table.number))]
          : !loaded
            ? [t.lookingForTable, '']
            : freeTables
              ? [t.waitingTable, t.waitingTableHint]
              : stage === 'next'
                ? [t.waitingNext, t.waitingNextHint]
                : [t.waitingRound, t.waitingRoundHint];
  const live = !reported && problem === undefined;
  return (
    <div className={`waiting${live ? ' is-live' : ''}`}>
      <div className="waiting__seats" aria-hidden="true">
        {[0, 1, 2, 3].map((seat) => (
          <i
            key={seat}
            // La luz recorre la mesa en el sentido del reloj.
            style={
              { background: SEAT_COLORS[seat], '--order': [0, 1, 3, 2][seat] } as CSSProperties
            }
          />
        ))}
      </div>
      <section className="waiting__card" aria-label={title}>
        {sent && (
          <button
            type="button"
            className="round-button waiting__close"
            aria-label={t.close}
            onClick={onSeen}
          >
            <X aria-hidden="true" />
          </button>
        )}
        <p className="waiting__name">
          <Swords aria-hidden="true" />
          <span>{name}</span>
        </p>
        <div role="status">
          <h2>{title}</h2>
          {text && <p>{text}</p>}
        </div>
        {sent && report && (
          <button type="button" className="button" onClick={onReport}>
            <Pencil aria-hidden="true" />
            {status === 'sent' ? t.correctResult : t.seeResult}
          </button>
        )}
        {reported && (
          <button type="button" className="button" onClick={onAgain}>
            {t.useAnyway}
          </button>
        )}
        {!sent && !reported && (
          <button type="button" className="button is-primary" disabled={checking} onClick={onCheck}>
            <RefreshCw aria-hidden="true" />
            {t.checkNow}
          </button>
        )}
        {stage === 'next' && report && (
          <button type="button" className="button" onClick={onReport}>
            {t.seeResult}
          </button>
        )}
        <button type="button" className="button is-quiet is-danger" onClick={onLeave}>
          <LogOut aria-hidden="true" />
          {t.leaveTournament}
        </button>
      </section>
    </div>
  );
}
