/** Guardado en el dispositivo. Sin almacenamiento, la app sigue y solo pierde lo guardado. */
export function readStored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Lleno o bloqueado: la partida vive mientras la app siga abierta.
  }
}
