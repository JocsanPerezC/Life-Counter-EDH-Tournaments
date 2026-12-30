import { useCallback, useEffect, useState } from 'react';

export type OpenSheet =
  | { kind: 'seat'; index: number; rotation: number }
  | { kind: 'mana' | 'start'; rotation: number }
  /** La carta del formato; con `fresh`, se abrió al tirar el dado planar. */
  | { kind: 'mode'; rotation: number; fresh?: boolean }
  | { kind: 'menu' | 'history' | 'finish' | 'games' | 'account' | 'cards' | 'report' };

/** La hoja abierta. Cuenta como un paso del historial del navegador: «atrás» la cierra. */
export function useSheet() {
  const [sheet, setSheet] = useState<OpenSheet>();
  useEffect(() => {
    // Al recargar con una hoja abierta queda su paso, pero la hoja ya no está.
    if (history.state?.sheet) history.replaceState(null, '');
    const update = () => {
      if (!history.state?.sheet) setSheet(undefined);
    };
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  const open = useCallback((next: OpenSheet) => {
    if (!history.state?.sheet) history.pushState({ sheet: true }, '');
    setSheet(next);
  }, []);
  const close = useCallback(() => {
    setSheet(undefined);
    if (history.state?.sheet) history.back();
  }, []);
  return { sheet, open, close };
}
