import { useEffect, useRef, useState } from 'react';
import { tableStage, type Joined } from '@/domain/joined';
import type { Layout } from '@/domain/layouts';
import type { TableReport } from '@/domain/report';
import { tablePlayers, type TournamentDetail } from '@/domain/tournament';
import { SeatPicker } from '@/features/tournament/SeatPicker';
import { useTournamentTable } from '@/features/tournament/useTournamentTable';
import { WaitingCard } from '@/features/tournament/WaitingCard';

type Table = NonNullable<TournamentDetail['table']>;

/** Lo que ocupa la mesa entre partidas de un torneo: esperar la ronda y elegir los asientos. */
export function TournamentTable({
  joined,
  layout,
  report,
  sending,
  onReady,
  onSeat,
  onSeen,
  onReport,
  onLeave,
}: {
  joined: Joined;
  layout: Layout;
  /** El resultado de la última mesa que se jugó en este celular. */
  report?: TableReport;
  sending: boolean;
  /** Inició la ronda y salió la mesa. */
  onReady: () => void;
  onSeat: (detail: TournamentDetail, table: Table, order: string[]) => void;
  onSeen: () => void;
  onReport: () => void;
  onLeave: () => void;
}) {
  const { detail, problem, checking, check } = useTournamentTable(joined.id);
  const [again, setAgain] = useState<string>();
  const table = detail?.table;
  const failed = report !== undefined && report.status !== 'sent' && report.status !== 'waiting';
  const stage = tableStage(table, joined, { failed, ...(again ? { again } : {}) });

  const latestReady = useRef(onReady);
  useEffect(() => {
    latestReady.current = onReady;
  });
  const ready = stage === 'ready' ? table?.podId : undefined;
  useEffect(() => {
    if (ready) latestReady.current();
  }, [ready]);

  if (detail && table && stage === 'ready')
    return (
      <SeatPicker
        // Si quien organiza cambia la mesa, se elige de nuevo.
        key={`${table.podId}-${table.playerIds.join()}`}
        people={tablePlayers(detail)}
        me={detail.me}
        layout={layout}
        round={table.round}
        table={table.number}
        onSeat={(order) => onSeat(detail, table, order)}
        onLeave={onLeave}
      />
    );
  return (
    <WaitingCard
      name={joined.name}
      stage={stage}
      loaded={detail !== undefined}
      freeTables={detail?.freeTables === true}
      problem={problem}
      checking={checking}
      table={table}
      report={report}
      sending={sending}
      onCheck={check}
      onAgain={() => setAgain(table?.podId)}
      onSeen={onSeen}
      onReport={onReport}
      onLeave={onLeave}
    />
  );
}
