import type { ButtonHTMLAttributes } from 'react';
import { useTexts } from '@/i18n';

/** El botón grande de la barra. En un torneo lleva arriba una franja con la ronda y la mesa (sin ronda, solo la mesa). */
export function MainButton({
  table,
  className = '',
  children,
  ...button
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  table?: { round: number; table: number };
}) {
  const t = useTexts();
  if (!table)
    return (
      <button type="button" className={className} {...button}>
        {children}
      </button>
    );
  return (
    <>
      <p className="sr-only">{t.roundTable(table.round, table.table)}</p>
      <button type="button" className={`${className} has-table`} {...button}>
        <span className="table-tag" aria-hidden="true">
          {table.round > 0 && (
            <span>
              {t.roundWord} <b>{table.round}</b>
            </span>
          )}
          <span>
            {t.tableWord} <b>{table.table}</b>
          </span>
        </span>
        <span className="has-table__action">{children}</span>
      </button>
    </>
  );
}
