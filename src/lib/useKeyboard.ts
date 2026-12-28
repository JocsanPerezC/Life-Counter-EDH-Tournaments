import { useEffect, useState } from 'react';

/** Por debajo de esta parte del alto, lo que falta es el teclado (las barras ocupan mucho menos). */
const OPEN_BELOW = 0.75;

/** Si el teclado en pantalla está abierto: se nota porque achica la parte visible. */
export function useKeyboard() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    let full = { width: view.width, height: view.height };
    const read = () => {
      const { width, height } = view;
      // Otro ancho es otra pantalla: se giró o cambió la ventana.
      if (width !== full.width || height > full.height) full = { width, height };
      setOpen(height < full.height * OPEN_BELOW);
    };
    view.addEventListener('resize', read);
    return () => view.removeEventListener('resize', read);
  }, []);
  return open;
}
