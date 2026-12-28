import { useCallback, useState } from 'react';
import { addToArchive, restoreArchive, type ArchivedGame } from '@/domain/archive';
import { readStored, writeStored } from '@/lib/storage';

const ARCHIVE_KEY = 'life-counter.archive';

/** Las partidas guardadas en este celular, de la más reciente a la más vieja. */
export function useArchive() {
  const [archive, setArchive] = useState(() => restoreArchive(readStored(ARCHIVE_KEY)));
  const update = useCallback((next: ArchivedGame[]) => {
    setArchive(next);
    writeStored(ARCHIVE_KEY, next);
  }, []);
  return {
    archive,
    save: (game: ArchivedGame) => update(addToArchive(archive, game)),
    remove: (id: string) => update(archive.filter((game) => game.id !== id)),
  };
}
