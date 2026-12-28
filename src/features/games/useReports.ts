import { useCallback, useEffect, useRef, useState } from 'react';
import {
  nextReport,
  queueReport,
  restoreReports,
  settleReport,
  type TableReport,
} from '@/domain/report';
import { sendTableReport } from '@/lib/edh';
import { readStored, writeStored } from '@/lib/storage';

const REPORTS_KEY = 'life-counter.reports';

/**
 * Los resultados de mesas de torneo. Primero quedan en el celular y luego se envían de uno en uno;
 * si no se puede, esperan a que vuelva la conexión o a que se abra la app.
 */
export function useReports(account: string | undefined) {
  const [reports, setReports] = useState(() => restoreReports(readStored(REPORTS_KEY)));
  const [sending, setSending] = useState(false);
  const latest = useRef(reports);
  const busy = useRef(false);
  const update = useCallback((next: TableReport[]) => {
    latest.current = next;
    setReports(next);
    writeStored(REPORTS_KEY, next);
  }, []);
  const flush = useCallback(async () => {
    if (busy.current || !account || !nextReport(latest.current, account)) return;
    busy.current = true;
    setSending(true);
    try {
      for (let next; (next = nextReport(latest.current, account));)
        update(settleReport(latest.current, next, await sendTableReport(next)));
    } catch {
      // Sigue por enviar.
    }
    busy.current = false;
    setSending(false);
  }, [account, update]);

  useEffect(() => {
    const retry = () => {
      if (!document.hidden) void flush();
    };
    const timer = window.setTimeout(retry, 1500);
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [flush]);

  return {
    reports,
    sending,
    retry: () => void flush(),
    send: (report: Omit<TableReport, 'revision' | 'status'>) => {
      update(queueReport(latest.current, report));
      void flush();
    },
  };
}
