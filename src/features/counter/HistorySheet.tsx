import { useState } from 'react';
import type { ReactNode } from 'react';
import { Moon, ScrollText, Sun, Undo2, Users } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import type { Change, Game, LogEntry } from '@/domain/game';
import { SeatDot } from '@/features/counter/SeatDot';
import { extraName, seatName } from '@/features/counter/seats';
import { PlanarSymbol } from '@/features/modes/PlanarSymbol';
import { useTexts } from '@/i18n';
import type { PlanarRoll } from '@/domain/modes';

type Group = { key: number; turn: number; active?: number; entries: LogEntry[] };

/** Los cambios por turno, del más reciente al más viejo. */
function groupByTurn(log: LogEntry[]) {
  const groups: Group[] = [];
  for (const entry of log) {
    if (!entry.changes.length) continue;
    const last = groups.at(-1);
    if (last && last.turn === entry.turn && last.active === entry.active)
      last.entries.unshift(entry);
    else groups.push({ key: entry.id, turn: entry.turn, active: entry.active, entries: [entry] });
  }
  return groups.reverse();
}

/** Bajar vida o sumar veneno es malo para quien lo recibe. */
const isGood = ({ kind, delta }: Change) =>
  ['poison', 'tax', 'mulligans'].includes(kind) ? delta < 0 : delta > 0;

const signed = (delta: number) => (delta > 0 ? `+${delta}` : `−${-delta}`);

/** Lo que es de toda la mesa y no de un asiento: el día, la vida del equipo y las cartas del centro. */
function TableChange({ change, cardName }: { change: Change; cardName: (id: string) => string }) {
  const t = useTexts();
  const { kind, name = '', delta, from, to } = change;
  if (kind === 'team')
    return (
      <span className="history__change">
        <Users aria-hidden="true" />
        <span>
          <b>{t.team}</b>
        </span>
        <strong className={delta > 0 ? 'is-good' : 'is-bad'}>{signed(delta)}</strong>
        <span className="history__range">
          {from} → {to}
        </span>
      </span>
    );
  let icon: ReactNode = to === 2 ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />;
  let text = t.daytimeNow[to];
  if (kind === 'roll') {
    icon = <PlanarSymbol roll={name as PlanarRoll} />;
    text = `${t.planarDie}: ${t.planarRolls[name as PlanarRoll]}`;
  } else if (kind === 'plane') {
    icon = <PlanarSymbol roll="walk" />;
    text = t.tableChanges.plane(cardName(name));
  } else if (kind === 'scheme' || kind === 'abandon') {
    icon = <ScrollText aria-hidden="true" />;
    text = t.tableChanges[kind](cardName(name));
  }
  return (
    <span className="history__change">
      {icon}
      <span>
        <b>{text}</b>
      </span>
    </span>
  );
}

export function HistorySheet({
  game,
  cardName,
  onUndo,
  onRewind,
  onClose,
}: {
  game: Game;
  /** Nombre de una carta del centro en el idioma de la app. */
  cardName: (id: string) => string;
  onUndo: () => void;
  onRewind: (id: number) => void;
  onClose: () => void;
}) {
  const t = useTexts();
  const [target, setTarget] = useState<number>();
  const groups = groupByTurn(game.log);
  const latest = groups[0]?.entries[0].id;
  const later = game.log.filter((entry) => entry.changes.length && entry.id > (target ?? 0)).length;
  const describe = ({ kind, source, name }: Change) => {
    if (kind === 'commander') return t.commanderOf(seatName(game.counter, source ?? 0, t));
    if (kind === 'bounty') return t.bountyPaid(cardName(name ?? ''));
    if (kind === 'extra') return extraName(name ?? '', t);
    // Los demás de un asiento se llaman igual que su contador.
    return t[kind as 'life'];
  };
  return (
    <Sheet
      title={t.history}
      subtitle={groups.length > 0 ? t.historyHint : undefined}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="button is-primary"
          disabled={!game.log.length}
          onClick={onUndo}
        >
          <Undo2 aria-hidden="true" />
          {t.undoLast}
        </button>
      }
    >
      {!groups.length && <p className="empty">{t.historyEmpty}</p>}
      {groups.map((group) => (
        <section key={group.key}>
          <h3>
            {group.active === undefined
              ? t.beforeTurns
              : `${t.turn(group.turn)} · ${seatName(game.counter, group.active, t)}`}
          </h3>
          <ol className="history">
            {group.entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  disabled={entry.id === latest}
                  onClick={() => setTarget(entry.id)}
                >
                  {entry.changes.map((change) => {
                    if (change.seat === undefined)
                      return <TableChange key={change.kind} change={change} cardName={cardName} />;
                    const token = ['monarch', 'initiative', 'blessing'].includes(change.kind);
                    return (
                      <span
                        className="history__change"
                        key={`${change.seat}-${change.kind}-${change.source ?? change.name}`}
                      >
                        <SeatDot index={change.seat} />
                        <span>
                          <b>{seatName(game.counter, change.seat, t)}</b>
                          <small>{describe(change)}</small>
                        </span>
                        {change.kind === 'bounty' ? null : token ? (
                          <span className="history__range">
                            {change.delta > 0 ? t.takes : t.loses}
                          </span>
                        ) : (
                          <>
                            <strong className={isGood(change) ? 'is-good' : 'is-bad'}>
                              {signed(change.delta)}
                            </strong>
                            <span className="history__range">
                              {change.from} → {change.to}
                            </span>
                          </>
                        )}
                      </span>
                    );
                  })}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {target !== undefined && (
        <ConfirmDialog
          title={t.rewindTitle}
          text={t.rewindText(later)}
          action={t.rewindConfirm}
          onCancel={() => setTarget(undefined)}
          onConfirm={() => {
            onRewind(target);
            setTarget(undefined);
          }}
        />
      )}
    </Sheet>
  );
}
